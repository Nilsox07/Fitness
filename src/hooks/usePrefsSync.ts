// Persönliche Einstellungen (Trainingsrhythmus, Kalorien-Bonus, Mahlzeiten-
// Aufteilung, Tageswechsel) — gespeichert in `profiles.prefs` (Migration 0028).
//
// Die Migration wird manuell ausgeführt. Fehlt die Spalte noch, landen die
// Einstellungen lokal in `user_prefs_fallback` und alles funktioniert weiter.
// Sobald die Spalte existiert, wird der Fallback beim nächsten Laden in die DB
// übernommen und gelöscht.

import { useCallback, useMemo, useSyncExternalStore } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { supabase } from '../lib/supabase'
import { useAuth } from '../lib/auth'
import { setDayCutoff } from '../lib/day'
import { DEFAULT_PREFS, normalizePrefs, type MealSplit, type UserPrefs } from '../lib/userPrefs'
import { buildHistory, todayPlan, weeklyGoal, type HistoryEntry, type Schedule, type TodayPlan } from '../lib/schedule'
import { pickDay, resolvePrograms, type DayPick, type Program } from '../lib/programs'
import { lastDoneByPlan } from '../lib/home'
import { getPlanQueue } from '../lib/workoutSession'
import { applyDayChoice, readDayChoice, subscribeDayChoice } from '../lib/dayChoice'
import { usePlans } from './usePlans'
import { useAllSets, useWorkouts } from './useWorkouts'

const FALLBACK_KEY = 'user_prefs_fallback'
const CACHE_KEY = 'user_prefs_cache'

/** Woher kommen die Einstellungen? 'db' = profiles.prefs, 'local' = Spalte fehlt noch. */
export type PrefsSource = 'db' | 'local'

interface PrefsData {
  prefs: UserPrefs
  source: PrefsSource
}

interface Stored {
  userId: string
  prefs: Partial<UserPrefs>
}

function readStored(key: string, userId: string): Partial<UserPrefs> | null {
  try {
    const raw = localStorage.getItem(key)
    if (!raw) return null
    const s = JSON.parse(raw) as Stored
    return s && s.userId === userId && s.prefs && typeof s.prefs === 'object' ? s.prefs : null
  } catch {
    return null
  }
}

function writeStored(key: string, userId: string, prefs: Partial<UserPrefs> | null) {
  try {
    if (prefs == null) localStorage.removeItem(key)
    else localStorage.setItem(key, JSON.stringify({ userId, prefs } satisfies Stored))
  } catch {
    /* ignore */
  }
}

/** Fehler „Spalte prefs existiert nicht" (Migration 0028 noch nicht ausgeführt)? */
function isMissingColumn(e: { code?: string; message?: string } | null): boolean {
  if (!e) return false
  return e.code === '42703' || e.code === 'PGRST204' || /\bprefs\b/.test(e.message ?? '')
}

/** Lokale Spiegel aktualisieren (schneller Start + Tageswechsel für Nicht-React-Code). */
function mirror(userId: string, prefs: UserPrefs) {
  writeStored(CACHE_KEY, userId, prefs)
  setDayCutoff(prefs.dayCutoff)
}

async function writeDb(userId: string, prefs: UserPrefs) {
  return supabase.from('profiles').upsert({ id: userId, prefs })
}

async function loadPrefs(userId: string): Promise<PrefsData> {
  const fallback = readStored(FALLBACK_KEY, userId)
  const { data, error } = await supabase.from('profiles').select('prefs').eq('id', userId).maybeSingle()

  if (error) {
    if (!isMissingColumn(error)) throw error
    const prefs = normalizePrefs(fallback ?? readStored(CACHE_KEY, userId) ?? {})
    mirror(userId, prefs)
    return { prefs, source: 'local' }
  }

  const row = data as { prefs?: unknown } | null
  if (row && !('prefs' in row)) {
    // Sehr alte API-Antwort ohne Spalte → wie fehlende Migration behandeln
    const prefs = normalizePrefs(fallback ?? {})
    mirror(userId, prefs)
    return { prefs, source: 'local' }
  }

  const db = (row?.prefs ?? {}) as Partial<UserPrefs>
  if (fallback) {
    // Spalte existiert jetzt: lokale Einstellungen übernehmen und Fallback löschen
    const prefs = normalizePrefs({ ...db, ...fallback })
    const res = await writeDb(userId, prefs)
    if (!res.error) writeStored(FALLBACK_KEY, userId, null)
    mirror(userId, prefs)
    return { prefs, source: 'db' }
  }
  const prefs = normalizePrefs(db)
  mirror(userId, prefs)
  return { prefs, source: 'db' }
}

/**
 * Eigene Einstellungen lesen + speichern. `save(patch)` aktualisiert sofort
 * (optimistisch) und schreibt in die DB bzw. lokal, solange die Spalte fehlt.
 */
