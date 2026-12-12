// Bausteine der Seite „Pläne“: aktiver Trainingsplan als Hauptkarte, Woche (flexibel), pausierte Pläne.
import type { CSSProperties } from 'react'
import { CalendarCheck, ChevronRight, PenLine, Play } from 'lucide-react'
import { definesDays } from '../../lib/schedule'
import { dayRhythmLabel, describeProgram, type Program } from '../../lib/programs'
import type { PlanWithExercises } from '../../types'
import { Label, Segments } from '../ui/f2'

const HERO =
  'hero relative overflow-hidden bg-cocoa p-5 text-bg shadow-[0_18px_40px_-20px_rgb(0_0_0/0.5)] dark:bg-sand-light dark:text-cocoa dark:shadow-none'
const SUB = 'text-bg/60 dark:text-cocoa-light'

/** „heute“, „morgen“, „am Mittwoch“. */
export function whenLabel(offset: number, date: string): string {
  if (offset === 0) return 'heute'
  if (offset === 1) return 'morgen'
  return `am ${new Date(date + 'T00:00:00').toLocaleDateString('de-DE', { weekday: 'long' })}`
}

/** Hauptkarte: der aktive Plan – Name, Rhythmus in einer Zeile, seine Trainingstage und was als Nächstes dran ist. */
export function ProgramHero({
  program,
  days,
  next,
  doneWeek,
  onEdit,
  onStart,
  style,
}: {
  program: Program
  days: PlanWithExercises[]
  next: { plan: PlanWithExercises; when: string } | null
  /** Flexibel: wie oft jeder Trainingstag diese Woche schon lief */
  doneWeek: Map<string, number>
  onEdit: () => void
  onStart: (p: PlanWithExercises) => void
  style?: CSSProperties
}) {
  const s = program.schedule
  const perDay = s?.type === 'flexible' ? s.perDay : undefined
  const fixed = definesDays(s)
  const label = (id: string) => {
    if (perDay?.[id]) return `${doneWeek.get(id) ?? 0}/${perDay[id]} diese Woche`
    const l = dayRhythmLabel(s, id)
    return l ?? (fixed ? 'nicht im Rhythmus' : '')
  }
  const shown = days.slice(0, 5)
  return (
    <section className={HERO} style={style} aria-label="Aktiver Plan">
      <div className="flex items-start justify-between gap-3">
        <button className="min-w-0 flex-1 text-left" onClick={onEdit} aria-label={`${program.name} bearbeiten`}>
          <span className={`flex items-center gap-1.5 text-[13px] font-medium ${SUB}`}>
            <CalendarCheck size={13} />
            Aktiver Plan
          </span>
          <span className="mt-1 block truncate text-[32px] font-bold leading-none tracking-[-0.035em]">
            {program.name}
          </span>
          <span className={`mt-2 block truncate text-sm ${SUB}`}>{describeProgram(program)}</span>
        </button>
        <button
          className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-bg/10 transition active:scale-90 dark:bg-white/10"
          onClick={onEdit}
          aria-label="Plan bearbeiten"
        >
          <PenLine size={16} />
        </button>
      </div>

      {shown.length > 0 ? (
        <ol className="mt-3">
          {shown.map((d, i) => {
            const isNext = next?.plan.id === d.id
            return (
              <li
                key={d.id}
                className="anim-rise flex items-center gap-3 py-[7px]"
                style={{ animationDelay: `${120 + i * 50}ms` }}
              >
                <span
                  className={`tabular grid h-7 w-7 shrink-0 place-items-center rounded-full text-xs font-bold ${
                    isNext ? 'bg-brand text-on-brand' : 'bg-bg/10 dark:bg-white/10'
                  }`}
                >
                  {i + 1}
                </span>
                <span className={`min-w-0 flex-1 truncate text-[15px] ${isNext ? 'font-semibold' : 'font-medium'}`}>
                  {d.name}
                </span>
                <span className="tabular shrink-0 text-xs text-bg/50 dark:text-cocoa-muted">{label(d.id)}</span>
              </li>
            )
          })}
          {days.length > shown.length && (
            <li className="pl-10 pt-0.5 text-xs text-bg/50 dark:text-cocoa-muted">
              + {days.length - shown.length} weitere
            </li>
          )}
        </ol>
      ) : (
        <p className={`mt-3 text-sm ${SUB}`}>Noch keine Trainingstage – tipp auf den Stift.</p>
      )}

      {next && (
        <>
          <p className={`mt-3 text-sm ${SUB}`}>
            Als Nächstes {next.when}: <span className="font-semibold text-bg dark:text-cocoa">{next.plan.name}</span>
          </p>
          <button
            className="btn-primary mt-3 h-[54px] w-full gap-2 text-base disabled:opacity-40"
            onClick={() => onStart(next.plan)}
            disabled={next.plan.exercise_ids.length === 0}
          >
            <Play size={17} className="fill-current" />
            Training starten
          </button>
        </>
      )}
    </section>
  )
}

