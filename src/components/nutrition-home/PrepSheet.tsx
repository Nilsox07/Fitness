// Meal Prep: eine Mahlzeit auf weitere Tage eintragen (z. B. vorgekochtes Mittagessen Mo–Fr).
// Die Einträge zählen erst an dem jeweiligen Tag.

import { useState } from 'react'
import { Check, LoaderCircle } from 'lucide-react'
import { PremiumSheet, SheetSection } from '../ui/PremiumSheet'
import { useAddFoodEntries } from '../../hooks/useNutrition'
import { localDate, shiftDate } from '../../lib/day'
import { weekdayIndex, WEEKDAY_SHORT } from '../../lib/schedule'
import { repeatEntry } from '../../lib/recentFoods'
import { MEAL_LABEL, type FoodEntry, type Meal } from '../../types'

export const PREP_DAYS = 14

export function PrepSheet({
  entries,
  meal,
  fromDate,
  onClose,
  onDone,
}: {
  entries: FoodEntry[]
  meal: Meal
  fromDate: string
  onClose: () => void
  onDone?: (n: number) => void
}) {
  const today = localDate()
  const add = useAddFoodEntries()
  const days = Array.from({ length: PREP_DAYS }, (_, i) => shiftDate(today, i)).filter((d) => d !== fromDate)
  const [sel, setSel] = useState<Set<string>>(new Set())
  const kcal = entries.reduce((s, e) => s + e.kcal, 0)
  const toggle = (d: string) =>
    setSel((s) => {
      const n = new Set(s)
      if (n.has(d)) n.delete(d)
      else n.add(d)
      return n
    })
  const pick = (list: string[]) => setSel(new Set(list))
  const nextN = (n: number) => days.filter((d) => d > fromDate).slice(0, n)
  const workdays = days.filter((d) => d > fromDate && weekdayIndex(d) < 5).slice(0, 5)

  function submit() {
    if (sel.size === 0 || add.isPending) return
    const list = [...sel].sort().flatMap((d) => entries.map((e) => repeatEntry(e, d, meal)))
    add.mutate(list, {
      onSuccess: () => {
        onDone?.(sel.size)
        onClose()
      },
    })
  }

  return (
    <PremiumSheet
      title="Für weitere Tage eintragen"
      subtitle={`${MEAL_LABEL[meal]} · ${entries.length} ${entries.length === 1 ? 'Eintrag' : 'Einträge'} · ${Math.round(
        kcal,
      ).toLocaleString('de-DE')} kcal`}
      onClose={onClose}
      busy={add.isPending}
      footer={
        <button
          className="btn-primary w-full gap-2 py-3.5 text-base"
          disabled={sel.size === 0 || add.isPending}
          onClick={submit}
        >
          {add.isPending ? <LoaderCircle size={18} className="animate-spin" /> : <Check size={18} />}
          {sel.size ? `Auf ${sel.size} ${sel.size === 1 ? 'Tag' : 'Tage'} eintragen` : 'Tage wählen'}
        </button>
      }
    >
      <SheetSection title="Tage" right="zählt erst an dem Tag">
        <div className="flex flex-wrap gap-1.5">
          {[
            ['Nächste 3 Tage', nextN(3)],
            ['Nächste 5 Tage', nextN(5)],
            ['Werktage', workdays],
          ].map(([l, list]) => (
            <button
              key={l as string}
              onClick={() => pick(list as string[])}
              className="h-9 rounded-[10px] bg-sand px-3 text-xs font-semibold text-cocoa-light active:scale-95"
            >
              {l as string}
            </button>
          ))}
        </div>
        <div className="grid grid-cols-7 gap-1">
          {days.map((d) => {
            const on = sel.has(d)
            return (
              <button
                key={d}
                onClick={() => toggle(d)}
                aria-pressed={on}
                className={`flex flex-col items-center rounded-[14px] py-2 text-xs font-semibold transition-colors ${
                  on ? 'bg-cocoa text-bg' : 'bg-sand text-cocoa-light'
                }`}
              >
                <span className="text-[10px] opacity-80">{WEEKDAY_SHORT[weekdayIndex(d)]}</span>
                <span className="tabular">{Number(d.slice(8))}</span>
              </button>
            )
          })}
        </div>
      </SheetSection>
      {add.error && <p className="px-1 text-sm text-red-500 dark:text-red-400">{(add.error as Error).message}</p>}
    </PremiumSheet>
  )
}
