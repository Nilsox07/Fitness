import { useMemo, type CSSProperties } from 'react'
import { Play, X } from 'lucide-react'
import { useAllSets } from '../../hooks/useWorkouts'
import { sessionDates } from '../../lib/analytics'
import { dueRecap, isYear, recapList, recapLabel } from '../../lib/recap'
import { markRecapSeen, useRecapSeen } from '../../lib/recapSeen'
import { openRecap } from './RecapHost'

/** „Heute“: Karte in der Akzentfarbe, sobald ein Monat oder Jahr fertig ist – bis angesehen oder weggetippt. */
export function RecapTeaser({ style }: { style?: CSSProperties }) {
  const { data: sets } = useAllSets()
  const seen = useRecapSeen()
  const dates = useMemo(() => sessionDates(sets ?? []), [sets])
  const key = dueRecap(dates, seen)
  if (!key) return null
  return (
    <section className="relative overflow-hidden rounded-[24px] bg-brand text-on-brand" style={style}>
      <button
        type="button"
        onClick={() => openRecap(key)}
        className="press flex w-full items-center gap-4 p-4 text-left"
      >
        <span className="grid h-14 w-14 shrink-0 place-items-center rounded-full bg-on-brand text-brand">
          <Play size={22} className="ml-0.5 fill-current" />
        </span>
        <span className="min-w-0 pr-9">
          <span className="block text-[12px] font-semibold uppercase tracking-[0.06em] opacity-70">Rückblick</span>
          <span className="block truncate text-[22px] font-bold tracking-[-0.03em]">
            {isYear(key) ? `Dein Jahr ${key}` : `Dein ${recapLabel(key).split(' ')[0]}`}
          </span>
        </span>
      </button>
      <button
        type="button"
        onClick={() => markRecapSeen(key)}
        aria-label="Rückblick ausblenden"
        className="absolute right-1.5 top-1.5 grid h-11 w-11 place-items-center rounded-full opacity-70"
      >
        <X size={18} />
      </button>
    </section>
  )
}

/** Erfolge: alle Rückblicke als kleine Plakate zum Wischen (Jahr in der Akzentfarbe). */
export function RecapShelf() {
  const { data: sets } = useAllSets()
  const list = useMemo(() => recapList(sessionDates(sets ?? [])), [sets])
  if (!list.length) return null
  return (
    <section>
      <h2 className="mb-2.5 px-1 text-[20px] font-bold tracking-[-0.02em]">Rückblicke</h2>
      <div className="-mx-4 flex snap-x scroll-px-4 gap-3 overflow-x-auto px-4 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {list.map((r) => {
          const year = isYear(r.key)
          const [name, y] = year ? [r.key, 'Mein Jahr'] : recapLabel(r.key).split(' ')
          return (
            <button
              key={r.key}
              type="button"
              onClick={() => openRecap(r.key)}
              aria-label={`Rückblick ${recapLabel(r.key)} ansehen`}
              className={`press flex h-[184px] w-[128px] shrink-0 snap-start flex-col rounded-[24px] p-4 text-left ${
                year ? 'bg-brand text-on-brand' : 'bg-cream text-cocoa'
              }`}
            >
              <span className="text-[12px] font-medium opacity-60">{y}</span>
              <span
                className={`block truncate font-bold tracking-[-0.03em] ${year ? 'text-[32px] leading-9' : 'text-[19px]'}`}
              >
                {name}
              </span>
              <span className="tabular mt-auto text-[44px] font-bold leading-none tracking-[-0.05em]">
                {r.sessions}
              </span>
              <span className="mt-1 text-[12px] opacity-60">{r.sessions === 1 ? 'Training' : 'Trainings'}</span>
            </button>
          )
        })}
      </div>
    </section>
  )
}
