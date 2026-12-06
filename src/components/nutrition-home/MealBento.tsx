import { useState, type ReactNode } from 'react'
import { Check, Plus } from 'lucide-react'
import { MEAL_LABEL, MEALS, type FoodEntry, type Meal } from '../../types'
import { MEAL_ICON } from './MealCard'
import { GlassBar } from '../fx/Liquid'
import { fmtInt } from '../../lib/nutritionHome'

/**
 * Mahlzeiten als Bento-Raster (Design D): die aktuelle Mahlzeit groß und ausgeklappt,
 * die anderen als halbe Kacheln. Antippen klappt eine Kachel auf.
 */
export function MealBento({
  entries,
  current,
  recommended,
  renderFull,
  onAdd,
}: {
  entries: FoodEntry[]
  current: Meal
  recommended: (m: Meal) => number
  /** volle Mahlzeit-Karte (Liste, Schnellauswahl, Aktionen) */
  renderFull: (m: Meal) => ReactNode
  onAdd: (m: Meal) => void
}) {
  const [open, setOpen] = useState<Meal>(current)
  const of = (m: Meal) => entries.filter((e) => (e.meal ?? 'snack') === m)
  const others = MEALS.filter((m) => m !== open)
  return (
    <section className="space-y-2.5" aria-label="Mahlzeiten">
      <div key={open} style={{ animation: 'review-rise .35s both' }}>
        {renderFull(open)}
      </div>
      <div className="grid grid-cols-3 gap-2.5">
        {others.map((m, i) => {
          const list = of(m)
          const kcal = list.reduce((s, e) => s + e.kcal, 0)
          const rec = recommended(m)
          const Icon = MEAL_ICON[m]
          const empty = list.length === 0
          return (
            <div
              key={m}
              className={`relative flex min-h-[118px] flex-col rounded-[22px] p-3 ${
                empty ? 'border-[1.5px] border-dashed border-cocoa/15' : 'glass'
              }`}
              style={{ animation: `review-rise .4s ${0.05 + i * 0.05}s both` }}
            >
              <button
                type="button"
                className="absolute inset-0 rounded-[22px]"
                aria-label={`${MEAL_LABEL[m]} öffnen`}
                onClick={() => setOpen(m)}
              />
              <span className="pointer-events-none flex items-center justify-between">
                <Icon size={16} className="text-cocoa-light" />
                {!empty && (
                  <span className="grid h-5 w-5 place-items-center rounded-[7px] bg-cocoa/10">
                    <Check size={11} strokeWidth={3} />
                  </span>
                )}
              </span>
              <span className={`pointer-events-none mt-2 text-[14px] font-bold ${empty ? 'text-cocoa-muted' : ''}`}>
                {MEAL_LABEL[m]}
              </span>
              {empty ? (
                <button
                  type="button"
                  onClick={() => onAdd(m)}
                  className="relative mt-auto flex items-center gap-1 self-start rounded-[10px] bg-brand/10 px-2 py-1 text-[12px] font-bold text-brand"
                  aria-label={`${MEAL_LABEL[m]} eintragen`}
                >
                  <Plus size={13} strokeWidth={3} />
                  {rec > 0 ? `~${fmtInt(rec)}` : 'Eintragen'}
                </button>
              ) : (
                <span className="pointer-events-none mt-auto">
                  <span className="tabular block text-[20px] font-extrabold leading-none">
                    {fmtInt(kcal)}
                    <span className="text-[10px] font-medium text-cocoa-light"> kcal</span>
                  </span>
                  {rec > 0 && (
                    <span className="mt-1.5 block">
                      <GlassBar pct={kcal / rec} height={4} />
                    </span>
                  )}
                </span>
              )}
            </div>
          )
        })}
      </div>
    </section>
  )
}
