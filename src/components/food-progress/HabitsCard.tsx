import type { CSSProperties, ReactNode } from 'react'
import { Check } from 'lucide-react'
import type { Habit, HabitCell } from '../../lib/foodWeek'
import type { Period } from '../../lib/periods'
import { TipLabel } from './ui'

export interface HabitRow {
  key: string
  label: string
  /** kurzer Zusatz hinter dem Namen (z. B. „Ø 2,1 l“ oder die Serie) */
  meta?: ReactNode
  habit: Habit
}

/**
 * Gewohnheiten auf einen Blick: je Zeile ein Feld pro Tag (gefüllt = geschafft), im Jahr ein Füllstand
 * pro Monat. Rechts die Trefferquote. Heute ist gestrichelt, solange es noch nicht geschafft ist.
 */
export function HabitsCard({
  rows,
  axis,
  period,
  style,
}: {
  rows: HabitRow[]
  /** Beschriftung unter den Feldern */
  axis: string[]
  period: Period
  style?: CSSProperties
}) {
  const dense = period === 'month'
  const gap = dense ? 'gap-[3px]' : 'gap-1.5'
  const todayIdx = rows[0]?.habit.cells.findIndex((c) => c.today) ?? -1
  return (
    <section className="card space-y-3.5" style={style}>
      <TipLabel
        info={
          period === 'year'
            ? 'Ein Füllstand je Monat: Anteil der Tage, an denen du es geschafft hast. Gezählt wird ab deinem ersten Eintrag.'
            : 'Ein Feld je Tag – gefüllt heißt geschafft. „Erfasst“ = mindestens ein Eintrag. Heute zählt, sobald es geschafft ist.'
        }
      >
        Gewohnheiten
      </TipLabel>

      {rows.map((r) => (
        <div key={r.key}>
          <div className="mb-1.5 flex items-baseline justify-between gap-2">
            <p className="flex min-w-0 items-baseline gap-1.5 text-sm">
              <span className="shrink-0 font-semibold">{r.label}</span>
              {r.meta && <span className="tabular truncate text-xs text-cocoa-muted">{r.meta}</span>}
            </p>
            <p className="tabular shrink-0 text-sm font-bold">
              {r.habit.days > 0 ? (
                <>
                  {r.habit.hits}
                  <span className="font-medium text-cocoa-muted">/{r.habit.days}</span>
                </>
              ) : (
                <span className="font-medium text-cocoa-muted">–</span>
              )}
            </p>
          </div>
          <div className={`flex ${gap}`} role="list" aria-label={`${r.label}: ${r.habit.hits} von ${r.habit.days}`}>
            {r.habit.cells.map((c, i) => (
              <Cell key={c.key} c={c} i={i} dense={dense} year={period === 'year'} />
            ))}
          </div>
        </div>
      ))}

      <div className={`-mt-1 flex ${gap}`} aria-hidden>
        {axis.map((l, i) => (
          <span
            key={i}
            className={`min-w-0 flex-1 overflow-visible whitespace-nowrap text-[11px] ${dense ? 'text-left' : 'text-center'} ${
              i === todayIdx ? 'font-semibold text-cocoa' : 'text-cocoa-muted'
            }`}
          >
            {l}
          </span>
        ))}
      </div>
    </section>
  )
}

function Cell({ c, i, dense, year }: { c: HabitCell; i: number; dense: boolean; year: boolean }) {
  const shape = `${dense ? 'h-6 rounded-[4px]' : 'h-8 rounded-[10px]'} min-w-0 flex-1`
  const delay = { animationDelay: `${Math.min(i, 31) * 22}ms` }
  const label =
    c.value === null ? 'zählt nicht' : c.value >= 1 ? 'geschafft' : c.today ? 'läuft noch' : 'nicht geschafft'
  if (c.value === null)
    return (
      <span
        role="listitem"
        aria-label={`${c.key}: ${label}`}
        className={`${shape} ${dense || year ? 'bg-sand/50' : 'border border-dashed border-sand-dark'}`}
      />
    )
  if (year)
    return (
      <span
        role="listitem"
        aria-label={`${c.key}: ${Math.round(c.value * 100)} %`}
        className={`${shape} flex items-end overflow-hidden bg-sand ${c.today ? 'ring-2 ring-cocoa/25 ring-offset-1 ring-offset-cream' : ''}`}
      >
        <span className="anim-grow-y block w-full bg-brand" style={{ height: `${c.value * 100}%`, ...delay }} />
      </span>
    )
  if (c.value >= 1)
    return (
      <span
        role="listitem"
        aria-label={`${c.key}: ${label}`}
        className={`${shape} anim-grow-y grid place-items-center bg-brand text-on-brand`}
        style={delay}
      >
        {!dense && <Check size={13} strokeWidth={3} />}
      </span>
    )
  return (
    <span
      role="listitem"
      aria-label={`${c.key}: ${label}`}
      className={`${shape} ${c.today ? 'border-2 border-dashed border-cocoa/30' : 'bg-sand'}`}
    />
  )
}
