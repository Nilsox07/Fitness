import { useState, type CSSProperties } from 'react'
import { GlassTank } from '../fx/Liquid'
import { ChevronDown, Target } from 'lucide-react'
import { useCountUp } from '../food/useCountUp'
import { TRAINING_BONUS } from '../../lib/dayTarget'
import { fmtInt } from '../../lib/nutritionHome'
import { DEFAULT_FIBER_TARGET, NUTRIENT_REFERENCE, type Nutrients } from '../../lib/nutrition'
import { MyBuddy } from '../buddy/MyBuddy'
import { BuddyLine, HeroWithBuddy, type HeroBuddyData } from '../home/HeroBuddy'
import { fmtMicro, lowest, type MicroDay } from '../../lib/micros'

type Targets = { kcal: number; protein: number; carbs: number; fat: number; fiber?: number }

type Extra = 'sugar' | 'sat_fat' | 'salt'
const EXTRAS: Extra[] = ['sugar', 'sat_fat', 'salt']
const EXTRA: Record<Extra, { label: string; digits: number }> = {
  sugar: { label: 'Zucker', digits: 0 },
  sat_fat: { label: 'ges. Fett', digits: 0 },
  salt: { label: 'Salz', digits: 1 },
}

/**
 * Großer Kalorienring + Makro- und Ballaststoff-Balken. Aufklappbar darunter: Vitamine & Mineralstoffe
 * (geschätzt, gegen DGE-Richtwerte) und Zucker/ges. Fett/Salz – alle Nährwerte an einer Stelle.
 */
