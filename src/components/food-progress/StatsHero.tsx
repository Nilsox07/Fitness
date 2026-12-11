import type { CSSProperties, ReactNode } from 'react'
import { Check } from 'lucide-react'
import { useCountUp } from '../food/useCountUp'
import { fmtInt } from '../../lib/nutritionHome'
import { Gauge } from '../ui/f2'
import { InfoTip } from '../ui/InfoTip'

/** Dunkle Hauptkarte: Ø kcal/Tag als Tacho gegen das Ø-Ziel, darunter Treffer, Eiweiß und Abstand zum Ziel. */
export function StatsHero({
  n,
  avgKcal,
  avgTarget,
  inTarget,
  avgProtein,
  proteinTarget,
  style,
}: {
  /** abgeschlossene Tage mit Einträgen im Zeitraum */
  n: number
  avgKcal: number | null
  avgTarget: number
  /** davon im Ziel (±10 %) */
  inTarget: number
  avgProtein: number | null
  proteinTarget: number
  style?: CSSProperties
}) {
  const kcalAnim = useCountUp(avgKcal ?? 0, 800)
  const hasTarget = avgTarget > 0
  const proteinOk = avgProtein !== null && proteinTarget > 0 && avgProtein >= proteinTarget
  const diff = avgKcal !== null && hasTarget ? avgKcal - avgTarget : null

  const center = (
    <>
      <p className="tabular text-[44px] font-bold leading-none tracking-[-0.045em]">
        {avgKcal === null ? '–' : fmtInt(kcalAnim)}
      </p>
      <p className="mt-1.5 text-[13px] text-bg/60 dark:text-cocoa-light">
        {hasTarget ? `Ø kcal · Ziel ${fmtInt(avgTarget)}` : 'Ø kcal pro Tag'}
      </p>
    </>
  )

  return (
    <section
      className="hero relative overflow-hidden bg-cocoa p-5 text-bg shadow-[0_18px_40px_-20px_rgb(0_0_0/0.5)] dark:bg-sand-light dark:text-cocoa dark:shadow-none"
      style={style}
    >
      <InfoTip
        className="text-bg/60 dark:text-cocoa-light"
        info={
          n > 0
            ? `Durchschnitt über ${n} abgeschlossene ${n === 1 ? 'Tag' : 'Tage'} mit Einträgen – heute zählt erst morgen mit. „Im Ziel“ heißt ±10 % um dein Tagesziel.`
            : 'Der Durchschnitt zählt nur abgeschlossene Tage mit Einträgen – heute zählt erst morgen mit.'
        }
      >
        <span className="text-[12px] font-semibold uppercase tracking-[0.06em]">Ø pro Tag</span>
      </InfoTip>

      <div className="pt-3">
        {hasTarget && avgKcal !== null ? (
          <Gauge
            pct={kcalAnim / avgTarget}
            width={232}
            stroke={15}
            trackClass="stroke-bg/[0.14] dark:stroke-white/10"
            barClass="stroke-brand"
            overClass="stroke-gold"
          >
            {center}
          </Gauge>
        ) : (
          <div className="py-2 text-center">{center}</div>
        )}
      </div>

      <div className="mt-5 grid grid-cols-3 gap-3 border-t border-bg/10 pt-4 dark:border-sand-dark/40">
        <Stat value={hasTarget && n > 0 ? `${inTarget}/${n}` : '–'} label={hasTarget ? 'Tage im Ziel' : 'Kein Ziel'} />
        <Stat
          value={
            avgProtein === null ? (
              '–'
            ) : (
              <span className="inline-flex items-center gap-1">
                {fmtInt(avgProtein)} g{proteinOk && <Check size={14} strokeWidth={3} className="text-brand" />}
              </span>
            )
          }
          label="Ø Eiweiß"
        />
        <Stat
          value={diff === null ? '–' : `${diff > 0 ? '+' : diff < 0 ? '−' : '±'}${fmtInt(Math.abs(diff))}`}
          label="kcal zum Ziel"
          warn={diff !== null && diff > avgTarget * 0.1}
        />
      </div>
      {n === 0 && (
        <p className="mt-3 text-center text-xs text-bg/60 dark:text-cocoa-light">
          Noch kein abgeschlossener Tag in diesem Zeitraum.
        </p>
      )}
    </section>
  )
}

function Stat({ value, label, warn = false }: { value: ReactNode; label: string; warn?: boolean }) {
  return (
    <div className="min-w-0">
      <p
        className={`tabular truncate text-[20px] font-bold leading-tight tracking-[-0.03em] ${warn ? 'text-gold' : ''}`}
      >
        {value}
      </p>
      <p className="truncate text-xs text-bg/60 dark:text-cocoa-light">{label}</p>
    </div>
  )
}
