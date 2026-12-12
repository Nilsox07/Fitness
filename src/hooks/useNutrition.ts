import { useCallback, useMemo } from 'react'
import { useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query'
import { supabase } from '../lib/supabase'
import { fetchAll } from '../lib/fetchAll'
import { localDate } from '../lib/day'
import { useAuth } from '../lib/auth'
import { judgeCheatMeal } from '../lib/ai'
import { cheatJudgeText } from '../lib/freeTexts'
import { isPremium } from '../lib/premium'
import { notifyFriendsCheat } from '../lib/push'
import { useShareCheat } from './useShareCheat'
import {
  dietToColumns,
  resolveDiet,
  rowHasDietColumns,
  setActiveDiet,
  writeDietFallback,
  type DietStyle,
} from '../lib/dietStyle'
import type { FoodEntry, NutritionSettings } from '../types'
import { foodMethod, track } from '../lib/track'
import { MK, newId } from '../lib/mutationDefaults'

/** Feste ID schon beim Eintragen – damit ein Offline-Eintrag nach dem Neustart genau einmal ankommt. */
const withId = <T extends object>(v: T): T & { id: string } => ({ ...v, id: newId() })
import type { FoodEntryInput } from '../lib/foodInsert'

/** Prüft ein geloggtes Lebensmittel und postet bei echten „Cheats" einen
 *  Freunde-Alarm (Feed + Push). Läuft im Hintergrund, Fehler werden ignoriert. */
async function maybePostCheat(
  share: boolean,
  entry: FoodEntry,
  userId: string,
  authorName: string | undefined,
  qc: QueryClient,
) {
  try {
    // Nur mit Community und ausdrücklich eingeschaltetem Teilen
    if (!share || (entry.kcal ?? 0) < 400) return
    // Höchstens ein Cheat-Alarm pro Tag – sonst wird der Feed zur Pizza-Chronik.
    const capKey = `cheat_posted_${entry.date}`
    try {
      if (localStorage.getItem(capKey)) return
    } catch {
      /* ignore */
    }
    const food = { name: entry.name, kcal: entry.kcal, protein: entry.protein, carbs: entry.carbs, fat: entry.fat }
    // Buddy Plus: KI entscheidet und neckt; kostenlos: feste Regel + Spruch.
    const res = isPremium() ? await judgeCheatMeal(food) : cheatJudgeText(food)
    if (!res.indulgent) return
    try {
      localStorage.setItem(capKey, '1')
    } catch {
      /* ignore */
    }
    const title = `🍕 ${entry.name}`
    const detail = `${Math.round(entry.kcal)} kcal${res.quip ? ` · ${res.quip}` : ''}`
    await supabase
      .from('activities')
      .insert({ user_id: userId, author_name: authorName ?? null, kind: 'cheat', title, detail })
    qc.invalidateQueries({ queryKey: ['activities'] })
    notifyFriendsCheat(`${authorName ?? 'Jemand'} hat gesündigt 🍕`, `${entry.name} · ${detail}`)
  } catch {
    /* egal */
  }
}

export function useNutritionSettings() {
  return useQuery({
    queryKey: ['nutrition_settings'],
    queryFn: async (): Promise<NutritionSettings | null> => {
      const { data, error } = await supabase.from('nutrition_settings').select('*').maybeSingle()
      if (error) throw error
      const row = (data as NutritionSettings | null) ?? null
      // Feature-Erkennung: hat die Zeile die Spalten aus Migration 0027?
      if (row) dietColumnsKnown = rowHasDietColumns(row)
      setActiveDiet(resolveDiet(row))
      return row
    },
  })
}

/** Aktive Ernährungsweise (DB oder localStorage-Fallback vor Migration 0027). */
export function useDietStyle(): DietStyle {
  const { data, dataUpdatedAt } = useNutritionSettings()
  // dataUpdatedAt: auch nach einem Fallback-Speichern (gleiche Zeile) neu auflösen
  return useMemo(() => resolveDiet(data), [data, dataUpdatedAt])
}

// null = unbekannt (noch keine Zeile gelesen) → beim Speichern ausprobieren.
let dietColumnsKnown: boolean | null = null

/** Fehler „Spalte existiert nicht" (Migration 0027 noch nicht ausgeführt)? */
function isMissingDietColumn(e: { code?: string; message?: string } | null): boolean {
  if (!e) return false
  const msg = e.message ?? ''
  return e.code === 'PGRST204' || e.code === '42703' || /diet_macro|diet_restrictions|fasting/.test(msg)
}

export type NutritionSettingsInput = Omit<NutritionSettings, 'user_id' | 'updated_at'>

/** Eingabe plus optionale Ernährungsweise (wird je nach DB-Stand gespeichert). */
export type NutritionSettingsSave = NutritionSettingsInput & { diet?: DietStyle }

export function useUpsertNutritionSettings() {
  const qc = useQueryClient()
  const { user } = useAuth()
  return useMutation({
    mutationFn: async ({ diet, ...input }: NutritionSettingsSave) => {
      // Diät-Spalten aus der Basiseingabe entfernen; sie werden unten gezielt gesetzt.
      const { diet_macro: _m, diet_restrictions: _r, fasting: _f, fasting_start: _s, ...base } = input
      const row = { ...base, user_id: user!.id, updated_at: new Date().toISOString() }
      const save = (payload: object) => supabase.from('nutrition_settings').upsert(payload).select().single()

      if (diet && dietColumnsKnown !== false) {
        const res = await save({ ...row, ...dietToColumns(diet) })
        if (!res.error) {
          dietColumnsKnown = true
          writeDietFallback(null)
          setActiveDiet(diet)
          return res.data as NutritionSettings
        }
        if (!isMissingDietColumn(res.error)) throw res.error
        dietColumnsKnown = false
      }
      const { data, error } = await save(row)
      if (error) throw error
      if (diet) {
        // Migration 0027 fehlt noch → lokal merken
        writeDietFallback(diet)
        setActiveDiet(diet)
      }
      return data as NutritionSettings
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['nutrition_settings'] }),
  })
}

