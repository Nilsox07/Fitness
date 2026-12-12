import { useState } from 'react'
import { Dumbbell, Footprints, Moon, Play, StretchHorizontal } from 'lucide-react'
import type { PlanWithExercises } from '../../types'
import { enter } from './motion'
import { PlanPickerSheet } from './PlanPicker'
import { BuddyLine, HeroWithBuddy, type HeroBuddyData } from './HeroBuddy'
import { setDayChoice } from '../../lib/dayChoice'

const IDEAS = [
  { icon: Footprints, title: 'Spaziergang', sub: '20–30 Min an der frischen Luft' },
  { icon: StretchHorizontal, title: 'Dehnen', sub: '10 Min Mobility für Hüfte & Schultern' },
]

/** Hauptkarte für Ruhetage laut Rhythmus — mit „Trotzdem trainieren". */
export function RestDayCard({
  plans,
  nextUp,
  highlightId,
  exerciseCount,
  lastDone,
  today,
  busy,
  error,
  onStartFree,
  index,
  buddy,
  inPlan,
  programName = null,
}: {
  plans: PlanWithExercises[]
  /** Nächstes geplantes Training, z. B. { name: 'Pull', when: 'morgen' } */
  nextUp: { name: string; when: string } | null
  highlightId: string | null
  exerciseCount: (p: PlanWithExercises) => number
  lastDone: Map<string, string | null>
  today: string
  busy: boolean
  error: Error | null
  onStartFree: () => void
  index: number
  /** Buddy sitzt oben rechts auf der Karte, sein Spruch steht oben in der Karte. */
  buddy?: HeroBuddyData
  /** Trainingstage des aktiven Plans (stehen in der Auswahl oben) */
  inPlan?: ReadonlySet<string>
  /** Name des aktiven Trainingsplans */
  programName?: string | null
}) {
  const [pickOpen, setPickOpen] = useState(false)

  return (
    <section className="space-y-3" style={enter(index)}>
      <HeroWithBuddy buddy={buddy}>
        <div className="hero relative overflow-hidden bg-cocoa p-5 text-bg shadow-[0_18px_40px_-20px_rgb(0_0_0/0.5)] dark:bg-sand-light dark:text-cocoa dark:shadow-none">
          {buddy && <BuddyLine line={buddy.line} tone="dark" onClick={buddy.onLine} />}
          <div className="flex items-start gap-3">
            <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-bg/10 dark:bg-white/10">
              <Moon size={22} />
            </span>
            <div className="min-w-0">
              <p className="truncate text-[13px] font-medium text-bg/60 dark:text-cocoa-light">
                Laut Rhythmus{programName && ` · ${programName}`}
              </p>
              <h2 className="text-[32px] font-bold leading-none tracking-[-0.035em]">Heute Ruhetag</h2>
            </div>
          </div>
          <p className="mt-3 text-sm text-bg/60 dark:text-cocoa-light">
            Erholung gehört zum Plan — in der Pause werden deine Muskeln stärker.
          </p>

          <ul className="mt-4 space-y-2">
            {IDEAS.map(({ icon: Icon, title, sub }) => (
              <li
                key={title}
                className="flex items-center gap-3 rounded-2xl bg-bg/[0.08] px-3 py-2.5 dark:bg-white/[0.07]"
              >
                <Icon size={18} className="shrink-0 opacity-60" />
                <span className="min-w-0">
                  <span className="block text-sm font-semibold">{title}</span>
                  <span className="block truncate text-xs text-bg/60 dark:text-cocoa-light">{sub}</span>
                </span>
              </li>
            ))}
          </ul>

          {nextUp && (
            <p className="mt-4 text-sm text-bg/60 dark:text-cocoa-light">
              Als Nächstes: <span className="font-semibold text-bg dark:text-cocoa">{nextUp.name}</span> · {nextUp.when}
            </p>
          )}

          <button
            className="press mt-4 flex h-[52px] w-full items-center justify-center gap-2 rounded-full bg-bg/[0.12] text-[15px] font-semibold dark:bg-white/10"
            onClick={() => (plans.length > 0 ? setPickOpen(true) : onStartFree())}
            disabled={busy}
          >
            <Play size={15} className="fill-current" />
            Trotzdem trainieren
          </button>
        </div>
      </HeroWithBuddy>

      <button className="btn-ghost w-full gap-2 bg-cream text-[15px]" onClick={onStartFree} disabled={busy}>
        <Dumbbell size={16} />
        Freies Training
      </button>
      {error && <p className="text-sm text-red-500 dark:text-red-400">⚠️ {error.message}</p>}

      {pickOpen && (
        <PlanPickerSheet
          plans={plans}
          highlightId={highlightId}
          highlightLabel="Als Nächstes"
          exerciseCount={exerciseCount}
          lastDone={lastDone}
          today={today}
          busy={busy}
          onPick={(p) => {
            // Nur wählen – die Hauptkarte zeigt dann den Tag, gestartet wird mit „Training starten“
            setDayChoice(today, p.id)
            setPickOpen(false)
          }}
          onClose={() => setPickOpen(false)}
          inPlan={inPlan}
          programName={programName}
        />
      )}
    </section>
  )
}
