// Bausteine der Seite „Pläne“: Hauptkarte eines Plans und die weiteren Pläne.
import type { CSSProperties } from 'react'
import { ChevronRight, PenLine, Play } from 'lucide-react'
import { describeProgram, type Program } from '../../lib/programs'
import type { PlanWithExercises } from '../../types'

const HERO =
  'hero relative overflow-hidden bg-cocoa p-5 text-bg shadow-[0_18px_40px_-20px_rgb(0_0_0/0.5)] dark:bg-sand-light dark:text-cocoa dark:shadow-none'
const SUB = 'text-bg/60 dark:text-cocoa-light'

/** „heute“, „morgen“, „am Mittwoch“. */
export function whenLabel(offset: number, date: string): string {
  if (offset === 0) return 'heute'
  if (offset === 1) return 'morgen'
  return `am ${new Date(date + 'T00:00:00').toLocaleDateString('de-DE', { weekday: 'long' })}`
}

/**
 * Hauptkarte eines Plans: Name, Rhythmus, wie weit die Woche ist und groß der nächste Trainingstag mit Start.
 * Die Trainingstage selbst stehen nur in der Liste darunter. Pausiert: „Diesen Plan nutzen“ statt Start.
 */
export function ProgramHero({
  program,
  next,
  week,
  busy = false,
  onEdit,
  onStart,
  onActivate,
  style,
}: {
  program: Program
  next: { plan: PlanWithExercises; when: string } | null
  /** Trainings diese Woche / Wochenziel */
  week: { done: number; goal: number } | null
  busy?: boolean
  onEdit: () => void
  onStart: (p: PlanWithExercises) => void
  /** gesetzt = pausierter Plan */
  onActivate?: () => void
  style?: CSSProperties
}) {
  const n = next?.plan.exercise_ids.length ?? 0
  return (
    <section className={HERO} style={style} aria-label={onActivate ? 'Pausierter Plan' : 'Aktiver Plan'}>
      <button type="button" className="flex w-full items-start gap-3 text-left" onClick={onEdit}>
        <span className="min-w-0 flex-1">
          <span className={`block text-[13px] font-medium ${SUB}`}>{onActivate ? 'Pausiert' : 'Dein Plan'}</span>
          <span className="mt-0.5 line-clamp-2 text-[28px] font-bold leading-[1.1] tracking-[-0.035em]">
            {program.name}
          </span>
          <span className={`mt-1.5 block truncate text-sm ${SUB}`}>{describeProgram(program)}</span>
        </span>
        <span
          className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-bg/10 dark:bg-white/10"
          aria-label="Name und Rhythmus ändern"
        >
          <PenLine size={16} />
        </span>
      </button>

      {!onActivate && week && week.goal > 0 && (
        <div className="mt-4 flex items-center gap-3">
          <div className="flex flex-1 gap-1" aria-hidden>
            {Array.from({ length: week.goal }, (_, i) => (
              <span
                key={i}
                className={`anim-grow-x h-2 flex-1 rounded-full ${i < week.done ? 'bg-brand' : 'bg-bg/15 dark:bg-white/10'}`}
                style={{ animationDelay: `${i * 60}ms` }}
              />
            ))}
          </div>
          <span className={`tabular shrink-0 text-xs font-medium ${SUB}`}>
            {week.done} von {week.goal} diese Woche
          </span>
        </div>
      )}

      {onActivate ? (
        <button className="btn-primary mt-5 h-[54px] w-full text-base" onClick={onActivate} disabled={busy}>
          Diesen Plan nutzen
        </button>
      ) : (
        next && (
          <button
            className="btn-primary mt-5 h-[60px] w-full gap-3 px-5 text-left disabled:opacity-40"
            onClick={() => onStart(next.plan)}
            disabled={n === 0}
          >
            <Play size={19} className="shrink-0 fill-current" />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[17px] font-bold leading-tight">{next.plan.name}</span>
              <span className="block truncate text-xs font-medium opacity-75">
                {n === 0 ? 'Noch keine Übungen' : `Als Nächstes ${next.when} · starten`}
              </span>
            </span>
          </button>
        )
      )}
    </section>
  )
}

/** Pausierte Pläne mit „Aktivieren“ (ein Tipp). Antippen = ansehen. */
export function PausedPrograms({
  programs,
  activeId,
  nameOf,
  busy,
  onOpen,
  onActivate,
}: {
  programs: Program[]
  /** gerade aktiver Plan (steht mit in der Liste, wenn ein anderer geöffnet ist) */
  activeId: string | null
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
              aria-label={`${p.name} ansehen`}
            >
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[15px] font-semibold">{p.name}</span>
                <span className="block truncate text-xs text-cocoa-light">
                  {names.length ? names.join(' · ') : 'Noch keine Trainingstage'}
                </span>
              </span>
              <ChevronRight size={16} className="shrink-0 text-cocoa-muted" />
            </button>
            {p.id === activeId ? (
              <span className="shrink-0 px-2 text-xs font-semibold text-cocoa-light">Aktiv</span>
            ) : (
              <button
                type="button"
                className="h-9 shrink-0 rounded-[10px] bg-cocoa px-3.5 text-sm font-semibold text-bg transition active:scale-95 disabled:opacity-40"
                onClick={() => onActivate(p.id)}
                disabled={busy || names.length === 0}
              >
                Nutzen
              </button>
            )}
          </li>
        )
      })}
    </ul>
  )
}
