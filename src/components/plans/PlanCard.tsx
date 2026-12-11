import type { CSSProperties } from 'react'
import { PenLine, Play, Sparkles } from 'lucide-react'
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

/** Hauptkarte: der vorgeschlagene Plan – Name groß, Übungen & Dauer als große Zahlen, ein Start-Knopf. */
export function PlanHero({ plan, exById, lastDone, today, onOpen, onStart, style }: CardProps) {
  const { count, minutes, muscles, ago } = planFacts(plan, exById, lastDone, today)
  return (
    <li
      className="hero relative overflow-hidden bg-cocoa p-5 text-bg shadow-[0_18px_40px_-20px_rgb(0_0_0/0.5)] dark:bg-sand-light dark:text-cocoa dark:shadow-none"
      style={style}
    >
      <div className="flex items-start justify-between gap-3">
        <button className="min-w-0 flex-1 text-left" onClick={onOpen} aria-label={`${plan.name} bearbeiten`}>
          <span className="flex items-center gap-1.5 text-[13px] font-medium text-bg/60 dark:text-cocoa-light">
            <Sparkles size={13} />
            Vorschlag{ago ? ` · zuletzt ${ago}` : ''}
          </span>
          <span className="mt-1 block truncate text-[32px] font-bold leading-none tracking-[-0.035em]">
            {plan.name}
          </span>
        </button>
        <button
          className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-bg/10 transition active:scale-90 dark:bg-white/10"
          onClick={onOpen}
          aria-label={`${plan.name} bearbeiten`}
        >
          <PenLine size={16} />
        </button>
      </div>

      <div className="mt-4 flex items-end gap-7">
        <div>
          <BigNum value={count} size="lg" />
          <p className="mt-1 text-xs text-bg/60 dark:text-cocoa-light">{count === 1 ? 'Übung' : 'Übungen'}</p>
        </div>
        {minutes > 0 && (
          <div>
            <BigNum value={minutes} unit="min" size="lg" />
            <p className="mt-1 text-xs text-bg/60 dark:text-cocoa-light">Dauer ca.</p>
          </div>
        )}
        {muscles.length > 0 && (
          <p className="min-w-0 flex-1 truncate pb-[18px] text-right text-[13px] text-bg/60 dark:text-cocoa-light">
            {muscles.join(' · ')}
          </p>
        )}
      </div>

      <button
        className="btn-primary mt-5 h-[54px] w-full gap-2 text-base disabled:opacity-40"
        onClick={onStart}
        disabled={count === 0}
      >
        <Play size={17} className="fill-current" />
        Training starten
      </button>
    </li>
  )
}

/** Plan-Kachel: Dauer groß, Name & Meta darunter, runder schwarzer Start-Knopf. Antippen = bearbeiten. */
export function PlanTile({ plan, exById, lastDone, today, onOpen, onStart, style }: CardProps) {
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
          {muscles.length > 0 && <span className="block truncate text-xs text-cocoa-muted">{muscles.join(' · ')}</span>}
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
