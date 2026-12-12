// Andere Aktivitäten dieser Woche (Radfahren, Volleyball …) + „Eintragen“. Antippen eines Eintrags → ändern/löschen.

import { useState, type CSSProperties } from 'react'
import { ChevronRight, Plus } from 'lucide-react'
import { useManualActivities } from '../../hooks/useManualActivities'
import { dayLabel, localDate, shiftDate } from '../../lib/day'
import { weekdayIndex } from '../../lib/schedule'
import { INTENSITY_LABEL, activityTitle, type ManualActivity } from '../../lib/sports'
import { sportIcon } from './sportIcons'
import { ActivitySheet } from './ActivitySheet'
import { Label } from '../ui/f2'

export function ActivitiesCard({ style, days }: { style?: CSSProperties; days?: number }) {
  const today = localDate()
  const { data: list = [] } = useManualActivities()
  const [open, setOpen] = useState(false)
  const [editing, setEditing] = useState<ManualActivity | null>(null)
  const from = days ? shiftDate(today, -(days - 1)) : shiftDate(today, -weekdayIndex(today))
  const shown = list.filter((a) => a.date >= from && a.date <= today)
  const kcal = shown.reduce((s, a) => s + a.kcal, 0)

  return (
    <section className="card space-y-2.5" style={style}>
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <Label>Aktivitäten</Label>
          <p className="mt-1 truncate text-xs text-cocoa-light">
            {shown.length
              ? `${days ? `Letzte ${days} Tage` : 'Diese Woche'} · ≈ ${kcal.toLocaleString('de-DE')} kcal`
              : 'Radfahren, Volleyball, Schwimmen …'}
          </p>
        </div>
        <button
          onClick={() => setOpen(true)}
          className="flex h-10 shrink-0 items-center gap-1 rounded-[10px] bg-cocoa px-4 text-sm font-semibold text-bg transition active:scale-95"
        >
          <Plus size={15} /> Eintragen
        </button>
      </div>
      {shown.length > 0 && (
        <ul className="divide-y divide-sand-dark/40">
          {shown.map((a) => {
            const Icon = sportIcon(a.sport)
            return (
              <li key={a.id} className="flex min-h-[3.25rem] items-center gap-3 py-2">
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-[14px] bg-sand text-cocoa-light">
                  <Icon size={17} />
                </span>
                <button className="min-w-0 flex-1 text-left" onClick={() => setEditing(a)}>
                  <span className="block truncate text-sm font-semibold">{activityTitle(a)}</span>
                  <span className="block text-xs text-cocoa-muted">
                    {dayLabel(a.date, today)} · {INTENSITY_LABEL[a.intensity]} · ≈ {a.kcal} kcal
                  </span>
                </button>
                <ChevronRight size={16} className="shrink-0 text-cocoa-muted" />
              </li>
            )
          })}
        </ul>
      )}
      {open && <ActivitySheet onClose={() => setOpen(false)} />}
      {editing && <ActivitySheet edit={editing} onClose={() => setEditing(null)} />}
    </section>
  )
}
