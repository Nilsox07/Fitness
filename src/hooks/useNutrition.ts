import { useCallback, useMemo } from 'react'
import { isMissingParts, splitRows, type FoodPart } from '../lib/foodParts'
import { useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query'
import { supabase } from '../lib/supabase'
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
import { isMissingFluidColumn, rememberFluid } from '../lib/fluid'
import type { Micros } from '../lib/micros'
import { foodMethod, track } from '../lib/track'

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
      const { data, error } = await supabase
        .from('food_entries')
        .select('*')
        .order('date', { ascending: true })
        .order('created_at', { ascending: true })
      if (error) throw error
      return data as FoodEntry[]
    },
  })
}

export type FoodEntryInput = Pick<
  FoodEntry,
  | 'date'
  | 'name'
  | 'amount_g'
  | 'kcal'
  | 'protein'
  | 'carbs'
  | 'fat'
  | 'fiber'
  | 'sugar'
  | 'sat_fat'
  | 'salt'
  | 'barcode'
  | 'meal'
> & { fluid_ml?: number | null; micros?: Micros | null; parts?: FoodPart[] | null }

// Spalte fluid_ml (Migration 0029) fehlt? Wird beim ersten Fehler gemerkt.
let fluidColumnMissing = false

/** Einträge speichern; fehlt die Spalte fluid_ml noch, Getränke-ml lokal merken. */
// Spalte micros (Migration 0045) fehlt? Dann ohne Vitamine speichern statt zu scheitern.
let microsColumnMissing = false
const isMissingMicros = (e: { code?: string; message?: string } | null) =>
  !!e && (e.code === 'PGRST204' || e.code === '42703') && /micros/.test(e.message ?? '')

// Spalte parts (Migration 0050) fehlt? Dann zusammengesetzte Einträge wieder einzeln speichern.
let partsColumnMissing = false

async function insertFood(rows: (FoodEntryInput & { user_id: string })[]): Promise<FoodEntry[]> {
  if (rows.some((r) => r.parts)) {
    if (!partsColumnMissing) {
      try {
        return await insertFoodMicros(rows)
      } catch (e) {
        if (!isMissingParts(e as { code?: string; message?: string })) throw e
        partsColumnMissing = true
      }
    }
    rows = splitRows(rows)
  }
  return insertFoodMicros(rows)
}

async function insertFoodMicros(rows: (FoodEntryInput & { user_id: string })[]): Promise<FoodEntry[]> {
  const withMicros = rows.some((r) => r.micros)
  if (withMicros && !microsColumnMissing) {
    const res = await supabase.from('food_entries').insert(rows).select()
    if (!res.error) return res.data as FoodEntry[]
    if (!isMissingMicros(res.error)) {
      if (!isMissingFluidColumn(res.error)) throw res.error
    } else microsColumnMissing = true
  }
  rows = rows.map(({ micros: _m, ...r }) => (void _m, r))
  return insertFoodBase(rows)
}

async function insertFoodBase(rows: (FoodEntryInput & { user_id: string })[]): Promise<FoodEntry[]> {
  const strip = (r: FoodEntryInput & { user_id: string }) => {
    const { fluid_ml: _f, ...rest } = r
    void _f
    return rest
  }
  if (!fluidColumnMissing) {
    const res = await supabase.from('food_entries').insert(rows).select()
    if (!res.error) return res.data as FoodEntry[]
    if (!isMissingFluidColumn(res.error)) throw res.error
    fluidColumnMissing = true
  }
  const res = await supabase.from('food_entries').insert(rows.map(strip)).select()
  if (res.error) throw res.error
  const data = res.data as FoodEntry[]
  data.forEach((d, i) => rememberFluid(d.id, rows[i]?.fluid_ml ?? 0))
  return data
}

export function useAddFoodEntry() {
  const qc = useQueryClient()
  const { user } = useAuth()
  const share = useShareCheat().enabled
  return useMutation({
    mutationFn: async (input: FoodEntryInput) => {
      const [row] = await insertFood([{ ...input, user_id: user!.id }])
      return row
    },
    onSuccess: (s) => {
      qc.invalidateQueries({ queryKey: ['food_entries'] })
      track('food_logged', { method: foodMethod(!!s?.barcode) })
      void maybePostCheat(share, s, user!.id, user?.email?.split('@')[0], qc)
    },
  })
}

/** Mehrere Einträge in EINEM Insert (KI-Schätzung, Tagesplan) — alles oder nichts,
 *  keine halb geloggten Listen bei Netzfehlern; Cache nur einmal invalidieren. */
export function useAddFoodEntries() {
  const qc = useQueryClient()
  const { user } = useAuth()
  const share = useShareCheat().enabled
  return useMutation({
    mutationFn: async (inputs: FoodEntryInput[]) => {
      if (inputs.length === 0) return [] as FoodEntry[]
      return insertFood(inputs.map((i) => ({ ...i, user_id: user!.id })))
    },
    onSuccess: (rows) => {
      qc.invalidateQueries({ queryKey: ['food_entries'] })
      if (rows.length) track('food_logged', { method: foodMethod(rows.some((r) => r.barcode)), items: rows.length })
      for (const r of rows) void maybePostCheat(share, r, user!.id, user?.email?.split('@')[0], qc)
    },
  })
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
