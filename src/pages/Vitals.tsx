import { useHeroBuddy } from '../components/home/useHeroBuddy'
import { enter } from '../components/home/motion'
import { ProgressHeader } from '../components/progress/ProgressHeader'
import { MetricCard, RangeBar, SeriesChart, StatusChip, TrendChart } from '../components/health/Charts'
import { Capsules, HERO_SUB, Hero, HeroPill, HeroStats, Stat, Tile } from '../components/health/ui'
import { BigNum, Gauge, Segments } from '../components/ui/f2'
import { Ink, INK_SUB } from '../components/health/Ink'
import { InfoTip } from '../components/ui/InfoTip'
import { useHealthDaily } from '../hooks/useHealth'
import { useNutritionSettings } from '../hooks/useNutrition'
import { bpCategory, personalNormal, vo2Category, type FactorStatus, type ScaleRange } from '../lib/health'
import { localDate } from '../lib/day'
import type { HealthDaily } from '../types'

type NumKey = {
  [K in keyof HealthDaily]-?: NonNullable<HealthDaily[K]> extends number ? K : never
}[keyof HealthDaily]

const de = (v: number, d = 1) => v.toLocaleString('de-DE', { maximumFractionDigits: d })

/** Fortschritt → Herz & Körper: Puls, HRV, Sauerstoff, Atmung, VO₂max, Aktivität und Körperwerte. */
export default function Vitals() {
  const heroBuddy = useHeroBuddy('vitals')
  const { data: daily = [], isLoading } = useHealthDaily(60)
  const { data: settings } = useNutritionSettings()
  const asc = [...daily].sort((a, b) => (a.date < b.date ? -1 : 1))
  const td = daily.find((d) => d.date === localDate())

  const series = (k: NumKey, days = 30): [string, number][] =>
    asc
      .slice(-days)
      .filter((d) => d[k] != null)
      .map((d) => [d.date, d[k] as number])
  const latest = (k: NumKey) => {
    const s = series(k, 60)
    return s.length ? s[s.length - 1][1] : null
  }

  const rhr = series('resting_hr')
  const hrv = series('hrv_ms')
  const rhrN = personalNormal(rhr.map((x) => x[1]))
  const hrvN = personalNormal(hrv.map((x) => x[1]))
  const rhrNow = latest('resting_hr')
  const hrvNow = latest('hrv_ms')
  const vo2 = latest('vo2max')
  const bpS = latest('bp_sys')
  const bpD = latest('bp_dia')
  const week = asc.slice(-7)
  const sum = (k: NumKey) => week.reduce((s, d) => s + ((d[k] as number | null) ?? 0), 0)
  const hourly = (td?.hr_hourly ?? [])
    .map((v, h) => [h, v] as [number, number | null])
    .filter((x): x is [number, number] => x[1] != null)

  const rhrStatus: FactorStatus | null =
    rhrN && rhrNow != null ? (rhrNow > rhrN.hi + 2 ? 'schwach' : rhrNow <= rhrN.mean ? 'gut' : 'normal') : null
  const hrvStatus: FactorStatus | null =
    hrvN && hrvNow != null ? (hrvNow < hrvN.lo ? 'schwach' : hrvNow >= hrvN.mean ? 'gut' : 'normal') : null

  const v = (k: NumKey) => latest(k)
  // Skala mit üblichem Normalbereich (Richtwerte für Erwachsene in Ruhe) – nur zur Einordnung
  const body: { label: string; value: string; chip?: FactorStatus; range?: ScaleRange }[] = []
  if (v('weight_kg') != null) body.push({ label: 'Gewicht', value: `${de(v('weight_kg')!)} kg` })
  if (v('body_fat_pct') != null) body.push({ label: 'Körperfett', value: `${de(v('body_fat_pct')!)} %` })
  if (bpS != null && bpD != null) {
    const c = bpCategory(bpS, bpD)
    body.push({
      label: `Blutdruck · ${c.label}`,
      value: `${bpS}/${bpD}`,
      chip: c.status,
      range: { value: bpS, min: 90, max: 180, lo: 90, hi: 130 },
    })
  }
  if (v('glucose_mmol') != null)
    body.push({
      label: 'Blutzucker mmol/l',
      value: de(v('glucose_mmol')!),
      range: { value: v('glucose_mmol')!, min: 3, max: 10, lo: 3.9, hi: 7.8 },
    })
  if (v('body_temp_c') != null)
    body.push({
      label: 'Temperatur',
      value: `${de(v('body_temp_c')!)} °C`,
      range: { value: v('body_temp_c')!, min: 35.5, max: 38.5, lo: 36.1, hi: 37.4 },
    })
  if (v('spo2') != null)
    body.push({
      label: 'Sauerstoff',
      value: `${de(v('spo2')!)} %`,
      range: { value: v('spo2')!, min: 85, max: 100, lo: 95, hi: 100 },
    })
  if (v('resp_rate') != null)
    body.push({
      label: 'Atemzüge/min',
      value: de(v('resp_rate')!),
      range: { value: v('resp_rate')!, min: 6, max: 26, lo: 12, hi: 20 },
    })

  const activity = (
    [
      ['Strecke', Math.round(sum('distance_m') / 100) / 10, ' km'],
      ['Etagen', sum('floors'), ''],
      ['Aktive kcal', sum('active_kcal'), ''],
    ] as const
  ).filter(([, x]) => x > 0)

  const stepsToday = td?.steps ?? null
  const stepsAvg = week.some((d) => d.steps) ? Math.round(sum('steps') / week.length) : null
  const STEP_GOAL = 10000
  const vo2Series = series('vo2max', 60)
  const vo2Delta =
    vo2Series.length > 1 ? Math.round((vo2Series[vo2Series.length - 1][1] - vo2Series[0][1]) * 10) / 10 : null
  // Puls ist die Hauptkennzahl; ohne Puls rücken die Schritte in die Hauptkarte
  const pulseHero = hourly.length > 1 || rhrNow != null
  let i = 2

  if (isLoading) return <div className="h-64 animate-pulse rounded-[30px] bg-sand" />

  return (
    <div className="space-y-4">
      <ProgressHeader title="Herz & Körper" subtitle="Von deiner Uhr" />
      {/* Hauptkarte immer da: Puls – sonst Schritte – sonst kurzer Hinweis (nicht jede Uhr misst alles) */}
      {pulseHero ? (
        <Hero
          buddy={heroBuddy}
          overline="Puls · heute"
          value={td?.hr_avg ?? rhrNow ?? '–'}
          unit={td?.hr_avg ? 'bpm Ø' : 'bpm Ruhe'}
        >
          {hourly.length > 1 && (
            <div className="mt-4">
              <SeriesChart data={hourly} height={96} dark unit="bpm" label="Puls heute" xLabel={(h) => `${h} Uhr`} />
            </div>
          )}
          <HeroStats>
            {rhrNow != null && <HeroPill value={rhrNow} label="Ruhepuls" />}
            {hrvNow != null && <HeroPill value={Math.round(hrvNow)} label="HRV (ms)" />}
            {td?.hr_max != null && <HeroPill value={td.hr_max} label="Maximum" />}
          </HeroStats>
        </Hero>
      ) : stepsToday != null ? (
        <Hero
          buddy={heroBuddy}
          overline="Schritte · heute"
          value={stepsToday.toLocaleString('de-DE')}
          unit={`von ${STEP_GOAL.toLocaleString('de-DE')}`}
        >
          <Segments value={(stepsToday / STEP_GOAL) * 10} total={10} className="mt-5" />
        </Hero>
      ) : (
        <Hero buddy={heroBuddy} overline="Herz & Körper">
          <p className="mt-2 text-[17px] font-semibold leading-snug">
            {daily.length === 0 ? 'Noch keine Werte von deiner Uhr.' : 'Puls und Schritte misst deine Uhr nicht.'}
          </p>
          <p className={`mt-1 text-sm ${HERO_SUB}`}>
            {daily.length === 0
              ? 'Trag sie ein paar Stunden – dann siehst du hier Puls, HRV & Co.'
              : 'Unten siehst du, was sie liefert.'}
          </p>
        </Hero>
      )}

      {rhr.length > 0 && (
        <MetricCard
          title="Ruhepuls · 30 Tage"
          index={i++}
          value={rhrNow}
          unit="bpm"
          sub={rhrN ? `Schnitt ${Math.round(rhrN.mean)}` : undefined}
          right={rhrStatus && <StatusChip status={rhrStatus} />}
        >
          <TrendChart points={rhr} normal={rhrN} unit="bpm" />
          <InfoTip
            className="text-[11px] text-cocoa-muted"
            info="Sinkt er über Wochen, wird dein Herz fitter. Plötzlich höher: Erholung, Stress oder Infekt."
          >
            Was sagt mir das?
          </InfoTip>
        </MetricCard>
      )}

      {hrv.length > 0 && (
        <MetricCard
          title="Erholung (HRV) · 30 Tage"
          index={i++}
          value={Math.round(hrvNow ?? 0)}
          unit="ms"
          sub={hrvN ? `Schnitt ${Math.round(hrvN.mean)} ms` : undefined}
          right={hrvStatus && <StatusChip status={hrvStatus} />}
        >
          <TrendChart points={hrv} normal={hrvN} unit="ms" />
          <InfoTip
            className="text-[11px] text-cocoa-muted"
            info="Höher als dein Schnitt = gut erholt. Wichtig ist dein eigener Verlauf – Werte anderer Menschen sind nicht vergleichbar."
          >
            Was sagt mir das?
          </InfoTip>
        </MetricCard>
      )}

      {(vo2 != null || (stepsToday != null && pulseHero)) && (
        <div className="grid grid-cols-2 gap-3 [&>*:only-child]:col-span-2" style={enter(i++)}>
          {vo2 != null && (
            // VO₂max als dunkle Kachel: die eine Fitness-Kennzahl, die sich nur langsam ändert
            <Ink label="VO₂max">
              <Gauge
                pct={(vo2 - 25) / 35}
                width={132}
                stroke={11}
                trackClass="stroke-bg/[0.14] dark:stroke-white/10"
                barClass="stroke-brand"
              >
                <BigNum value={de(vo2)} size="md" />
              </Gauge>
              <p className="truncate text-center text-xs font-semibold">
                {vo2Category(vo2, settings?.age, settings?.sex)}
                {vo2Delta != null && vo2Delta !== 0 && (
                  <span className={`font-normal ${INK_SUB}`}>
                    {' '}
                    · {vo2Delta > 0 ? '+' : '−'}
                    {de(Math.abs(vo2Delta))}
                  </span>
                )}
              </p>
            </Ink>
          )}
          {stepsToday != null && pulseHero && (
            <Tile label="Schritte heute">
              <BigNum value={stepsToday.toLocaleString('de-DE')} size="md" className="mt-1" />
              <p className="text-xs text-cocoa-light">von {STEP_GOAL.toLocaleString('de-DE')}</p>
              <Segments value={(stepsToday / STEP_GOAL) * 10} total={10} className="mt-auto" />
            </Tile>
          )}
        </div>
      )}

      {week.length > 0 && (week.some((d) => d.steps) || activity.length > 0) && (
        <MetricCard
          title="Aktivität · 7 Tage"
          index={i++}
          value={stepsAvg != null ? stepsAvg.toLocaleString('de-DE') : undefined}
          sub={stepsAvg != null ? 'Schritte Ø pro Tag' : undefined}
        >
          {week.some((d) => d.steps) && (
            <Capsules
              height={72}
              values={week.map((d) => d.steps)}
              target={STEP_GOAL}
              labels={week.map((d) =>
                new Date(d.date + 'T00:00:00').toLocaleDateString('de-DE', { weekday: 'short' }).slice(0, 2),
              )}
              ariaLabel="Schritte pro Tag, letzte 7 Tage"
            />
          )}
          {activity.length > 0 && (
            <div className="grid grid-cols-3 gap-3 border-t border-sand-dark/40 pt-3">
              {activity.map(([l, x, u]) => (
                <Stat key={l} value={`${x.toLocaleString('de-DE')}${u}`} label={l} />
              ))}
            </div>
          )}
        </MetricCard>
      )}

      {body.length > 0 && (
        <MetricCard title="Körperwerte" index={i++}>
          <div className="grid grid-cols-2 gap-x-4 gap-y-4">
            {body.map((b) => (
              <div key={b.label} className="min-w-0">
                <div className="truncate text-[12px] text-cocoa-muted">{b.label}</div>
                <div className="mt-0.5 flex items-center gap-1.5">
                  <span className="tabular truncate text-[17px] font-bold">{b.value}</span>
                  {b.chip && <StatusChip status={b.chip} />}
                </div>
                {b.range && <RangeBar className="mt-1.5" range={b.range} status={b.chip} />}
              </div>
            ))}
          </div>
          {body.some((b) => b.range) && (
            <p className="flex items-center gap-1.5 text-[11px] text-cocoa-muted">
              <span className="inline-block h-1.5 w-3 rounded-full bg-sand-dark" aria-hidden />
              üblicher Bereich in Ruhe
            </p>
          )}
          {series('weight_kg', 60).length > 1 && (
            <>
              <p className="pt-1 text-xs font-semibold text-cocoa-muted">Gewicht · 60 Tage</p>
              <TrendChart points={series('weight_kg', 60)} unit="kg" decimals={1} />
            </>
          )}
        </MetricCard>
      )}

      <p className="px-1 text-[11px] text-cocoa-muted">Keine medizinische Diagnose.</p>
    </div>
  )
}
