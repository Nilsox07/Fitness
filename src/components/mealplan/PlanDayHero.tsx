import type { CSSProperties } from 'react'
import { CalendarPlus, LoaderCircle } from 'lucide-react'
import { BigNum } from '../ui/f2'
import { fmtInt } from '../../lib/nutritionHome'

/**
 * Hauptkarte im Wochenplan: der gewählte Tag – kcal gegen das Tagesziel, Makros und
 * „Ganzen Tag heute eintragen“ (die häufigste Aktion, daher oben statt unter allen Mahlzeiten).
 */
export function PlanDayHero({
  label,
  overline,
  totals,
  kcalTarget,
  canLog,
  logging,
  onLogDay,
  style,
}: {
  /** Name des Tages („Samstag“) */
  label: string
  /** z. B. „Heute · Tag 1 von 7“ */
  overline: string
  totals: { kcal: number; protein: number; carbs: number; fat: number }
  kcalTarget: number
  /** Tag hat Mahlzeiten */
  canLog: boolean
  logging: boolean
  onLogDay: () => void
  style?: CSSProperties
}) {
  const share = kcalTarget > 0 ? totals.kcal / kcalTarget : 0
  const over = share > 1.1
  return (
    <section
      className="hero relative overflow-hidden bg-cocoa p-5 text-bg dark:bg-sand-light dark:text-cocoa"
      style={style}
    >
      <p className="text-[12px] font-semibold uppercase tracking-[0.06em] text-bg/60 dark:text-cocoa-light">
        {overline}
      </p>
      <h2 className="mt-1 truncate text-[26px] font-bold leading-tight tracking-[-0.03em]">{label}</h2>

      <div className="mt-3 flex items-end justify-between gap-3">
        <BigNum
          className={over ? 'text-gold' : ''}
          value={fmtInt(totals.kcal)}
          unit={kcalTarget > 0 ? `/ ${fmtInt(kcalTarget)} kcal` : 'kcal'}
          size="lg"
        />
      </div>
      <div className="mt-3 h-2 overflow-hidden rounded-full bg-bg/[0.14] dark:bg-white/10" aria-hidden>
        <div
          className={`anim-grow-x h-full rounded-full ${over ? 'bg-gold' : 'bg-brand'}`}
          style={{ width: `${Math.min(100, share * 100)}%` }}
        />
      </div>

      <div className="mt-4 grid grid-cols-3 gap-3">
        <Macro value={totals.protein} label="Eiweiß" />
        <Macro value={totals.carbs} label="Kohlenhydrate" />
        <Macro value={totals.fat} label="Fett" />
      </div>

      {canLog && (
        <button
          className="press mt-5 flex h-12 w-full items-center justify-center gap-2 rounded-full bg-bg/[0.12] text-[15px] font-semibold disabled:opacity-60 dark:bg-white/10"
          onClick={onLogDay}
          disabled={logging}
        >
          {logging ? <LoaderCircle size={17} className="animate-spin" /> : <CalendarPlus size={17} />}
          Ganzen Tag heute eintragen
        </button>
      )}
    </section>
  )
}

function Macro({ value, label }: { value: number; label: string }) {
  return (
    <div className="min-w-0">
      <BigNum value={fmtInt(value)} unit="g" size="sm" />
      <p className="mt-1 truncate text-xs text-bg/60 dark:text-cocoa-light">{label}</p>
    </div>
  )
}
