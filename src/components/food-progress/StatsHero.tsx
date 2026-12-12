import type { CSSProperties } from 'react'
import { Check } from 'lucide-react'
import { useCountUp } from '../food/useCountUp'
import { kcalStatus } from '../../lib/foodProgress'
import { fmtInt } from '../../lib/nutritionHome'
import { Gauge, VFill } from '../ui/f2'
import { TipLabel } from './ui'

export interface HeroMacros {
  protein: number
  carbs: number
  fat: number
  fiber: number
}

/**
 * Dunkle Hauptkarte der Auswertung – aufgebaut wie die Karte unter „Tag“: Ø kcal je Tag als Tacho gegen
 * das Ø-Ziel, darunter ein Satz zur Bilanz und die Ø-Makros samt Ballaststoffen als Füllstände.
 */
export function StatsHero({
  n,
  avgKcal,
  avgTarget,
  macros,
  targets,
  emptyText,
  style,
}: {
  /** abgeschlossene Tage mit Einträgen im Zeitraum */
  n: number
  avgKcal: number | null
  avgTarget: number
  /** Ø je Tag (null = noch kein abgeschlossener Tag) */
  macros: HeroMacros | null
  targets: HeroMacros
  /** Hinweis, solange es noch keinen Schnitt gibt */
  emptyText: string
  style?: CSSProperties
}) {
  const kcalAnim = useCountUp(avgKcal ?? 0, 800)
  const hasTarget = avgTarget > 0
  const status = avgKcal !== null && hasTarget ? kcalStatus(avgKcal, avgTarget) : null
  const diff = avgKcal !== null ? avgKcal - avgTarget : 0

  const center = (
    <>
      <p className="tabular text-[46px] font-bold leading-none tracking-[-0.045em]">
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
      <TipLabel
        className="text-bg/60 dark:text-cocoa-light"
        info={
          n > 0
            ? `Schnitt über ${n} abgeschlossene ${n === 1 ? 'Tag' : 'Tage'} mit Einträgen – heute zählt erst morgen mit. „Im Ziel“ heißt ±10 % um dein Tagesziel.`
            : 'Der Schnitt zählt nur abgeschlossene Tage mit Einträgen – heute zählt erst morgen mit.'
        }
      >
        Ø pro Tag
      </TipLabel>

      <div className="pt-3">
        {hasTarget && avgKcal !== null ? (
          <Gauge
            pct={kcalAnim / avgTarget}
            width={240}
            stroke={16}
            trackClass="stroke-bg/[0.14] dark:stroke-white/10"
            barClass="stroke-brand"
            overClass="stroke-gold"
          >
            {center}
          </Gauge>
        ) : (
          <div className="py-2 text-center">{center}</div>
        )}
        <p
          className={`tabular mt-3 flex items-center justify-center gap-1.5 text-center text-[14px] font-semibold ${
            status === 'over' ? 'text-gold' : ''
          }`}
        >
          {status === 'ok' ? (
            <>
              <Check size={15} strokeWidth={3} className="text-brand" />
              Im Ziel
            </>
          ) : status === 'over' ? (
            `${fmtInt(diff)} kcal über Ziel`
          ) : status === 'under' ? (
            `${fmtInt(-diff)} kcal unter Ziel`
          ) : (
            <span className="font-normal text-bg/60 dark:text-cocoa-light">{emptyText}</span>
          )}
        </p>
      </div>

      {macros && (
        <div className="mt-5 grid grid-cols-2 gap-x-4 gap-y-3.5 border-t border-bg/10 pt-4 dark:border-sand-dark/40">
          <Macro label="Eiweiß" value={macros.protein} target={targets.protein} bar="bg-brand" successWhenDone />
          <Macro label="Kohlenhydrate" value={macros.carbs} target={targets.carbs} bar="bg-bg dark:bg-cocoa" />
          <Macro label="Fett" value={macros.fat} target={targets.fat} bar="bg-bg dark:bg-cocoa" />
          <Macro
            label="Ballaststoffe"
            value={macros.fiber}
            target={targets.fiber}
            bar="bg-bg dark:bg-cocoa"
            successWhenDone
          />
        </div>
      )}
    </section>
  )
}

/** Ø-Makro als senkrechter Füllstand gegen das Ziel (auf der dunklen Karte). */
function Macro({
  label,
  value,
  target,
  bar,
  successWhenDone = false,
}: {
  label: string
  value: number
  target: number
  bar: string
  successWhenDone?: boolean
}) {
  // Haken nur bei Mindestzielen (Eiweiß, Ballaststoffe) – bei Kohlenhydraten/Fett wäre „mehr“ kein Erfolg
  const done = successWhenDone && target > 0 && value >= target
  return (
    <div className="flex min-w-0 items-center gap-3">
      <VFill
        pct={target > 0 ? value / target : 0}
        className="bg-bg/[0.14] dark:bg-white/10"
        barClass={done ? 'bg-brand' : bar}
      />
      <div className="min-w-0">
        <div className="tabular flex items-center gap-1 truncate text-[16px] font-bold leading-tight">
          {fmtInt(value)}
          <span className="text-[11px] font-medium text-bg/50 dark:text-cocoa-light">
            {target > 0 ? `/ ${fmtInt(target)} g` : 'g'}
          </span>
          {done && <Check size={13} strokeWidth={3} className="shrink-0 text-brand" aria-label="Ziel erreicht" />}
        </div>
        <div className="truncate text-xs text-bg/60 dark:text-cocoa-light">Ø {label}</div>
      </div>
    </div>
  )
}
