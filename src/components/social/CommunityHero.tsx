import type { CSSProperties } from 'react'
import { CalendarClock, ChevronRight } from 'lucide-react'
import { BigNum } from '../ui/f2'
import { useCountUp } from '../food/useCountUp'

/**
 * Hauptkarte der Community (mit Freunden): Teamziel der Woche als große Zahl mit Fortschritt,
 * darunter dein Platz und der Gym-Treff als Zeile (ein Tipp zum Verabreden).
 */
export function CommunityHero({
  done,
  target,
  daysLeftText,
  rank,
  activeToday,
  gymSummary,
  onGym,
  style,
}: {
  done: number
  target: number
  daysLeftText: string
  rank: number
  activeToday: number
  gymSummary: string
  onGym: () => void
  style?: CSSProperties
}) {
  const shown = useCountUp(done, 700)
  const pct = target > 0 ? Math.min(1, done / target) : 0
  const reached = target > 0 && done >= target
  return (
    <section className="hero bg-cocoa p-5 text-bg dark:bg-sand-light dark:text-cocoa" style={style}>
      <div className="flex items-baseline justify-between gap-3">
        <p className="text-[13px] font-medium text-bg/60 dark:text-cocoa-light">
          {reached ? 'Teamziel geschafft' : 'Teamziel diese Woche'}
        </p>
        <p className="tabular shrink-0 text-[13px] text-bg/60 dark:text-cocoa-light">{daysLeftText}</p>
      </div>
      <div className="mt-1 flex items-end justify-between gap-3">
        <BigNum value={Math.round(shown)} unit={`/ ${target} Trainings`} size="xl" />
        {rank > 0 && (
          <div className="shrink-0 pb-0.5 text-right">
            <p className="tabular text-[26px] font-bold leading-none tracking-[-0.035em]">#{rank}</p>
            <p className="mt-1 text-[12px] text-bg/60 dark:text-cocoa-light">dein Platz</p>
          </div>
        )}
      </div>
      <div
        className="mt-4 h-2.5 overflow-hidden rounded-full bg-bg/15 dark:bg-cocoa/10"
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={target}
        aria-valuenow={done}
        aria-label="Teamziel"
      >
        <div className="anim-grow-x h-full rounded-full bg-brand" style={{ width: `${Math.max(3, pct * 100)}%` }} />
      </div>
      <p className="tabular mt-2 text-[13px] text-bg/60 dark:text-cocoa-light">
        {activeToday > 0 ? `${activeToday} heute aktiv` : 'Heute noch niemand aktiv'}
        {!reached && target > done ? ` · noch ${target - done} bis zum Ziel` : ''}
      </p>

      <button
        type="button"
        onClick={onGym}
        className="press mt-4 flex min-h-[52px] w-full items-center gap-3 rounded-2xl bg-bg/10 px-3.5 text-left dark:bg-white/5"
      >
        <CalendarClock size={18} className="shrink-0" />
        <span className="min-w-0 flex-1 truncate text-[15px]">
          <span className="font-semibold">Gym-Treff</span>
          <span className="text-bg/60 dark:text-cocoa-light"> · {gymSummary}</span>
        </span>
        <ChevronRight size={16} className="shrink-0 opacity-50" />
      </button>
    </section>
  )
}
