import type { CSSProperties } from 'react'
import { Play } from 'lucide-react'
import { estimateMinutes } from '../../lib/home'
import type { Exercise, PlanWithExercises } from '../../types'
import { BigNum } from '../ui/f2'
import { agoShort, muscleWeights } from '../exercises/muscle'

type CardProps = {
  plan: PlanWithExercises
  exById: Map<string, Exercise>
  lastDone: string | null | undefined
  today: string
  onOpen: () => void
  onStart: () => void
  style?: CSSProperties
  /** Statt der Muskeln: z. B. wann der Trainingstag im Plan dran ist („2× pro Woche“) */
  note?: string | null
}

function planFacts(
  plan: PlanWithExercises,
  exById: Map<string, Exercise>,
  lastDone: string | null | undefined,
  today: string,
) {
  const exs = plan.exercise_ids.map((id) => exById.get(id)).filter((e): e is Exercise => Boolean(e))
  const count = plan.exercise_ids.length
  return {
    count,
    minutes: count > 0 ? estimateMinutes(count) : 0,
    muscles: muscleWeights(exs)
      .slice(0, 3)
      .map((w) => w.muscle),
    ago: agoShort(lastDone, today),
  }
}

/** Trainingstag-Kachel: Dauer groß, Name & Meta darunter, runder schwarzer Start-Knopf. Antippen = bearbeiten. */
export function PlanTile({ plan, exById, lastDone, today, onOpen, onStart, style, note }: CardProps) {
  const { count, minutes, muscles, ago } = planFacts(plan, exById, lastDone, today)
  const meta =
    count === 0
      ? 'Noch keine Übungen'
      : [`${count} ${count === 1 ? 'Übung' : 'Übungen'}`, ago ?? 'noch nie'].join(' · ')
  return (
    <li className="anim-rise relative" style={style}>
      <button
        className="card press flex h-[156px] w-full flex-col justify-between text-left"
        onClick={onOpen}
        aria-label={`${plan.name} bearbeiten`}
      >
        <span className="pr-12">
          {count > 0 ? (
            <BigNum value={minutes} unit="min" size="lg" />
          ) : (
            <span className="block text-[15px] font-semibold text-cocoa-muted">Leer</span>
          )}
        </span>
        <span className="block w-full min-w-0">
          <span className="block truncate text-[17px] font-semibold tracking-[-0.01em]">{plan.name}</span>
          <span className="block truncate text-xs text-cocoa-light">{meta}</span>
          {note ? (
            <span className="block truncate text-xs font-semibold text-cocoa">{note}</span>
          ) : (
            muscles.length > 0 && <span className="block truncate text-xs text-cocoa-muted">{muscles.join(' · ')}</span>
          )}
        </span>
      </button>
      {count > 0 && (
        <button
          className="absolute right-3 top-3 grid h-11 w-11 place-items-center rounded-full bg-cocoa text-bg transition active:scale-90"
          onClick={onStart}
          aria-label={`${plan.name} starten`}
        >
          <Play size={16} className="ml-0.5 fill-current" />
        </button>
      )}
    </li>
  )
}
