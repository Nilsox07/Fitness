import { Flame } from 'lucide-react'
import { TabHeader } from '../ui/TabHeader'
import { enter } from './motion'
import { count } from '../../lib/plural'

/** Kopf des Training-Tabs: gleich aufgebaut wie Ernährung (Datum · Titel · Wochen-Serie). */
export function HomeHeader({ dateLabel, streak }: { name?: string | null; dateLabel: string; streak: number }) {
  return (
    <TabHeader
      style={enter(0)}
      overline={dateLabel}
      title="Training"
      action={
        streak > 0 ? (
          <div
            className="glass flex h-11 items-center gap-1.5 rounded-[15px] px-3 text-sm font-bold"
            title={`${count(streak, 'Woche', 'Wochen')} in Folge trainiert`}
          >
            <Flame size={15} className="fill-brand/20 text-brand" strokeWidth={2.5} />
            <span className="tabular">{streak}</span>
          </div>
        ) : undefined
      }
    />
  )
}
