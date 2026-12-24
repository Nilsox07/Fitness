// Lokaler Zustand der laufenden Trainings-Session (pro Workout): Reihenfolge der
// Übungen in der Übungsleiste und Supersatz-Paare. Bewusst nur lokal — das ist
// reine Bedien-Info und muss nicht in die Datenbank.

function read<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key)
    return raw ? (JSON.parse(raw) as T) : fallback
  } catch {
    return fallback
  }
}
function write(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch {
    /* ignore */
  }
}

// ---- Reihenfolge der Übungen ---------------------------------------------

export function getOrder(workoutId: string): string[] {
  return read<string[]>(`wo_order_${workoutId}`, [])
}

export function appendOrder(workoutId: string, ids: string[]) {
  const cur = getOrder(workoutId)
  const next = [...cur, ...ids.filter((id) => !cur.includes(id))]
  write(`wo_order_${workoutId}`, next)
}

/** Reihenfolge der heutigen Übungen festlegen (z. B. nach dem Umsortieren). */
export function setOrder(workoutId: string, ids: string[]) {
  write(`wo_order_${workoutId}`, [...new Set(ids)])
}

/**
 * Übung im laufenden Training verschieben: `started` = schon begonnene Übungen (Leiste),
 * `planned` = laut Plan noch offene. Liefert die neue Reihenfolge beider Teile und der ganzen Liste.
 */
export function moveInSession(
  started: readonly string[],
  planned: readonly string[],
  from: number,
  to: number,
): { started: string[]; planned: string[]; all: string[] } {
  const all = [...started, ...planned.filter((id) => !started.includes(id))]
  if (from < 0 || from >= all.length || to < 0 || to >= all.length || from === to)
    return { started: [...started], planned: [...planned], all }
  const [x] = all.splice(from, 1)
  all.splice(to, 0, x)
  return { started: all.filter((id) => started.includes(id)), planned: all.filter((id) => !started.includes(id)), all }
}

/** Sortiert die heutigen Übungs-IDs nach gespeicherter Reihenfolge (Rest hinten). */
export function sortByOrder(workoutId: string, ids: string[]): string[] {
  const order = getOrder(workoutId)
  const known = order.filter((id) => ids.includes(id))
  const rest = ids.filter((id) => !order.includes(id))
  return [...known, ...rest]
}

// ---- Aktiver Plan als Vorlage (Reihenfolge, nicht vorab angelegt) ----------

export interface PlanQueue {
  planId: string
  ids: string[]
}

export function getPlanQueue(workoutId: string): PlanQueue | null {
  return read<PlanQueue | null>(`wo_plan_${workoutId}`, null)
}

export function setPlanQueue(workoutId: string, q: PlanQueue | null) {
  write(`wo_plan_${workoutId}`, q)
}

/** Heute getauschte Übungen (alt → neu) – am Ende fragt die App, ob das in den Plan soll. */
export function getSwaps(workoutId: string): [string, string][] {
  return read<[string, string][]>(`wo_swaps_${workoutId}`, [])
}

export function addSwap(workoutId: string, from: string, to: string) {
  write(`wo_swaps_${workoutId}`, [...getSwaps(workoutId), [from, to]])
}

// ---- Supersätze ------------------------------------------------------------

export type Pair = [string, string]

export function getPairs(workoutId: string): Pair[] {
  return read<Pair[]>(`wo_supersets_${workoutId}`, [])
}

export function setPairs(workoutId: string, pairs: Pair[]) {
  write(`wo_supersets_${workoutId}`, pairs)
}

export function pairOf(pairs: Pair[], exId: string): Pair | null {
  return pairs.find((p) => p[0] === exId || p[1] === exId) ?? null
}

export function partnerOf(pairs: Pair[], exId: string): string | null {
  const p = pairOf(pairs, exId)
  if (!p) return null
  return p[0] === exId ? p[1] : p[0]
}

export interface RoundSet {
  set_type: string
  done: boolean
}

/**
 * Wie vielte Satz seines Typs ist ein Satz? (0 = erster Aufwärm-/Arbeits-/Dropsatz)
 * `list` = alle Sätze der Übung in Reihenfolge.
 */
export function typeOccurrence<T extends { set_type: string }>(list: T[], index: number): number {
  const type = list[index]?.set_type
  return list.slice(0, Math.max(0, index)).filter((x) => x.set_type === type).length
}

/** Der Satz gleichen Typs an gleicher Position (k-ter Arbeitssatz ↔ k-ter Arbeitssatz). */
export function matchingSet<T extends { set_type: string }>(
  list: T[],
  setType: string,
  occurrence: number,
): T | undefined {
  return list.filter((x) => x.set_type === setType)[occurrence]
}

