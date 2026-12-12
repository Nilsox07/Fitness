// Essens-Einträge speichern – mit Rückfällen für ältere Datenbank-Stände (fehlende Spalten fluid_ml, micros,
// parts). Liegt hier (nicht im Hook), damit auch nach einem App-Neustart fortgesetzte Offline-Einträge es nutzen.
import { supabase } from './supabase'
import { isMissingFluidColumn, rememberFluid } from './fluid'
import { isMissingParts, splitRows, type FoodPart } from './foodParts'
import type { Micros } from './micros'
import type { FoodEntry } from '../types'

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

export async function insertFood(rows: (FoodEntryInput & { user_id: string })[]): Promise<FoodEntry[]> {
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

/**
 * Einträge mit fester ID speichern (offline vergeben). Kam ein früherer Versuch doch an
 * (Antwort verloren, dann erneut gesendet), meldet die Datenbank eine doppelte ID – dann gilt es als gespeichert.
 */
export async function insertFoodOnce(rows: (FoodEntryInput & { id: string; user_id: string })[]): Promise<FoodEntry[]> {
  try {
    return await insertFood(rows)
  } catch (e) {
    if ((e as { code?: string } | null)?.code === '23505') {
      const now = new Date().toISOString()
      return rows.map((r) => ({ created_at: now, fluid_ml: null, micros: null, parts: null, ...r }) as FoodEntry)
    }
    throw e
  }
}