export function useFoodEntries(date: string) {
  return useQuery({
    queryKey: ['food_entries', date],
    queryFn: async (): Promise<FoodEntry[]> => {
      const { data, error } = await supabase
        .from('food_entries')
        .select('*')
        .eq('date', date)
        .order('created_at', { ascending: true })
      if (error) throw error
      return data as FoodEntry[]
    },
  })
}

/**
 * Alle Essens-Einträge (für die Auswertung / Tagesverlauf). Vorab eingetragene Tage (Meal Prep, Datum in der
 * Zukunft) sind ausgeblendet – sie zählen erst an ihrem Tag (Serien, Erfolge, Durchschnitte).
 * `includePlanned` zeigt sie trotzdem (z. B. die Wochenleiste der Ernährung).
 */
export function useAllFoodEntries(opts: { includePlanned?: boolean } = {}) {
  const today = localDate()
  const hidePlanned = useCallback((list: FoodEntry[]) => list.filter((e) => e.date <= today), [today])
  return useQuery({
    queryKey: ['food_entries', 'all'],
    select: opts.includePlanned ? undefined : hidePlanned,
    queryFn: async (): Promise<FoodEntry[]> => {
      // seitenweise: nach ein paar Monaten sind es schnell mehr als 1.000 Einträge
      const data = await fetchAll<FoodEntry>(() => supabase.from('food_entries').select('*'))
      return data.sort((a, b) => a.date.localeCompare(b.date) || (a.created_at ?? '').localeCompare(b.created_at ?? ''))
    },
  })
}

export type { FoodEntryInput } from '../lib/foodInsert'

export function useAddFoodEntry() {
  const qc = useQueryClient()
  const { user } = useAuth()
  const share = useShareCheat().enabled
  // Speichern übernimmt die registrierte Standard-Funktion (MK.foodAdd) – so läuft ein offline
  // eingetragener Eintrag auch nach einem Neustart der App noch durch.
  const m = useMutation<FoodEntry, Error, FoodEntryInput & { id: string }>({
    mutationKey: MK.foodAdd,
    onSuccess: (s) => {
      track('food_logged', { method: foodMethod(!!s?.barcode) })
      void maybePostCheat(share, s, user!.id, user?.email?.split('@')[0], qc)
    },
  })
  const mutate = useCallback(
    (input: FoodEntryInput, opts?: Parameters<typeof m.mutate>[1]) => m.mutate(withId(input), opts),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [m.mutate],
  )
  const mutateAsync = useCallback(
    (input: FoodEntryInput, opts?: Parameters<typeof m.mutateAsync>[1]) => m.mutateAsync(withId(input), opts),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [m.mutateAsync],
  )
  return { ...m, mutate, mutateAsync }
}

/** Mehrere Einträge in EINEM Insert (KI-Schätzung, Tagesplan) — alles oder nichts,
 *  keine halb geloggten Listen bei Netzfehlern; Cache nur einmal invalidieren. */
export function useAddFoodEntries() {
  const qc = useQueryClient()
  const { user } = useAuth()
  const share = useShareCheat().enabled
  const m = useMutation<FoodEntry[], Error, (FoodEntryInput & { id: string })[]>({
    mutationKey: MK.foodAddMany,
    onSuccess: (rows) => {
      if (rows.length) track('food_logged', { method: foodMethod(rows.some((r) => r.barcode)), items: rows.length })
      for (const r of rows) void maybePostCheat(share, r, user!.id, user?.email?.split('@')[0], qc)
    },
  })
  const mutate = useCallback(
    (inputs: FoodEntryInput[], opts?: Parameters<typeof m.mutate>[1]) => m.mutate(inputs.map(withId), opts),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [m.mutate],
  )
  const mutateAsync = useCallback(
    (inputs: FoodEntryInput[], opts?: Parameters<typeof m.mutateAsync>[1]) => m.mutateAsync(inputs.map(withId), opts),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [m.mutateAsync],
  )
  return { ...m, mutate, mutateAsync }
}

export function useDeleteFoodEntry() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (entry: FoodEntry) => {
      const { error } = await supabase.from('food_entries').delete().eq('id', entry.id)
      if (error) throw error
      return entry
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['food_entries'] }),
  })
}

export function useUpdateFoodEntry() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, ...patch }: Partial<FoodEntry> & { id: string }) => {
      const { error } = await supabase.from('food_entries').update(patch).eq('id', id)
      if (error) throw error
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['food_entries'] }),
  })
}