/**
 * Was passiert, nachdem ein Satz einer Übung erledigt wurde?
 * Runden werden nach Satz-Typ + Position innerhalb des Typs zugeordnet (wie die
 * Spalte „Vorher"): der 1. Arbeitssatz von A1 gehört zum 1. Arbeitssatz von A2 —
 * auch wenn nur eine der Übungen einen Aufwärmsatz hat.
 * - Ohne Supersatz: Pause starten, auf der Übung bleiben.
 * - Im Supersatz und der passende Satz der Partner-Übung ist noch offen:
 *   KEINE Pause (`next` = Partner, nur als Hinweis – die App wechselt nicht selbst).
 * - Im Supersatz und die Runde ist komplett (oder der Partner hat keinen
 *   passenden Satz): Pause starten.
 */
export function afterSetDone(opts: {
  exId: string
  setType: string
  /** Position des Satzes innerhalb seines Typs (siehe typeOccurrence) */
  occurrence: number
  pairs: Pair[]
  setsOf: (exId: string) => RoundSet[]
}): { next: string | null; rest: boolean } {
  const pair = pairOf(opts.pairs, opts.exId)
  if (!pair) return { next: null, rest: true }
  const partner = pair[0] === opts.exId ? pair[1] : pair[0]
  const partnerSet = matchingSet(opts.setsOf(partner), opts.setType, opts.occurrence)
  if (partnerSet && !partnerSet.done) return { next: partner, rest: false }
  // Runde komplett (oder Partner hat weniger Sätze dieses Typs)
  return { next: pair[0] === opts.exId ? null : pair[0], rest: true }
}

// ---- Pausentimer-Modus -----------------------------------------------------

/**
 * 'auto'  = startet nach einem Satz — bei Supersätzen aber erst, wenn die
 *           Runde (beide Übungen) erledigt ist.
 * 'off'   = nur manuell.
 */
export type RestMode = 'auto' | 'off'

export function getRestMode(): RestMode {
  try {
    const m = localStorage.getItem('rest_mode')
    if (m === 'auto' || m === 'off') return m
    // Alte Einstellung übernehmen
    return localStorage.getItem('rest_auto') === '0' ? 'off' : 'auto'
  } catch {
    return 'auto'
  }
}

export function setRestMode(m: RestMode) {
  try {
    localStorage.setItem('rest_mode', m)
  } catch {
    /* ignore */
  }
}

export function getRestSeconds(): number {
  try {
    const v = Number(localStorage.getItem('rest_seconds'))
    return Number.isFinite(v) && v > 0 ? v : 120
  } catch {
    return 120
  }
}

/** Meldet geänderte Pausen-Einstellungen (RestSync speichert sie geräteübergreifend). */
export const REST_CHANGED_EVENT = 'rest-settings-changed'
function restChanged() {
  try {
    window.dispatchEvent(new Event(REST_CHANGED_EVENT))
  } catch {
    /* ignore */
  }
}

export function setRestSeconds(sec: number) {
  try {
    localStorage.setItem('rest_seconds', String(sec))
  } catch {
    /* ignore */
  }
  restChanged()
}

/** Alle Pausen-Einstellungen dieses Geräts (für den Abgleich mit dem Konto). */
export function localRestSettings(): { seconds: number | null; perExercise: Record<string, number> } {
  const per: Record<string, number> = {}
  let seconds: number | null = null
  try {
    const v = Number(localStorage.getItem('rest_seconds'))
    if (Number.isFinite(v) && v > 0) seconds = v
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i)
      if (!k?.startsWith('rest_ex_')) continue
      const n = Number(localStorage.getItem(k))
      if (Number.isFinite(n) && n > 0) per[k.slice(8)] = n
    }
  } catch {
    /* ignore */
  }
  return { seconds, perExercise: per }
}

/**
 * Gespeicherte Konto-Einstellungen auf dieses Gerät übernehmen (Konto gewinnt).
 * `exact`: was im Konto fehlt, wird auch hier entfernt (z. B. „Standard“ auf einem anderen Gerät gewählt).
 */
export function applyRestSettings(r: { seconds: number | null; perExercise: Record<string, number> }, exact = false) {
  try {
    if (r.seconds) localStorage.setItem('rest_seconds', String(r.seconds))
    else if (exact) localStorage.removeItem('rest_seconds')
    if (exact) {
      const stale: string[] = []
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i)
        if (k?.startsWith('rest_ex_') && !(k.slice(8) in r.perExercise)) stale.push(k)
      }
      for (const k of stale) localStorage.removeItem(k)
    }
    for (const [id, sec] of Object.entries(r.perExercise)) localStorage.setItem(`rest_ex_${id}`, String(sec))
  } catch {
    /* ignore */
  }
}

// ---- Pausenlänge nach Satztyp ----------------------------------------------

type SetKind = 'warmup' | 'working' | 'drop'

/** Pausen-Regeln nach Satztyp (selbst einstellbar, Sekunden). */
export interface RestRules {
  /** Aufwärmsatz → nächster Aufwärmsatz */
  warmupToWarmup: number
  /** Letzter Aufwärmsatz → erster Arbeitssatz */
  warmupToWorking: number
  /** Pause direkt vor einem Dropsatz (0 = sofort weiter) */
  beforeDrop: number
}

