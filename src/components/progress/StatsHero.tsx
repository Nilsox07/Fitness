import { useCountUp } from '../food/useCountUp'
import { enter } from '../home/motion'
import { HERO_CLS, HERO_SUB, HeroChip, HeroPill, HeroStats } from '../health/ui'
import { AreaSpark } from './Sparklines'

const nf = (n: number, digits = 0) =>
  n.toLocaleString('de-DE', { maximumFractionDigits: digits, minimumFractionDigits: digits })

function Count({ value }: { value: number }) {
  return <>{nf(Math.round(useCountUp(value, 600)))}</>
}

/**
 * Dunkle Hero-Karte der Statistik: Volumen des Zeitraums (hochzählend) mit
 * Trend, weicher Verlaufskurve (kumuliert, Vorzeitraum gestrichelt) und drei
 * Kennzahlen-Pillen.
 */
export function StatsHero({
  label,
  volumeKg,
  trend,
  compare,
  spark,
  ghost,
  length,
  axis,
  sessions,
  sets,
  prs,
  index,
}: {
  label: string
  volumeKg: number
  trend: number | null
  /** „Vormonat" o. Ä. */
  compare: string
  spark: number[]
  ghost: number[]
  length: number
  axis: [string, string]
  sessions: number
  sets: number
  prs: number
  index: number
}) {
  const anim = useCountUp(volumeKg, 800)
  const tons = volumeKg >= 1000
  const value = tons ? nf(anim / 1000, 1) : nf(Math.round(anim))

  return (
    <section className={HERO_CLS} style={enter(index)}>
      <div className="flex items-center justify-between gap-2">
        <p className={`truncate text-[12px] font-semibold uppercase tracking-[0.06em] ${HERO_SUB}`}>
          Volumen · {label}
        </p>
        {trend !== null && (
          <HeroChip accent={trend > 0}>
            {trend > 0 ? '+' : trend < 0 ? '−' : '±'}
            {nf(Math.abs(trend))} %
          </HeroChip>
        )}
      </div>
      <p className="mt-2 flex items-baseline gap-1.5">
        <span className="tabular text-[46px] font-bold leading-none tracking-[-0.045em]">{value}</span>
        <span className={`text-[15px] font-medium ${HERO_SUB}`}>{tons ? 't' : 'kg'}</span>
      </p>

      <AreaSpark values={spark} ghost={ghost} length={length} height={64} className="mt-4" />
      <div className="mt-2 flex justify-between text-[10px] text-bg/45 dark:text-cocoa-muted">
        <span>{axis[0]}</span>
        <span className="flex items-center gap-1">
          <span className="inline-block w-3 border-t border-dashed border-current" />
          {compare}
        </span>
        <span>{axis[1]}</span>
      </div>

      <HeroStats>
        <HeroPill value={<Count value={sessions} />} label={sessions === 1 ? 'Training' : 'Trainings'} />
        <HeroPill value={<Count value={sets} />} label="Sätze" />
        <HeroPill value={<Count value={prs} />} label={prs === 1 ? 'Rekord' : 'Rekorde'} />
      </HeroStats>
    </section>
  )
}