export function HeroCard({
  totals,
  targets,
  trained,
  bonus = TRAINING_BONUS,
  onSetup,
  pins = { sugar: false, salt: false },
  buddy,
  micros,
  hasEntries = false,
  targetHint,
  style,
}: {
  totals: Nutrients
  /** kcal = 0 → noch kein Ziel gesetzt */
  targets: Targets
  trained: boolean
  /** Trainingsbonus aus den Einstellungen (Standard 250) */
  bonus?: number
  onSetup: () => void
  /** Zucker/Salz immer zeigen statt hinter „Mehr“ */
  pins?: { sugar: boolean; salt: boolean }
  /** Buddy lugt über die Karte, sein Spruch steht oben in der Karte (wie im Training) */
  buddy?: HeroBuddyData
  /** Vitamine & Mineralstoffe des Tages (null = keine Daten) */
  micros?: MicroDay | null
  /** Gibt es heute Einträge? (für den Hinweis, woher Vitamine kommen) */
  hasEntries?: boolean
  /** kleiner Hinweis unter „Ziel“ (z. B. „nach Aktivität“) – ersetzt den Trainings-Bonus-Hinweis */
  targetHint?: string
  style?: CSSProperties
}) {
  const [moreOpen, setMoreOpen] = useState(false)
  const eatenAnim = useCountUp(totals.kcal, 700)
  const hasTarget = targets.kcal > 0
  const left = targets.kcal - totals.kcal
  const leftAnim = useCountUp(Math.abs(left), 700)
  const over = left < 0
  const pinned = EXTRAS.filter((k) => (k === 'sugar' && pins.sugar) || (k === 'salt' && pins.salt))
  const hidden = EXTRAS.filter((k) => !pinned.includes(k))
  const low = micros ? lowest(micros) : []

  if (!hasTarget) {
    return (
      <section className="card flex flex-col items-center gap-3 py-6 text-center" style={style}>
        <MyBuddy size={76} mood="hungry" className="-my-1" />
        <div>
          <h2 className="font-semibold">Wie viel brauchst du am Tag?</h2>
          <p className="mt-1 text-sm text-cocoa-light">
            Leg dein Ziel fest — dann siehst du hier, wie viel heute noch übrig ist.
          </p>
        </div>
        {totals.kcal > 0 && <p className="tabular text-xs text-cocoa-muted">Gegessen: {fmtInt(totals.kcal)} kcal</p>}
        <button className="btn-primary gap-1.5" onClick={onSetup}>
          <Target size={16} />
          Ziel festlegen
        </button>
      </section>
    )
  }

  return (
    <div style={style}>
      <HeroWithBuddy buddy={buddy}>
        <section className="relative space-y-4 overflow-hidden rounded-3xl bg-cocoa p-4 pt-5 text-bg shadow-lg shadow-black/10 dark:bg-sand-light dark:text-cocoa dark:shadow-none">
          {buddy && (
            <div className="relative -mb-2">
              <BuddyLine line={buddy.line} tone="dark" onClick={buddy.onLine} />
            </div>
          )}
          {/* dezenter Brand-Schimmer wie beim Training */}
          <div className="pointer-events-none absolute -right-14 -top-14 h-44 w-44 rounded-full bg-brand/30 blur-3xl" />
          <div className="pointer-events-none absolute -bottom-20 -left-10 h-40 w-40 rounded-full bg-brand/10 blur-3xl" />
          <div className="relative">
            <div className="flex items-end justify-between gap-3">
              <div className="min-w-0">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-bg/60 dark:text-cocoa-light">
                  {over ? 'Drüber' : 'Noch übrig'}
                </p>
                <p className="mt-1 flex items-baseline gap-1.5">
                  <span
                    className={`tabular text-[3.25rem] font-bold leading-none tracking-tight ${over ? 'text-gold' : ''}`}
                  >
                    {fmtInt(leftAnim)}
                  </span>
                  <span className="text-lg font-semibold text-bg/60 dark:text-cocoa-light">kcal</span>
                </p>
              </div>
              <div className="shrink-0 pb-1 text-right">
                <p className="text-xs text-bg/60 dark:text-cocoa-light">gegessen</p>
                <p className="tabular text-base font-bold">
                  {fmtInt(eatenAnim)}
                  <span className="text-sm font-medium text-bg/60 dark:text-cocoa-light">
                    {' '}
                    / {fmtInt(targets.kcal)}
                  </span>
                </p>
                {(targetHint ?? (trained && bonus > 0)) && (
                  <p className="text-[10px] text-bg/50 dark:text-cocoa-muted">
                    {targetHint ?? `inkl. Training +${bonus} (geschätzt)`}
                  </p>
                )}
              </div>
            </div>
            {/* Tank füllt sich mit dem, was du gegessen hast */}
            <div className="mt-3">
              <GlassTank pct={targets.kcal ? eatenAnim / targets.kcal : 0} height={42} over={over} />
            </div>
          </div>

          <div className="relative grid grid-cols-2 gap-x-4 gap-y-3">
            <Macro label="Eiweiß" value={totals.protein} target={targets.protein} bar="bg-brand" successWhenDone />
            <Macro label="Kohlenhydrate" value={totals.carbs} target={targets.carbs} bar="bg-brand/60" />
            <Macro label="Fett" value={totals.fat} target={targets.fat} bar="bg-bg/70 dark:bg-cocoa-light" />
            <Macro
              label="Ballaststoffe"
              value={totals.fiber}
              target={targets.fiber ?? DEFAULT_FIBER_TARGET}
              bar="bg-brand/40"
              successWhenDone
            />
          </div>

          {pinned.length > 0 && (
            <div className="relative grid grid-cols-2 gap-x-4 gap-y-3">
              {pinned.map((k) => (
                <Macro
                  key={k}
                  label={EXTRA[k].label}
                  value={totals[k]}
                  target={NUTRIENT_REFERENCE[k]}
                  digits={EXTRA[k].digits}
                  bar="bg-bg/40 dark:bg-cocoa-muted"
                  limit
                />
              ))}
            </div>
          )}

          <div className="relative border-t border-bg/10 pt-2 dark:border-sand-dark/40">
            <button
              className="flex w-full items-center gap-2 py-1 text-left text-sm text-bg/60 dark:text-cocoa-light"
              onClick={() => setMoreOpen((o) => !o)}
              aria-expanded={moreOpen}
            >
              <span className="shrink-0 font-medium text-bg/80 dark:text-cocoa">Vitamine & mehr</span>
              {micros && !moreOpen && (
                <span className="flex min-w-0 flex-1 items-center gap-1.5 truncate text-xs">
                  <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${low.length ? 'bg-gold' : 'bg-good'}`} />
                  {low.length ? `Noch wenig: ${low.map((r) => r.label).join(', ')}` : 'Gut dabei'}
                </span>
              )}
              <ChevronDown
                size={16}
                className={`ml-auto shrink-0 transition-transform duration-200 ${moreOpen ? 'rotate-180' : ''}`}
              />
            </button>
            {moreOpen && (
              <div className="anim-fade mt-2 space-y-3">
                {micros ? (
                  <div className="grid grid-cols-2 gap-x-4 gap-y-3">
                    {micros.rows.map((r) => (
                      <MicroBar key={r.key} label={r.label} amount={r.amount} target={r.target} unit={r.unit} />
                    ))}
                  </div>
                ) : (
                  hasEntries && (
                    <p className="text-xs text-bg/60 dark:text-cocoa-light">
                      Vitamine & Mineralstoffe kommen mit Foto, Beschreiben oder Barcode.
                    </p>
                  )
                )}
                <div
                  className={`tabular grid gap-2 rounded-xl bg-bg/10 p-2 text-center text-[11px] text-bg/60 dark:bg-white/5 dark:text-cocoa-light ${
                    hidden.length === 3 ? 'grid-cols-3' : hidden.length === 2 ? 'grid-cols-2' : 'grid-cols-1'
                  }`}
                >
                  {hidden.map((k) => (
                    <Micro key={k} label={EXTRA[k].label} value={totals[k]} />
                  ))}
                </div>
                {micros && (
                  <p className="text-[10px] text-bg/50 dark:text-cocoa-muted">
                    Vitamine geschätzt · Richtwerte der DGE
                    {micros.coverage < 0.6 ? ' · teilweise erfasst' : ''}
                  </p>
                )}
              </div>
            )}
          </div>
        </section>
      </HeroWithBuddy>
    </div>
  )
}

function Macro({
  label,
  value,
  target,
  bar,
  successWhenDone = false,
  digits = 0,
  limit = false,
}: {
  label: string
  value: number
  target: number
  bar: string
  successWhenDone?: boolean
  /** Nachkommastellen (Salz: 1) */
  digits?: number
  /** Obergrenze statt Ziel: drüber = gold */
  limit?: boolean
}) {
  const pct = target > 0 ? Math.min(100, (value / target) * 100) : 0
  const done = successWhenDone && target > 0 && value >= target
  const overLimit = limit && target > 0 && value > target
  const f = (n: number) =>
    digits ? (Math.round(n * 10 ** digits) / 10 ** digits).toLocaleString('de-DE') : Math.round(n)
  return (
    <div className="min-w-0">
      <div className="truncate text-xs font-medium">{label}</div>
      <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-bg/15 dark:bg-sand-dark/45">
        <div
          className={`h-full rounded-full transition-[width] duration-500 ease-out ${done ? 'bg-success' : overLimit ? 'bg-gold' : bar}`}
          style={{ width: `${pct}%` }}
        />
      </div>
      <div className="tabular mt-1 text-[11px] text-bg/60 dark:text-cocoa-light">
        <span className="font-semibold text-bg dark:text-cocoa">{f(value)}</span>
        {target > 0 ? ` / ${f(target)} g` : ' g'}
      </div>
    </div>
  )
}

/** Vitamin/Mineralstoff als Balken gegen den Richtwert (auf der dunklen Karte) */
function MicroBar({ label, amount, target, unit }: { label: string; amount: number; target: number; unit: string }) {
  const share = target > 0 ? amount / target : 0
  return (
    <div className="min-w-0">
      <div className="truncate text-xs font-medium">{label}</div>
      <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-bg/15 dark:bg-sand-dark/45">
        <div
          className={`h-full rounded-full transition-[width] duration-500 ease-out ${share >= 1 ? 'bg-success' : 'bg-brand/70'}`}
          style={{ width: `${Math.max(2, Math.min(1, share) * 100)}%` }}
        />
      </div>
      <div className="tabular mt-1 text-[11px] text-bg/60 dark:text-cocoa-light">
        <span className="font-semibold text-bg dark:text-cocoa">{fmtMicro(amount, unit)}</span> /{' '}
        {fmtMicro(target, unit)}
      </div>
    </div>
  )
}

function Micro({ label, value }: { label: string; value: number }) {
  return (
    <div>
      <div className="font-semibold text-bg dark:text-cocoa">{String(value).replace('.', ',')} g</div>
      {label}
    </div>
  )
}
