import { CalendarCheck, X } from 'lucide-react'
import { useActivePlan } from '../../hooks/useActivePlan'
import { nextDays, removeDated } from '../../lib/activePlan'
import { localDate } from '../../lib/day'
import { fmtInt } from '../../lib/nutritionHome'
import { MEAL_LABEL } from '../../types'
import { Label } from '../ui/f2'

/** Einzeln eingeplante Rezepte (aus „Rezept einplanen“) – kommende Tage, mit Entfernen. */
export function DatedCard() {
  const active = useActivePlan()
  const today = localDate()
  const labels = new Map(nextDays(today, 14).map((d) => [d.date, d.label]))
  const list = (active.plan?.dated ?? [])
    .map((d, index) => ({ ...d, index }))
    .filter((d) => d.date >= today)
    .sort((a, b) => a.date.localeCompare(b.date))
  if (!active.plan || list.length === 0) return null
  return (
    <section className="card space-y-1.5">
      <Label>Eingeplant</Label>
      <ul className="divide-y divide-sand-dark/40">
        {list.map((d) => (
          <li key={`${d.date}-${d.index}`} className="flex items-center gap-3 py-2">
            <CalendarCheck size={16} className="shrink-0 text-cocoa-muted" />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[15px] font-medium">{d.item.name}</span>
              <span className="block truncate text-xs text-cocoa-light">
                {labels.get(d.date) ?? new Date(`${d.date}T12:00:00`).toLocaleDateString('de-DE')} ·{' '}
                {MEAL_LABEL[d.item.meal]} · {fmtInt(d.item.kcal)} kcal
              </span>
            </span>
            <button
              className="grid h-10 w-10 shrink-0 place-items-center rounded-full text-cocoa-muted active:bg-sand"
              aria-label={`${d.item.name} nicht mehr einplanen`}
              onClick={() => active.plan && void active.setPlan(removeDated(active.plan, d.index))}
            >
              <X size={17} />
            </button>
          </li>
        ))}
      </ul>
    </section>
  )
}
