import { useRef, type CSSProperties } from 'react'
import { Minus, Plus } from 'lucide-react'
import { BigNum, Label, Segments } from '../ui/f2'
import { useWater, useSetWater } from '../../hooks/useWater'
import { useFoodEntries, useNutritionSettings } from '../../hooks/useNutrition'
import { fluidTotal } from '../../lib/fluid'
import { filledGlasses, fmtLiters } from '../../lib/nutritionHome'

const DEFAULT_GOAL_ML = 2500
const STEP = 250
const GLASSES = 10

/**
 * Kompakte Trink-Karte: 10 Segmente füllen sich bis zum Tagesziel, ± in 250-ml-Schritten.
 * Getränke aus dem Ernährungstagebuch (Shake, Kaffee, Cola …) zählen automatisch mit.
 */
export function WaterRow({ date, style }: { date: string; style?: CSSProperties }) {
  const { data: water } = useWater(date)
  const { data: settings } = useNutritionSettings()
  const setWater = useSetWater()
  const goalMl = settings?.water_target_ml || DEFAULT_GOAL_ML
  const { data: entries } = useFoodEntries(date)
  const ml = water?.ml ?? 0
  const fromDrinks = fluidTotal(entries ?? [])
  const total = ml + fromDrinks
  const filled = filledGlasses(total, goalMl, GLASSES)
  const done = total >= goalMl

  // Zuletzt angeforderter Wert: schnelle Taps bauen darauf auf, auch wenn der
  // (optimistische) Cache-Wert noch nicht neu gerendert wurde.
  const latest = useRef<{ date: string; ml: number } | null>(null)
  const change = (delta: number) => {
    const base = latest.current?.date === date ? latest.current.ml : ml
    const next = Math.max(0, base + delta)
    const req = { date, ml: next }
    latest.current = req
    setWater.mutate(req, {
      onSettled: () => {
        if (latest.current === req) latest.current = null
      },
    })
  }

  return (
    <section className="card space-y-3" style={style}>
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <Label>Trinken</Label>
          <BigNum
            className={`mt-1.5 ${done ? 'text-brand' : ''}`}
            value={fmtLiters(total)}
            unit={`/ ${fmtLiters(goalMl)} l`}
            size="md"
          />
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <button
            className="press grid h-11 w-11 place-items-center rounded-full bg-sand text-cocoa disabled:opacity-40"
            onClick={() => change(-STEP)}
            disabled={ml <= 0}
            aria-label="250 ml weniger"
          >
            <Minus size={17} />
          </button>
          <button
            className="press flex h-11 items-center gap-1 rounded-full bg-cocoa pl-3 pr-4 text-[13px] font-semibold text-bg"
            onClick={() => change(STEP)}
            aria-label="250 ml mehr"
          >
            <Plus size={15} strokeWidth={2.8} /> 250 ml
          </button>
        </div>
      </div>
      <Segments value={filled} total={GLASSES} className="[&>span]:h-2" />
      {fromDrinks > 0 && (
        <p className="tabular truncate text-xs text-cocoa-muted">
          {fmtLiters(ml)} l Wasser + {fmtLiters(fromDrinks)} l aus Getränken
        </p>
      )}
    </section>
  )
}
