import { Check, Loader2, TriangleAlert } from 'lucide-react'
import { BigNum } from '../ui/f2'
import { enter } from '../home/motion'
import type { RunResult, RunState } from './useImportRunner'

const de = (n: number) => n.toLocaleString('de-DE')
const pl = (n: number, one: string, many: string) => `${de(n)} ${n === 1 ? one : many}`

/** Hauptkarte während des Imports: Fortschritt in Prozent, Abbrechen zwischen den Paketen. */
export function RunningHero({
  state,
  onCancel,
}: {
  state: Extract<RunState, { phase: 'running' }>
  onCancel: () => void
}) {
  const pct = Math.min(100, Math.round((state.done / Math.max(1, state.total)) * 100))
  return (
    <section
      className="hero bg-cocoa p-5 text-bg dark:bg-sand-light dark:text-cocoa"
      style={enter(1)}
      aria-live="polite"
    >
      <p className="flex items-center gap-2 text-[13px] font-medium text-bg/60 dark:text-cocoa-light">
        <Loader2 size={14} className="animate-spin" />
        {state.cancelling ? 'Halte nach diesem Paket an …' : state.step}
      </p>
      <div className="mt-2">
        <BigNum value={pct} unit="%" size="xl" />
      </div>
      <div
        className="mt-4 h-2.5 overflow-hidden rounded-full bg-bg/15 dark:bg-cocoa/10"
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={pct}
        aria-label="Fortschritt"
      >
        <div
          className="h-full rounded-full bg-brand transition-[width] duration-300"
          style={{ width: `${Math.max(3, pct)}%` }}
        />
      </div>
      <p className="tabular mt-2 text-[13px] text-bg/60 dark:text-cocoa-light">
        {de(state.done)} von {de(state.total)} Einträgen
      </p>
      <button
        type="button"
        className="btn mt-5 h-12 w-full bg-bg/10 text-bg disabled:opacity-50 dark:bg-white/10 dark:text-cocoa"
        onClick={onCancel}
        disabled={state.cancelling}
      >
        Abbrechen
      </button>
    </section>
  )
}

/** Was gespeichert wurde, als eine Zeile: „2.310 Sätze · 7 neue Übungen · 230 Gewichtswerte“. */
export function savedLine(r: RunResult): string {
  const s = r.saved
  const parts: string[] = []
  if (s.sets) parts.push(pl(s.sets, 'Satz', 'Sätze'))
  if (s.exercises) parts.push(pl(s.exercises, 'neue Übung', 'neue Übungen'))
  if (s.activities) parts.push(pl(s.activities, 'Ausdauer-Einheit', 'Ausdauer-Einheiten'))
  if (s.foods && s.workouts) parts.push(pl(s.foods, 'Essens-Eintrag', 'Essens-Einträge'))
  if (s.weights && (s.workouts || s.foods)) parts.push(pl(s.weights, 'Gewichtswert', 'Gewichtswerte'))
  return parts.join(' · ')
}

/** Überschrift nach dem Import: das Wichtigste zuerst. */
export function headline(r: RunResult): string {
  const s = r.saved
  if (s.workouts) return pl(s.workouts, 'Training', 'Trainings')
  if (s.foods) return pl(s.foods, 'Essens-Eintrag', 'Essens-Einträge')
  if (s.weights) return pl(s.weights, 'Gewichtswert', 'Gewichtswerte')
  if (s.activities) return pl(s.activities, 'Ausdauer-Einheit', 'Ausdauer-Einheiten')
  return 'Nichts Neues'
}

/** Hauptkarte nach dem Import (fertig, abgebrochen oder mit Fehler). */
export function DoneHero({
  state,
  target,
  onGo,
  onRetry,
}: {
  state: Extract<RunState, { phase: 'done' | 'cancelled' | 'error' }>
  target: { label: string } | null
  onGo: () => void
  onRetry: () => void
}) {
  const r = state.result
  const dup = r ? r.stats.dupWorkouts + r.stats.dupActivities + r.stats.dupFoods + r.stats.dupWeights : 0
  const nothing = !!r && r.saved.workouts + r.saved.foods + r.saved.weights + r.saved.activities === 0
  const title =
    state.phase === 'error'
      ? 'Nicht alles geklappt'
      : state.phase === 'cancelled'
        ? nothing || !r
          ? 'Abgebrochen – nichts übernommen'
          : `Abgebrochen: ${headline(r)} übernommen`
        : nothing
          ? 'Alles schon da'
          : `Fertig: ${headline(r!)} übernommen`
  return (
    <section
      className="hero bg-cocoa p-5 text-bg dark:bg-sand-light dark:text-cocoa"
      style={enter(1)}
      aria-live="polite"
    >
      <span className="grid h-12 w-12 place-items-center rounded-full bg-bg/10 dark:bg-white/10">
        {state.phase === 'error' ? (
          <TriangleAlert size={22} className="text-gold" />
        ) : (
          <Check size={22} strokeWidth={3} />
        )}
      </span>
      <p className="mt-3 text-[24px] font-bold leading-tight tracking-[-0.03em]">{title}</p>
      {state.phase === 'error' && <p className="mt-1 text-[14px] text-bg/70 dark:text-cocoa-light">{state.message}</p>}
      {r && savedLine(r) && <p className="tabular mt-2 text-[14px] text-bg/60 dark:text-cocoa-light">{savedLine(r)}</p>}
      {dup > 0 && (
        <p className="tabular mt-1 text-[13px] text-bg/60 dark:text-cocoa-light">
          {de(dup)} schon vorhanden – übersprungen
        </p>
      )}
      {r?.activitiesMissing && (
        <p className="mt-1 text-[13px] text-bg/60 dark:text-cocoa-light">
          Ausdauer-Einheiten ließen sich nicht speichern.
        </p>
      )}
      {state.phase === 'error' ? (
        <button type="button" className="btn-primary mt-5 h-[54px] w-full text-base" onClick={onRetry}>
          Nochmal versuchen
        </button>
      ) : (
        target && (
          <button type="button" className="btn-primary mt-5 h-[54px] w-full text-base" onClick={onGo}>
            {target.label}
          </button>
        )
      )}
    </section>
  )
}
