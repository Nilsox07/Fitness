import { useMemo, useState } from 'react'
import { ShareImageSheet } from '../share/ShareImageSheet'
import { useAllSets } from '../../hooks/useWorkouts'
import { useExercises } from '../../hooks/useExercises'
import { useAllFoodEntries, useNutritionSettings } from '../../hooks/useNutrition'
import { useBodyWeights } from '../../hooks/useBodyWeight'
import { usePrefs } from '../../lib/prefs'
import { defaultRecapMonth, monthRecap } from '../../lib/monthRecap'
import { monthCard } from '../../lib/shareCard'

const shift = (month: string, n: number) => {
  const [y, m] = month.split('-').map(Number)
  const d = new Date(y, m - 1 + n, 15)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
}

/** Monats-Rückblick als Bild (Story oder Quadrat) im einheitlichen Teilen-Sheet. */
export function MonthRecapSheet({ onClose }: { onClose: () => void }) {
  const now = new Date()
  const current = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`
  const [month, setMonth] = useState(defaultRecapMonth)
  const { data: sets } = useAllSets()
  const { data: exercises } = useExercises()
  const { data: food } = useAllFoodEntries()
  const { data: settings } = useNutritionSettings()
  const { data: weights } = useBodyWeights()
  const { showNutrition } = usePrefs()

  const recap = useMemo(() => {
    const names = new Map((exercises ?? []).map((e) => [e.id, e.name]))
    return monthRecap(month, {
      sets: sets ?? [],
      exerciseName: (id) => names.get(id),
      food: food ?? [],
      proteinTarget: settings?.protein_target ?? 0,
      weights: (weights ?? []).map((w) => ({ date: w.date, kg: Number(w.weight_kg) })),
    })
  }, [month, sets, exercises, food, settings, weights])
  const card = useMemo(() => monthCard(recap, showNutrition), [recap, showNutrition])

  return (
    <ShareImageSheet
      title="Monats-Rückblick"
      card={card}
      filename={`rueckblick-${month}`}
      kind="month"
      onClose={onClose}
      controls={
        <div className="grid grid-cols-2 gap-1 rounded-[14px] bg-cream p-1" role="radiogroup" aria-label="Monat">
          {[shift(current, -1), current].map((m) => (
            <button
              key={m}
              type="button"
              role="radio"
              onClick={() => setMonth(m)}
              aria-checked={month === m}
              className={`h-10 rounded-[10px] text-sm font-semibold transition-colors ${month === m ? 'bg-cocoa text-bg' : 'text-cocoa-light'}`}
            >
              {new Date(`${m}-15T12:00:00`).toLocaleDateString('de-DE', { month: 'long' })}
            </button>
          ))}
        </div>
      }
    />
  )
}
