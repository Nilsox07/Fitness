import { useMemo } from 'react'
import { useAllFoodEntries, useNutritionSettings } from '../../hooks/useNutrition'
import { useKcalTarget } from '../../hooks/useKcalTarget'
import { useBodyWeights } from '../../hooks/useBodyWeight'
import { localDate, shiftDate } from '../../lib/day'
import { fmtInt } from '../../lib/nutritionHome'
import { CheckSquares, FlowLine, TubeChart } from '../fx/Liquid'
import { enter } from '../home/motion'

const DAY = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa']

/** Ernährung › Woche (Design D): Ø kcal mit Glasröhren, Eiweiß-Tage, Nährstoffe, Gewicht. */
export function FoodWeek() {
  const today = localDate()
  const { data: all } = useAllFoodEntries()
  const { data: settings } = useNutritionSettings()
  const { targetOn } = useKcalTarget()
  const { data: weights } = useBodyWeights()

  const days = useMemo(() => Array.from({ length: 7 }, (_, i) => shiftDate(today, i - 6)), [today])
  const per = useMemo(() => {
    const m = new Map<string, { kcal: number; p: number; c: number; f: number }>()
    for (const e of all ?? []) {
      if (!days.includes(e.date)) continue
      const x = m.get(e.date) ?? { kcal: 0, p: 0, c: 0, f: 0 }
      x.kcal += e.kcal
      x.p += e.protein
      x.c += e.carbs
      x.f += e.fat
      m.set(e.date, x)
    }
    return m
  }, [all, days])

  const logged = days.filter((d) => d !== today && (per.get(d)?.kcal ?? 0) > 0)
  const avg = logged.length ? logged.reduce((s, d) => s + per.get(d)!.kcal, 0) / logged.length : 0
  const goal = targetOn(today) || settings?.kcal_target || 0
  const pTarget = settings?.protein_target ?? 0
  const pDays = days.map((d) => (per.get(d)?.p ?? 0) >= pTarget * 0.95 && pTarget > 0)
  const tot = logged.reduce(
    (a, d) => {
      const x = per.get(d)!
      return { p: a.p + x.p * 4, c: a.c + x.c * 4, f: a.f + x.f * 9 }
    },
    { p: 0, c: 0, f: 0 },
  )
  const sum = tot.p + tot.c + tot.f || 1
  const pct = (v: number) => Math.round((v / sum) * 100)
  const w = [...(weights ?? [])].sort((a, b) => a.date.localeCompare(b.date)).slice(-10)

  return (
    <div className="space-y-3">
      <section className="relative overflow-hidden rounded-3xl bg-cocoa p-5 text-bg dark:text-cocoa" style={enter(1)}>
        <div className="flex items-end justify-between gap-3">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.14em]">Ø pro Tag</p>
            <p className="mt-1.5 flex items-baseline gap-1.5">
              <span className="tabular text-[44px] font-extrabold leading-none tracking-[-0.04em]">{fmtInt(avg)}</span>
              <span className="text-base font-semibold text-bg/60 dark:text-cocoa-light">kcal</span>
            </p>
          </div>
          {goal > 0 && (
            <p className="text-right text-xs text-bg/60 dark:text-cocoa-light">
              Ziel
              <br />
              <b className="tabular text-[15px] text-bg dark:text-cocoa">{fmtInt(goal)}</b>
            </p>
          )}
        </div>
        <div className="mt-4">
          <TubeChart
            values={days.map((d) => per.get(d)?.kcal ?? 0)}
            labels={days.map((d) => DAY[new Date(d + 'T12:00:00').getDay()])}
            highlight={6}
            goal={goal || undefined}
            height={124}
          />
        </div>
        <p className="mt-2 text-[11px] text-bg/50 dark:text-cocoa-muted">Ø ohne heute · {logged.length} Tage erfasst</p>
      </section>

      {pTarget > 0 && (
        <section className="glass rounded-[24px] px-4 pb-3 pt-4" style={enter(2)}>
          <div className="mb-3 flex items-baseline justify-between">
            <p className="text-[15px] font-bold">Eiweiß-Ziel geschafft</p>
            <p className="tabular text-xl font-extrabold">
              {pDays.filter(Boolean).length}
              <span className="text-sm text-cocoa-light">/7</span>
            </p>
          </div>
          <CheckSquares
            size={32}
            items={days.map((d, i) => ({
              label: DAY[new Date(d + 'T12:00:00').getDay()],
              state: pDays[i] ? 'done' : d === today ? 'today' : 'open',
            }))}
          />
        </section>
      )}

      {logged.length > 0 && (
        <section className="glass rounded-[24px] p-4" style={enter(3)}>
          <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-cocoa-muted">Nährstoffe im Schnitt</p>
          <div className="relative flex h-6 gap-[3px] overflow-hidden rounded-[10px] shadow-[inset_0_1px_0_rgb(255_255_255/0.3)]">
            {[
              [tot.p, 'rgb(var(--c-ruby))'],
              [tot.c, 'rgb(var(--c-text) / 0.55)'],
              [tot.f, 'rgb(var(--c-text) / 0.25)'],
            ].map(([v, c], i) => (
              <span
                key={i}
                className="h-full origin-left"
                style={{
                  flex: v as number,
                  background: c as string,
                  animation: `grow-x .8s ${0.2 + i * 0.15}s ease-out both`,
                }}
              />
            ))}
            <span className="pointer-events-none absolute inset-x-2 top-1 h-1.5 rounded-full bg-gradient-to-r from-white/50 to-white/5" />
          </div>
          <div className="mt-3 flex justify-between text-xs text-cocoa-light">
            <span>
              <b className="text-base text-cocoa">{pct(tot.p)} %</b> Eiweiß
            </span>
            <span>
              <b className="text-base text-cocoa">{pct(tot.c)} %</b> Kohlenh.
            </span>
            <span>
              <b className="text-base text-cocoa">{pct(tot.f)} %</b> Fett
            </span>
          </div>
        </section>
      )}

      {w.length > 1 && (
        <section className="glass flex items-center gap-4 rounded-[24px] p-4" style={enter(4)}>
          <div className="shrink-0">
            <p className="text-xs text-cocoa-light">Gewicht</p>
            <p className="tabular text-[26px] font-extrabold leading-tight">
              {w[w.length - 1].weight_kg.toLocaleString('de-DE')}
              <span className="text-sm font-medium text-cocoa-light"> kg</span>
            </p>
          </div>
          <div className="min-w-0 flex-1">
            <FlowLine points={w.map((x) => x.weight_kg)} height={50} />
          </div>
        </section>
      )}
    </div>
  )
}
