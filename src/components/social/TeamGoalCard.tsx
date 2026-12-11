import type { CSSProperties, ReactNode } from 'react'
import { Check } from 'lucide-react'
import { useBuddySkin } from '../buddy/useBuddy'
import { Avatar } from './Avatar'
import { Gauge, BigNum, Label } from '../ui/f2'
import { buddyLook, type Person } from './format'

/** Schlanke Karte für ein gemeinsames Wochenziel (Trainings oder Eiweiß-Tage) mit Halbkreis-Tacho. */
export function TeamGoalCard({
  title,
  icon,
  done,
  target,
  unit,
  people,
  meId,
  style,
}: {
  title: string
  icon: ReactNode
  done: number
  target: number
  /** Einheit im Untertitel, z. B. „Trainings" */
  unit: string
  people: Person[]
  meId: string
  style?: CSSProperties
}) {
  const mySkin = useBuddySkin()
  const reached = target > 0 && done >= target
  return (
    <div className="card flex flex-col justify-between gap-4" style={style}>
      <div className="flex items-center gap-3">
        <span
          className={`grid h-10 w-10 shrink-0 place-items-center rounded-[14px] ${
            reached ? 'bg-success text-on-brand' : 'bg-sand text-cocoa'
          }`}
        >
          {reached ? <Check size={18} strokeWidth={3} className="anim-check" /> : icon}
        </span>
        <div className="min-w-0 flex-1">
          <Label>Teamziel</Label>
          <h3 className="truncate text-[20px] font-bold leading-tight tracking-[-0.02em]">{title}</h3>
        </div>
      </div>

      <Gauge pct={target > 0 ? done / target : 0} width={180} stroke={14}>
        <BigNum value={done} unit={`/${target}`} size="lg" />
        <p className="mt-1 text-xs font-medium text-cocoa-light">{unit}</p>
      </Gauge>

      <div className="flex items-center gap-3">
        <span className="flex shrink-0 -space-x-2" aria-hidden>
          {people.slice(0, 5).map((u) => (
            <Avatar
              key={u.user_id}
              buddy={buddyLook(u, u.user_id === meId, mySkin)}
              name={u.display_name}
              size={30}
              className="bg-sand ring-2 ring-cream"
            />
          ))}
        </span>
        <span className="tabular min-w-0 flex-1 truncate text-sm text-cocoa-light">
          {reached ? 'Geschafft – stark, Team!' : `Noch ${target - done} ${unit}`}
        </span>
      </div>
    </div>
  )
}
