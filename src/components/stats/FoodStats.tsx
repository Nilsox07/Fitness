import { useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import { Flame } from 'lucide-react'
import { useAllFoodEntries, useNutritionSettings } from '../../hooks/useNutrition'
import { useAllWater } from '../../hooks/useWater'
import { useUserPrefs } from '../../hooks/usePrefsSync'
import { useKcalTarget } from '../../hooks/useKcalTarget'
import { kcalTargetFor } from '../../lib/dayTarget'
import { localDate, shiftDate } from '../../lib/day'
import { fluidOf } from '../../lib/fluid'
import { kcalStatus } from '../../lib/foodProgress'
import {
  averageNutrients,
  dayNutrients,
  foodTakeaway,
  habit,
  habitAxis,
  kcalBalance,
  lowMicros,
  mealHint,
  mealSplit,
  microAverage,
  streak,
  topFoods,
  weekendGap,
  weekendLine,
  weekRangeLabel,
} from '../../lib/foodWeek'
import { fiberTarget, NUTRIENT_REFERENCE } from '../../lib/nutrition'
import { fmtInt, fmtLiters } from '../../lib/nutritionHome'
import { useProgressPeriod } from '../../lib/progressPeriod'
import { periodRange, PERIOD_LABELS, type Period } from '../../lib/periods'
import { stagger } from '../nutrition-home/motion'
import { StatsHero } from '../food-progress/StatsHero'
import { KcalChartCard } from '../food-progress/KcalChartCard'
import { HabitsCard, type HabitRow } from '../food-progress/HabitsCard'
import { MealSplitCard } from '../food-progress/MealSplitCard'
import { TopFoodsCard } from '../food-progress/TopFoodsCard'
import { MicrosCard, type Extra } from '../food-progress/MicrosCard'
import { WeightTrendCard } from '../food-progress/WeightTrendCard'
import { ProgressHeader, Segmented } from '../progress/ProgressHeader'
import { daysBetween } from '../social/format'
import { isoWeekNumber, MONTHS_LONG } from '../progress/progressUtils'

const ddmm = (date: string) => `${date.slice(8, 10)}.${date.slice(5, 7)}`
const DEFAULT_WATER_ML = 2500
const PERIOD_WORD: Record<Period, string> = { week: 'dieser Woche', month: 'diesem Monat', year: 'diesem Jahr' }

/** Zeitraum-Umschalter: kleine Rechtecke statt Kapseln, aktiver Teil schwarz. */
function PeriodSwitch({ value, onChange }: { value: Period; onChange: (p: Period) => void }) {
  return (
    <div className="flex shrink-0 gap-0.5 rounded-[14px] bg-cream p-1" role="tablist" aria-label="Zeitraum">
      {(Object.keys(PERIOD_LABELS) as Period[]).map((p) => (
        <button
          key={p}
          role="tab"
          aria-selected={p === value}
          onClick={() => onChange(p)}
          className={`h-8 rounded-[10px] px-3 text-[13px] font-semibold transition-colors duration-200 ${
            p === value ? 'bg-cocoa text-bg' : 'text-cocoa-light'
          }`}
        >
          {PERIOD_LABELS[p]}
        </button>
      ))}
    </div>
  )
}

/**
 * Ernährungs-Auswertung (Woche / Monat / Jahr) – alles auf einer Seite, ohne Aufklappen:
 * Bilanz & Makros → Kalorien pro Tag → Gewohnheiten → Mahlzeiten → häufigste Lebensmittel → Vitamine → Gewicht.
 * `embedded`: im Ernährungs-Tab (Woche) – ohne eigenen Seitenkopf, nur Zeitraum-Umschalter.
 */
export function FoodStats({ embedded = false }: { embedded?: boolean } = {}) {
  const navigate = useNavigate()
  const { targetOn } = useKcalTarget()
  const { data: entries, isLoading } = useAllFoodEntries()
  const { data: settings } = useNutritionSettings()
  const { data: water } = useAllWater()
  const { prefs } = useUserPrefs()
  const today = localDate()
  const [period, setPeriod] = useProgressPeriod()
  const range = useMemo(() => periodRange(period, today), [period, today])
  const proteinTarget = settings?.protein_target ?? 0
  const hasKcalTarget = kcalTargetFor(settings, false) > 0

  const s = useMemo(() => {
    const list = entries ?? []
    const days = dayNutrients(list)
    const dates = [...days.keys()].sort()
    const first = dates[0] ?? null
    // Ø nur über abgeschlossene Tage mit Einträgen im Zeitraum (ohne heute, ohne Lücken)
    const complete = dates.filter((d) => d >= range.start && d < today)
    const n = complete.length
    const kcalOf = (d: string) => days.get(d)?.kcal ?? 0
    const avg = averageNutrients(days, complete)
    // Ø-Ziel über dieselben Tage (ohne Tage → Ziel von heute)
    const avgTarget = n ? Math.round(complete.reduce((sum, d) => sum + targetOn(d), 0) / n) : targetOn(today)
    const inTarget = complete.filter((d) => kcalStatus(kcalOf(d), targetOn(d), true) === 'ok').length
    const balance = kcalBalance(complete.map((d) => ({ kcal: kcalOf(d), target: targetOn(d) })))
    const weekend = weekendLine(weekendGap(complete.map((d) => ({ date: d, kcal: kcalOf(d) }))))

    // Säulen: Woche/Monat ein Balken je Tag des Zeitraums, Jahr Ø je Woche (sonst 365 Balken)
    const bar = (date: string, kcal: number, isToday: boolean) => {
      const target = targetOn(date)
      return { date, label: ddmm(date), kcal, target: target > 0 ? target : null, today: isToday }
    }
    const chart =
      period === 'year'
        ? (() => {
            const out = []
            for (let w = range.start; w <= today; w = shiftDate(w, 7)) {
              const span = Array.from({ length: 7 }, (_, i) => shiftDate(w, i)).filter((d) => d <= today && days.has(d))
              const kcal = span.length ? Math.round(span.reduce((sum, d) => sum + kcalOf(d), 0) / span.length) : 0
              out.push(bar(w, kcal, shiftDate(w, 7) > today))
            }
            return out
          })()
        : Array.from({ length: daysBetween(range.start, range.periodEnd) + 1 }, (_, i) => {
            const d = shiftDate(range.start, i)
            return bar(d, Math.round(kcalOf(d)), d === today)
          })

    // Gewohnheiten: erfasst, Eiweiß, Trinken (Wasser + Getränke aus dem Tagebuch)
    const ml = new Map<string, number>()
    for (const w of water ?? []) ml.set(w.date, (ml.get(w.date) ?? 0) + (Number(w.ml) || 0))
    for (const e of list) {
      const f = fluidOf(e)
      if (f > 0) ml.set(e.date, (ml.get(e.date) ?? 0) + f)
    }
    const waterGoal = settings?.water_target_ml || DEFAULT_WATER_ML
    const base = { period, start: range.start, end: range.periodEnd, today, since: first }
    const proteinHit = (d: string) => (days.get(d)?.protein ?? 0) >= proteinTarget
    const waterHit = (d: string) => (ml.get(d) ?? 0) >= waterGoal
    const logged = habit({ ...base, hit: (d) => days.has(d) })
    const protein = proteinTarget > 0 ? habit({ ...base, hit: proteinHit }) : null
    const drink = [...ml.values()].some((v) => v > 0) ? habit({ ...base, hit: waterHit }) : null
    // Ø Trinken über die abgeschlossenen Tage seit dem ersten Eintrag (sonst heute)
    const from = first && first > range.start ? first : range.start
    const drinkDays = Array.from({ length: Math.max(0, daysBetween(from, today)) }, (_, i) => shiftDate(from, i))
    const drinkBasis = drinkDays.length ? drinkDays : [today]
    const avgWater = drinkBasis.reduce((sum, d) => sum + (ml.get(d) ?? 0), 0) / drinkBasis.length

    // Was & wann: Anteile und Schnitte nur über abgeschlossene Tage (ein halber Tag verzerrt sie),
    // die Rangliste zählt auch heute mit
    const inPeriod = list.filter((e) => e.date >= range.start && e.date <= today)
    const meals = mealSplit(list, complete)
    const micros = microAverage(list, complete, settings?.sex ?? null)
    const extras: Extra[] = avg
      ? (
          [
            { key: 'sugar', label: 'Zucker', value: avg.sugar, limit: NUTRIENT_REFERENCE.sugar },
            { key: 'sat_fat', label: 'ges. Fett', value: avg.sat_fat, limit: NUTRIENT_REFERENCE.sat_fat },
            { key: 'salt', label: 'Salz', value: avg.salt, limit: NUTRIENT_REFERENCE.salt, digits: 1 },
          ] as Extra[]
        ).filter((x) => x.value > 0)
      : []

    return {
      n,
      avg,
      avgTarget,
      inTarget,
      balance,
      weekend,
      chart,
      logged,
      protein,
      proteinStreak: proteinTarget > 0 ? streak(proteinHit, today, first) : 0,
      drink,
      avgWater,
      todayKcal: kcalOf(today),
      meals,
      foods: topFoods(inPeriod, 5),
      micros,
      extras,
      hasAny: days.size > 0,
    }
  }, [entries, water, settings, today, proteinTarget, targetOn, range, period])

  const [, sm] = range.start.split('-').map(Number)
  const periodName =
    period === 'week'
      ? `KW ${isoWeekNumber(range.start)}`
      : period === 'month'
        ? MONTHS_LONG[sm - 1]
        : range.start.slice(0, 4)

  if (isLoading) return <p className="text-cocoa-light">Lädt…</p>

  // irgendein Eintrag im Zeitraum (auch nur heute)
  const hasData = s.logged.hits > 0
  const takeaway = foodTakeaway({
    period,
    n: s.n,
    inTarget: s.inTarget,
    avgKcal: s.avg ? Math.round(s.avg.kcal) : null,
    avgTarget: s.avgTarget,
    logged: s.logged,
    protein: s.protein,
    meals: s.meals,
    lowMicros: lowMicros(s.micros).map((r) => r.label),
  })

  const habitRows: HabitRow[] = [
    { key: 'logged', label: 'Erfasst', habit: s.logged },
    ...(s.protein
      ? [
          {
            key: 'protein',
            label: 'Eiweiß-Ziel',
            meta:
              s.proteinStreak > 1 ? (
                <span className="inline-flex items-center gap-0.5">
                  <Flame size={12} className="text-brand" />
                  {s.proteinStreak} in Folge
                </span>
              ) : (
                `ab ${proteinTarget} g`
              ),
            habit: s.protein,
          },
        ]
      : []),
    ...(s.drink ? [{ key: 'water', label: 'Trinkziel', meta: `Ø ${fmtLiters(s.avgWater)} l`, habit: s.drink }] : []),
  ]

  let i = 1
  return (
    <div className="space-y-4">
      {embedded ? (
        <div className="flex items-center justify-between gap-2 pl-1">
          <p className="tabular min-w-0 truncate text-sm text-cocoa-light">
            {period === 'week' ? `${periodName} · ${weekRangeLabel(range.start, range.periodEnd)}` : periodName}
          </p>
          <PeriodSwitch value={period} onChange={setPeriod} />
        </div>
      ) : (
        <ProgressHeader
          title="Ernährung"
          subtitle={`${periodName} · ${s.logged.hits} ${s.logged.hits === 1 ? 'Tag' : 'Tage'} erfasst`}
          action={
            <Segmented
              label="Zeitraum"
              value={period}
              onChange={setPeriod}
              options={(Object.keys(PERIOD_LABELS) as Period[]).map((p) => ({ value: p, label: PERIOD_LABELS[p] }))}
            />
          }
        />
      )}

      {!s.hasAny ? (
        <section className="card space-y-3 py-6 text-center" style={stagger(i++)}>
          <p className="font-semibold">Noch keine Einträge</p>
          <p className="text-sm text-cocoa-light">Trag dein erstes Essen ein – hier siehst du dann deinen Schnitt.</p>
          <button type="button" className="btn-primary mx-auto" onClick={() => navigate('/nutrition')}>
            Essen eintragen
          </button>
        </section>
      ) : (
        <>
          <StatsHero
            n={s.n}
            avgKcal={s.avg ? Math.round(s.avg.kcal) : null}
            avgTarget={s.avgTarget}
            macros={s.avg}
            targets={{
              protein: proteinTarget,
              carbs: settings?.carbs_target ?? 0,
              fat: settings?.fat_target ?? 0,
              fiber: fiberTarget(settings?.kcal_target ?? 0),
            }}
            emptyText={
              hasData
                ? `Heute bisher ${fmtInt(s.todayKcal)} kcal · zählt ab morgen`
                : `In ${PERIOD_WORD[period]} noch nichts erfasst`
            }
            style={stagger(i++)}
          />

          {takeaway && (
            // Fazit der Auswertung als ruhige Zeile (Buddy meldet sich nur noch über seinen Knopf)
            <section className="card flex items-center gap-3 py-3.5" style={stagger(i++)} aria-label="Fazit">
              <p className="min-w-0 flex-1 text-[15px] font-semibold leading-snug">{takeaway.line}</p>
              {takeaway.to && (
                <button
                  type="button"
                  onClick={() => navigate(takeaway.to!)}
                  className="press flex h-10 shrink-0 items-center rounded-[12px] bg-cocoa px-4 text-[14px] font-semibold text-bg"
                >
                  {takeaway.to === '/nutrition' ? 'Nachtragen' : 'Eintragen'}
                </button>
              )}
            </section>
          )}

          {hasData && (
            <>
              <KcalChartCard
                data={s.chart}
                showTarget={hasKcalTarget}
                weeks={period === 'year'}
                title={period === 'year' ? 'Ø Kalorien pro Woche' : 'Kalorien pro Tag'}
                right={period === 'year' ? `${s.chart.length} Wochen` : periodName}
                doneDays={s.n}
                inTarget={s.inTarget}
                balance={hasKcalTarget ? s.balance : null}
                insight={s.weekend}
                style={stagger(i++)}
              />

              <HabitsCard
                rows={habitRows}
                axis={habitAxis(period, s.logged.cells)}
                period={period}
                style={stagger(i++)}
              />

              {s.meals && (
                <MealSplitCard
                  rows={s.meals}
                  plan={prefs.mealSplit}
                  hint={mealHint(s.meals, prefs.mealSplit)}
                  style={stagger(i++)}
                />
              )}

              {s.foods.length > 0 && <TopFoodsCard foods={s.foods} style={stagger(i++)} />}

              {(s.micros || s.extras.length > 0) && (
                <MicrosCard micros={s.micros} extras={s.extras} style={stagger(i++)} />
              )}
            </>
          )}
        </>
      )}

      <WeightTrendCard style={stagger(i++)} />
    </div>
  )
}
