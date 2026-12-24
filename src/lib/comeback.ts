// Wiedereinstieg: Welches Gewicht passt, wenn eine Übung länger nicht dran war?
//
// Zwei Fälle (Schätzwerte, bewusst vorsichtig):
// 1. Der Muskel hat auch pausiert (z. B. monatelang kein Beintraining) → leichter starten. Maximalkraft sinkt
//    messbar erst nach etwa 3 Wochen, danach langsam weiter (Bosquet 2013). Nach 10 Wochen Pause war das alte
//    Niveau in rund 5 Wochen Training wieder da (Halonen 2024) – deshalb zählt Training seit der Rückkehr als
//    Aufholen, mit der halben Pausenlänge als Dauer.
// 2. Der Muskel wurde mit einer anderen Übung weiter trainiert → kein Abzug. Ist diese Übung stärker geworden,
//    überträgt sich ein Teil davon (Kraft ist teils übungsspezifisch): halb bei ähnlicher Bewegungsart, sonst ein
//    Viertel, höchstens +10 %.
// Reine Logik – getestet in comeback.test.ts.

import { onlyWorking, setBest1RM } from './analytics'
import { overlap, type MuscleInfo } from './fatigue'
import type { SetWithDate } from '../types'

/** Erst ab so vielen Tagen Pause ändert sich der Vorschlag. */
export const BREAK_MIN_DAYS = 21
const MAX_GAIN = 0.1

/** Startgewicht nach einer Pause (Anteil des letzten Arbeitsgewichts), dazwischen linear. */
const CURVE: [days: number, factor: number][] = [
  [21, 0.95],
  [56, 0.9],
  [91, 0.85],
  [182, 0.75],
  [365, 0.65],
]

export function breakFactor(days: number): number {
  if (days < BREAK_MIN_DAYS) return 1
  for (let i = 1; i < CURVE.length; i++) {
    const [d0, f0] = CURVE[i - 1]
    const [d1, f1] = CURVE[i]
    if (days <= d1) return f0 + ((f1 - f0) * (days - d0)) / (d1 - d0)
  }
  return CURVE[CURVE.length - 1][1]
}

export interface Comeback {
  /** Tage seit dem letzten Mal mit dieser Übung */
  days: number
  /** rested = Muskel hat pausiert, trained = mit anderer Übung weiter trainiert und stärker geworden */
  kind: 'rested' | 'trained'
  /** Startgewicht im Verhältnis zum letzten Arbeitsgewicht */
  factor: number
  /** trained: Übung, die den Muskel weiter gefordert hat */
  viaId?: string
}

const dayDiff = (a: string, b: string) =>
  Math.round((Date.parse(`${b}T12:00:00Z`) - Date.parse(`${a}T12:00:00Z`)) / 86_400_000)

/** Mehrgelenkig? Daran, ob andere Muskeln mitarbeiten. */
const compound = (m: MuscleInfo) => (m.secondary_muscles ?? []).length > 0

/** Bestes geschätztes Maximum je Trainingstag, aufsteigend. */
function bestByDay(sets: readonly SetWithDate[]): { date: string; e1: number }[] {
  const m = new Map<string, number>()
  for (const s of sets) m.set(s.date, Math.max(m.get(s.date) ?? 0, setBest1RM(s)))
  return [...m].map(([date, e1]) => ({ date, e1 })).sort((a, b) => a.date.localeCompare(b.date))
}

const top = (l: { e1: number }[]) => Math.max(0, ...l.map((x) => x.e1))

/** Einordnung der Pause; null = keine nennenswerte Pause oder nichts zu ändern. */
export function comebackFor(
  exerciseId: string,
  allSets: readonly SetWithDate[],
  muscles: ReadonlyMap<string, MuscleInfo>,
  today: string,
): Comeback | null {
  const target = muscles.get(exerciseId)
  const work = onlyWorking([...allSets]).filter((s) => s.date < today)
  const last = work.reduce((d, s) => (s.exercise_id === exerciseId && s.date > d ? s.date : d), '')
  if (!target || !last) return null
  const days = dayDiff(last, today)
  if (days < BREAK_MIN_DAYS) return null

  // An welchen Tagen seitdem wurde der Muskel spürbar trainiert? (mind. 2 Sätze, Mitarbeit zählt halb)
  const load = new Map<string, number>()
  for (const s of work) {
    if (s.date <= last || s.exercise_id === exerciseId) continue
    const m = muscles.get(s.exercise_id)
    const w = m ? overlap(target, m) : 0
    if (w >= 0.5) load.set(s.date, (load.get(s.date) ?? 0) + w)
  }
  const trained = [...load].filter(([, n]) => n >= 2).map(([d]) => d)

  // Längste Lücke ohne den Muskel – und wie lange er seitdem schon wieder dran ist
  const marks = [last, ...trained.sort(), today]
  let pause = 0
  let back = today
  for (let i = 1; i < marks.length; i++) {
    const gap = dayDiff(marks[i - 1], marks[i])
    if (gap > pause) {
      pause = gap
      back = marks[i]
    }
  }
  if (pause >= BREAK_MIN_DAYS) {
    const regained = Math.min(1, dayDiff(back, today) / (pause / 2))
    const factor = 1 - (1 - breakFactor(pause)) * (1 - regained)
    if (factor <= 0.98) return { days, kind: 'rested', factor }
    return null
  }

  // Durchtrainiert: Hat eine andere Übung für denselben Muskel zugelegt?
  let best: Comeback | null = null
  const others = new Set(work.map((s) => s.exercise_id))
  for (const id of others) {
    const m = muscles.get(id)
    if (id === exerciseId || !m || m.muscle_group !== target.muscle_group) continue
    const hist = bestByDay(work.filter((s) => s.exercise_id === id))
    const after = hist.filter((x) => x.date > last)
    if (after.length < 3) continue
    // Vergleich: vor der Pause der Übung, sonst die ersten beiden Trainings danach
    const before = hist.filter((x) => x.date <= last && dayDiff(x.date, last) <= 60).slice(-3)
    const from = top(before.length ? before : after.slice(0, 2))
    const now = top((before.length ? after : after.slice(2)).slice(-3))
    if (!(from > 0) || now <= from) continue
    const transfer = compound(m) === compound(target) ? 0.5 : 0.25
    const factor = 1 + Math.min(MAX_GAIN, (now / from - 1) * transfer)
    if (!best || factor > best.factor) best = { days, kind: 'trained', factor, viaId: id }
  }
  return best && best.factor >= 1.02 ? best : null
}

/** „3 Wochen“, „4 Monaten“, „über einem Jahr“ – passend nach „vor“. */
export function sinceText(days: number): string {
  if (days < 60) return `${Math.round(days / 7)} Wochen`
  if (days < 365) return `${Math.round(days / 30.4)} Monaten`
  return 'über einem Jahr'
}