/** Flexibler Plan: wie weit jeder Trainingstag diese Woche ist (Segmente = Soll). */
export function WeekGoalCard({
  program,
  days,
  doneWeek,
  onOpen,
  style,
}: {
  program: Program
  days: PlanWithExercises[]
  doneWeek: Map<string, number>
  onOpen: () => void
  style?: CSSProperties
}) {
  const s = program.schedule
  const perDay = s?.type === 'flexible' ? (s.perDay ?? {}) : {}
  const rows = days.filter((d) => perDay[d.id])
  if (rows.length === 0) return null
  const goal = rows.reduce((a, d) => a + perDay[d.id], 0)
  const done = rows.reduce((a, d) => a + Math.min(perDay[d.id], doneWeek.get(d.id) ?? 0), 0)
  return (
    <button type="button" onClick={onOpen} style={style} className="card press block w-full text-left">
      <span className="flex items-center justify-between gap-3">
        <Label>Diese Woche</Label>
        <span className="tabular text-sm font-semibold text-cocoa">
          {done}
          <span className="text-cocoa-muted">/{goal}</span>
        </span>
      </span>
      <span className="mt-2.5 block space-y-2.5">
        {rows.map((d) => {
          const n = perDay[d.id]
          const k = Math.min(n, doneWeek.get(d.id) ?? 0)
          return (
            <span key={d.id} className="flex items-center gap-3">
              <span className="min-w-0 flex-1 truncate text-[15px] font-semibold">{d.name}</span>
              <Segments value={k} total={n} className="w-24 shrink-0" />
              <span className="tabular w-8 shrink-0 text-right text-xs text-cocoa-light">
                {k}/{n}
              </span>
            </span>
          )
        })}
      </span>
    </button>
  )
}

/** Pausierte Pläne mit „Aktivieren“ (ein Tipp). Antippen = bearbeiten. */
export function PausedPrograms({
  programs,
  nameOf,
  busy,
  onOpen,
  onActivate,
}: {
  programs: Program[]
  nameOf: (id: string) => string | null
  busy: boolean
  onOpen: (id: string) => void
  onActivate: (id: string) => void
}) {
  return (
    <ul className="divide-y divide-sand-dark/40 overflow-hidden rounded-[24px] bg-cream">
      {programs.map((p) => {
        const names = p.dayIds.map(nameOf).filter((n): n is string => !!n)
        return (
          <li key={p.id} className="flex items-center gap-2 py-2.5 pl-4 pr-3">
            <button
              type="button"
              className="flex min-w-0 flex-1 items-center gap-1 text-left"
              onClick={() => onOpen(p.id)}
              aria-label={`${p.name} bearbeiten`}
            >
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[15px] font-semibold">{p.name}</span>
                <span className="block truncate text-xs text-cocoa-light">{describeProgram(p)}</span>
                <span className="block truncate text-xs text-cocoa-muted">
                  {names.length ? names.join(' · ') : 'Noch keine Trainingstage'}
                </span>
              </span>
              <ChevronRight size={16} className="shrink-0 text-cocoa-muted" />
            </button>
            <button
              type="button"
              className="h-9 shrink-0 rounded-[10px] bg-cocoa px-3.5 text-sm font-semibold text-bg transition active:scale-95 disabled:opacity-40"
              onClick={() => onActivate(p.id)}
              disabled={busy || names.length === 0}
            >
              Aktivieren
            </button>
          </li>
        )
      })}
    </ul>
  )
}