/** Kette aller Einstellungs-Speicherungen (siehe save). */
let saveChain: Promise<void> = Promise.resolve()

/** Änderung: fester Patch oder Funktion, die den Patch aus dem aktuellsten Stand berechnet. */
export type PrefsPatch = Partial<UserPrefs> | ((cur: UserPrefs) => Partial<UserPrefs>)

export function useUserPrefs(): {
  prefs: UserPrefs
  save: (patch: PrefsPatch) => Promise<void>
  source: PrefsSource | null
  isLoading: boolean
  /** Erster Abruf abgeschlossen (Erfolg oder Fehler) — erst dann Formulare befüllen. */
  ready: boolean
} {
  const { user } = useAuth()
  const qc = useQueryClient()
  const uid = user?.id ?? null
  const key = useMemo(() => ['user_prefs', uid] as const, [uid])

  const query = useQuery({
    queryKey: key,
    enabled: Boolean(uid),
    queryFn: () => loadPrefs(uid!),
    staleTime: 5 * 60 * 1000,
    // Nicht im großen Offline-Cache: sonst gelten bis zu 14 Tage alte Einstellungen als „frisch vom Server“
    // (der eigene Spiegel in localStorage dient weiter als Platzhalter bis zum ersten Abruf).
    meta: { persist: false },
    placeholderData: () => {
      if (!uid) return undefined
      // Spiegel + noch nicht übernommene Änderungen (die Ausweich-Ablage kann nur einzelne Felder enthalten)
      const cache = readStored(CACHE_KEY, uid)
      const pending = readStored(FALLBACK_KEY, uid)
      if (!cache && !pending) return undefined
      return { prefs: normalizePrefs({ ...cache, ...pending }), source: 'local' as const }
    },
  })

  const save = useCallback(
    (patch: PrefsPatch) => {
      // Nacheinander speichern: jedes Speichern baut auf dem vorigen auf (sonst kann ein
      // gleichzeitiges zweites Speichern die Änderung des ersten überschreiben).
      const run = saveChain.then(() => saveNow(patch))
      saveChain = run.catch(() => {})
      return run
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [uid, qc, key, query.data, query.isPlaceholderData, query.isFetched],
  )

  const saveNow = useCallback(
    async (patch: PrefsPatch) => {
      if (!uid) return
      // Noch nichts vom Server geladen (nur Platzhalter aus dem Cache oder gar nichts)? Erst laden –
      // sonst würde ein früher save() veraltete oder Standard-Werte über die echten Einstellungen schreiben.
      let confirmed = query.isFetched && !query.isPlaceholderData && Boolean(query.data)
      if (!confirmed) {
        try {
          await qc.fetchQuery({ queryKey: key, queryFn: () => loadPrefs(uid), staleTime: 0 })
          confirmed = true
        } catch {
          /* offline → mit dem arbeiten, was da ist */
        }
      }
      const cur = qc.getQueryData<PrefsData>(key) ?? query.data ?? { prefs: DEFAULT_PREFS, source: 'local' as const }
      const base = normalizePrefs(cur.prefs)
      const change = typeof patch === 'function' ? patch(base) : patch
      const next = normalizePrefs({ ...base, ...change })
      qc.setQueryData<PrefsData>(key, { prefs: next, source: cur.source })
      mirror(uid, next)

      if (cur.source === 'db' || !confirmed) {
        if (confirmed) {
          const res = await writeDb(uid, next)
          if (!res.error) {
            writeStored(FALLBACK_KEY, uid, null)
            // Nur die Quelle umstellen – die Werte im Cache können inzwischen schon neuer sein
            qc.setQueryData<PrefsData>(key, (old) => ({ prefs: old?.prefs ?? next, source: 'db' }))
            return
          }
          if (isMissingColumn(res.error)) {
            qc.setQueryData<PrefsData>(key, { prefs: next, source: 'local' })
            writeStored(FALLBACK_KEY, uid, next)
            return
          }
        }
        // Offline oder echte Einstellungen nie geladen: nur die Änderung merken – beim nächsten Laden kommt sie
        // auf die echten Werte (nie Standard-/Cache-Werte über die Einstellungen in der Datenbank schreiben).
        writeStored(FALLBACK_KEY, uid, { ...(readStored(FALLBACK_KEY, uid) ?? {}), ...change })
        return
      }
      // Spalte fehlt (Migration 0028 offen): lokal ist die Quelle
      writeStored(FALLBACK_KEY, uid, next)
    },
    [uid, qc, key, query.data, query.isPlaceholderData, query.isFetched],
  )

  // Zwischengespeicherte Daten älterer App-Versionen kennen neue Felder nicht → immer normalisieren
  const prefs = useMemo(
    () => (query.data?.prefs ? normalizePrefs(query.data.prefs) : DEFAULT_PREFS),
    [query.data?.prefs],
  )
  return {
    prefs,
    save,
    source: query.isPlaceholderData ? null : (query.data?.source ?? null),
    isLoading: query.isLoading,
    ready: query.isFetched || !uid,
  }
}

/** Ernährungs-Werte aus den Einstellungen. */
export function useNutritionPrefs(): { kcalBonus: number; mealSplit: MealSplit } {
  const { prefs } = useUserPrefs()
  return { kcalBonus: prefs.kcalBonus, mealSplit: prefs.mealSplit }
}

/** Zucker/Salz dauerhaft sichtbar statt hinter „Mehr“ (Profil → Meine Einstellungen). */
export function useNutrientPins(): { sugar: boolean; salt: boolean } {
  const { prefs } = useUserPrefs()
  return { sugar: prefs.showSugar, salt: prefs.showSalt }
}

/** Persönliches Wochenziel (aus dem Rhythmus des aktiven Trainingsplans; ohne Rhythmus: 3). */
export function useWeeklyGoal(): number {
  const { prefs } = useUserPrefs()
  const { data: plans } = usePlans()
  return useMemo(() => weeklyGoal(resolvePrograms(prefs, plans).active?.schedule ?? null), [prefs, plans])
}

/**
 * Trainingsrhythmus mit Bezug zu den echten Trainings – zentrale Stelle für alles, was den aktiven
 * Trainingsplan nutzt (Heute, Training, Wochenziel, kommende Tage, Erinnerungen, Widget, Wochenbericht):
 * Rhythmus des aktiven Plans (gelöschte Trainingstage fallen raus), Trainings-Historie mit Plan-Zuordnung,
 * was heute (`today` = Trainings-Tag) ansteht und welcher Trainingstag vorgeschlagen wird.
 */
export function useTrainingRhythm(today: string): {
  schedule: Schedule | null
  history: HistoryEntry[]
  today: TodayPlan
  goal: number
  /** Pläne geladen und Rhythmus bekannt */
  ready: boolean
  /** Aktiver Trainingsplan (null = keiner) */
  program: Program | null
  /** Trainingstage, aus denen vorgeschlagen wird (aktiver Plan; ohne Plan alle) */
  dayIds: string[]
  /** Was heute dran ist: Trainingstag laut Rhythmus oder Vorschlag aus dem aktiven Plan – oder heute selbst gewählt */
  pick: DayPick & { chosen: boolean }
  /** Wann lief welcher Trainingstag zuletzt (gemerkte Zuordnung vor heute + Übungs-Überschneidung) */
  lastDone: Map<string, string | null>
} {
  const { prefs, isLoading } = useUserPrefs()
  const { data: plans } = usePlans()
  const { data: workouts } = useWorkouts()
  const { data: allSets } = useAllSets()

  const { active } = useMemo(() => resolvePrograms(prefs, plans), [prefs, plans])
  const schedule = active?.schedule ?? null
  const dayIds = useMemo(() => (active ? active.dayIds : (plans ?? []).map((p) => p.id)), [active, plans])

  const history = useMemo(() => {
    const queueByDate = new Map<string, string>()
    for (const w of workouts ?? []) {
      const q = getPlanQueue(w.id)
      if (q) queueByDate.set(w.date, q.planId)
    }
    return buildHistory(plans ?? [], allSets ?? [], queueByDate)
  }, [plans, workouts, allSets])

  const lastDone = useMemo(() => {
    const queueDates = new Map<string, string>()
    for (const w of workouts ?? []) {
      if (w.date >= today) continue
      const q = getPlanQueue(w.id)
      if (q && (queueDates.get(q.planId) ?? '') < w.date) queueDates.set(q.planId, w.date)
    }
    return lastDoneByPlan(plans ?? [], allSets ?? [], queueDates)
  }, [plans, workouts, allSets, today])

  // „Anderer Tag“: für heute gewählter Trainingstag ersetzt den Vorschlag (startet nichts)
  const choice = useSyncExternalStore(subscribeDayChoice, () => readDayChoice(today))
  const pick = useMemo(() => {
    const byId = new Map((plans ?? []).map((p) => [p.id, p]))
    const days = dayIds.map((id) => byId.get(id)).filter((p): p is NonNullable<typeof p> => !!p)
    const base = pickDay({ days, schedule, history, lastDone, day: today })
    return applyDayChoice(base, choice, (id) => byId.has(id))
  }, [plans, dayIds, schedule, history, lastDone, today, choice])

  return {
    schedule,
    history,
    today: todayPlan(schedule, history, today),
    goal: weeklyGoal(schedule),
    ready: Boolean(plans) && !isLoading,
    program: active,
    dayIds,
    pick,
    lastDone,
  }
}