export const DEFAULT_REST_RULES: RestRules = { warmupToWarmup: 45, warmupToWorking: 90, beforeDrop: 0 }

export function getRestRules(): RestRules {
  try {
    const raw = JSON.parse(localStorage.getItem('rest_rules') || '{}') as Partial<RestRules>
    const pick = (v: unknown, d: number) => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? v : d)
    return {
      warmupToWarmup: pick(raw.warmupToWarmup, DEFAULT_REST_RULES.warmupToWarmup),
      warmupToWorking: pick(raw.warmupToWorking, DEFAULT_REST_RULES.warmupToWorking),
      beforeDrop: pick(raw.beforeDrop, DEFAULT_REST_RULES.beforeDrop),
    }
  } catch {
    return { ...DEFAULT_REST_RULES }
  }
}

export function setRestRules(rules: RestRules) {
  try {
    localStorage.setItem('rest_rules', JSON.stringify(rules))
  } catch {
    /* ignore */
  }
}

/**
 * Wie lange nach einem Satz pausieren?
 * - Vor einem Dropsatz: Regel „beforeDrop" (Standard 0 = sofort weiter).
 * - Nach dem Aufwärmen: Regeln für Aufwärm→Aufwärm bzw. Aufwärm→Arbeitssatz.
 * - Sonst: die eingestellte Pause (Übung oder global).
 */
export function restSecondsAfter(
  done: SetKind,
  next: SetKind | null,
  base: number,
  rules: RestRules = DEFAULT_REST_RULES,
): number {
  if (next === 'drop') return rules.beforeDrop
  if (done === 'warmup') return next === 'warmup' ? rules.warmupToWarmup : rules.warmupToWorking
  return base
}

/** Eigene Pause pro Übung (z. B. 3:00 bei Kniebeugen, 1:30 bei Curls); null = Standard. */
export function getExerciseRest(exId: string): number | null {
  try {
    const v = Number(localStorage.getItem(`rest_ex_${exId}`))
    return Number.isFinite(v) && v > 0 ? v : null
  } catch {
    return null
  }
}

export function setExerciseRest(exId: string, sec: number | null) {
  try {
    if (sec == null) localStorage.removeItem(`rest_ex_${exId}`)
    else localStorage.setItem(`rest_ex_${exId}`, String(sec))
  } catch {
    /* ignore */
  }
  restChanged()
}

// ---- Sätze umsortieren -----------------------------------------------------

/**
 * Satz von Position `from` nach `to` schieben und neu durchnummerieren (1, 2, 3 …).
 * Liefert nur die Sätze, deren Nummer sich ändert – als Patch fürs Speichern.
 */
export function renumberedSets<T extends { id: string; set_number: number }>(
  list: readonly T[],
  from: number,
  to: number,
): { id: string; set_number: number }[] {
  if (from === to || from < 0 || from >= list.length || to < 0 || to >= list.length) return []
  const next = [...list]
  const [x] = next.splice(from, 1)
  next.splice(to, 0, x)
  return next.flatMap((s, i) => (s.set_number === i + 1 ? [] : [{ id: s.id, set_number: i + 1 }]))
}

/**
 * Satz bekommt einen neuen Typ → an die passende Stelle: Aufwärmen nach oben (hinter andere
 * Aufwärmsätze), Arbeitssatz hinter den letzten Arbeitssatz (vor Drops), Drop ans Ende.
 * Liefert die Nummern-Patches (ohne den Typ selbst).
 */
export function placeForType<T extends { id: string; set_number: number; set_type: string }>(
  list: readonly T[],
  id: string,
  type: string,
): { id: string; set_number: number }[] {
  const from = list.findIndex((s) => s.id === id)
  if (from < 0) return []
  const others = list.filter((s) => s.id !== id)
  let to: number
  if (type === 'warmup') to = others.filter((s) => s.set_type === 'warmup').length
  else if (type === 'drop') to = others.length
  else {
    const lastWorking = others.reduce((m, s, i) => (s.set_type !== 'drop' ? i : m), -1)
    to = lastWorking + 1
  }
  const next = [...others]
  next.splice(to, 0, list[from])
  return next.flatMap((s, i) => (s.set_number === i + 1 ? [] : [{ id: s.id, set_number: i + 1 }]))
}

/** Zielposition aus Verschiebung in Pixeln und den Zeilenhöhen (Ziehen in SortableSets; getestet in workoutSession.test.ts). */
export function dropIndex(from: number, dy: number, heights: readonly number[]): number {
  let to = from
  let rest = dy
  if (dy > 0) {
    while (to < heights.length - 1 && rest > heights[to + 1] / 2) {
      rest -= heights[to + 1]
      to++
    }
  } else {
    while (to > 0 && -rest > heights[to - 1] / 2) {
      rest += heights[to - 1]
      to--
    }
  }
  return to
}
