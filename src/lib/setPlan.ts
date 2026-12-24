// Satz-Vorgabe je Übung im Trainingstag: Aufwärmen, Arbeitssätze, Dropsätze, bis Versagen, Supersatz.
// Gespeichert in profiles.prefs.setPlans (Trainingstag → Übung → Vorgabe). Ohne Vorgabe legt das Training
// die Sätze wie üblich an (setScheme.ts). Reine Logik – getestet in setPlan.test.ts.

import type { SetType } from '../types'

export interface SetPlan {
  /** Aufwärmsätze; null = automatisch (nur bei kaltem Muskel) */
  warmup: number | null
  working: number
  drop: number
  /** Arbeits- und Dropsätze bis zum Muskelversagen */
  failure: boolean
  /** Supersatz mit dieser Übung (steht bei beiden) */
  superset: string | null
}

/** Trainingstag-ID → Übungs-ID → Vorgabe */
export type SetPlans = Record<string, Record<string, SetPlan>>

export const MAX_WARMUP = 4
export const MAX_WORKING = 8
export const MAX_DROP = 3
const MAX_DAYS = 80
const MAX_EXERCISES = 40

const okId = (x: unknown): x is string => typeof x === 'string' && x.length > 0 && x.length < 64
const int = (v: unknown, lo: number, hi: number, fallback: number) => {
  const n = Number(v)
  return v != null && Number.isFinite(n) ? Math.min(hi, Math.max(lo, Math.round(n))) : fallback
}

export function normalizeSetPlans(raw: unknown): SetPlans {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {}
  const out: SetPlans = {}
  for (const [day, list] of Object.entries(raw as Record<string, unknown>).slice(-MAX_DAYS)) {
    if (!okId(day) || !list || typeof list !== 'object') continue
    const exs: Record<string, SetPlan> = {}
    for (const [ex, v] of Object.entries(list as Record<string, unknown>).slice(0, MAX_EXERCISES)) {
      if (!okId(ex) || !v || typeof v !== 'object') continue
      const p = v as Record<string, unknown>
      exs[ex] = {
        warmup: p.warmup == null ? null : int(p.warmup, 0, MAX_WARMUP, 0),
        working: int(p.working, 1, MAX_WORKING, 3),
        drop: int(p.drop, 0, MAX_DROP, 0),
        failure: p.failure !== false,
        superset: okId(p.superset) && p.superset !== ex ? p.superset : null,
      }
    }
    if (Object.keys(exs).length) out[day] = exs
  }
  return out
}

/** Vorgabe als Satz-Typen; `autoWarmups` gilt, wenn das Aufwärmen automatisch ist. */
export function setPlanTypes(p: SetPlan, autoWarmups: number): SetType[] {
  return [
    ...Array<SetType>(p.warmup ?? autoWarmups).fill('warmup'),
    ...Array<SetType>(p.working).fill('working'),
    ...Array<SetType>(p.drop).fill('drop'),
  ]
}

/** Anteil vom Arbeitsgewicht für den i-ten Dropsatz: 70 %, dann 55 %, dann 40 %. */
export const dropShare = (i: number) => Math.max(0.4, 0.7 - 0.15 * i)

/** Ausgangswerte fürs Bearbeiten: so, wie das Training die Übung bisher anlegen würde. */
export function setPlanFrom(types: readonly SetType[]): SetPlan {
  const n = (t: SetType) => types.filter((x) => x === t).length
  return {
    warmup: null,
    working: Math.max(1, n('working')),
    drop: Math.min(MAX_DROP, n('drop')),
    failure: true,
    superset: null,
  }
}

/**
 * Vorgabe speichern (null = wieder automatisch). Der Supersatz steht immer bei beiden Übungen: Der neue Partner
 * wird verknüpft (`partnerBase` = seine Werte, falls er noch keine Vorgabe hat), frühere Partner werden gelöst.
 */
export function withSetPlan(
  all: SetPlans,
  dayId: string,
  exId: string,
  plan: SetPlan | null,
  partnerBase?: SetPlan,
): SetPlans {
  const day = { ...(all[dayId] ?? {}) }
  const partner = plan?.superset ?? null
  for (const [id, p] of Object.entries(day))
    if (id !== exId && id !== partner && (p.superset === exId || (partner && p.superset === partner)))
      day[id] = { ...p, superset: null }
  if (plan) day[exId] = plan
  else delete day[exId]
  if (partner) {
    const base = day[partner] ?? partnerBase
    if (base) day[partner] = { ...base, superset: exId }
  }
  const next = { ...all }
  delete next[dayId] // neu ans Ende: zuletzt Geändertes bleibt bei der Obergrenze erhalten
  if (Object.keys(day).length) next[dayId] = day
  return next
}

/** Supersatz-Partner im Trainingstag – nur, wenn beide (noch) dazugehören und sich gegenseitig meinen. */
export function plannedPartner(
  day: Record<string, SetPlan> | undefined,
  exId: string,
  exerciseIds: readonly string[],
): string | null {
  const p = day?.[exId]?.superset
  return p && exerciseIds.includes(p) && day?.[p]?.superset === exId ? p : null
}

/** Kurz in einer Zeile: „3 Sätze · 1 Dropsatz · Supersatz“. */
export function describeSets(types: readonly SetType[], superset = false): string {
  const w = types.filter((t) => t === 'working').length
  const d = types.filter((t) => t === 'drop').length
  return [
    `${w} ${w === 1 ? 'Satz' : 'Sätze'}`,
    d > 0 && `${d} ${d === 1 ? 'Dropsatz' : 'Dropsätze'}`,
    superset && 'Supersatz',
  ]
    .filter(Boolean)
    .join(' · ')
}
