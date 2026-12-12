import { macroSplit } from '../../lib/foodProgress'
import { VFill } from '../ui/f2'

const fmt = (n: number) => n.toLocaleString('de-DE', { maximumFractionDigits: 1 })

/** Eiweiß · Kohlenhydrate · Fett nebeneinander, je ein Füllstand = Anteil an den Kalorien. */
export function MacroTrio({
  protein,
  carbs,
  fat,
  showPct = false,
  dark = false,
}: {
  protein: number
  carbs: number
  fat: number
  /** Anteil an den Kalorien unter dem Namen zeigen */
  showPct?: boolean
  /** Auf dunkler Kachel (`ink`) */
  dark?: boolean
}) {
  const s = macroSplit(protein, carbs, fat)
  const other = dark ? 'bg-bg dark:bg-cocoa' : 'bg-cocoa'
  const rows = [
    { label: 'Eiweiß', g: protein, pct: s.protein, bar: 'bg-brand' },
    { label: 'Kohlenh.', g: carbs, pct: s.carbs, bar: other },
    { label: 'Fett', g: fat, pct: s.fat, bar: other },
  ]
  const sub = dark ? 'text-bg/60 dark:text-cocoa-light' : 'text-cocoa-light'
  return (
    <div className="grid grid-cols-3 gap-2">
      {rows.map((r) => (
        <div key={r.label} className="flex min-w-0 items-center gap-2.5">
          <VFill
            pct={r.pct / 100}
            className={`h-10 w-2.5 ${dark ? 'bg-bg/[0.14] dark:bg-white/10' : 'bg-sand'}`}
            barClass={r.bar}
          />
          <div className="min-w-0 text-left">
            <p className="tabular truncate text-[17px] font-bold leading-tight tracking-[-0.02em]">
              {fmt(r.g)}
              <span className={`ml-0.5 text-[11px] font-medium tracking-normal ${sub}`}>g</span>
            </p>
            <p className={`truncate text-xs ${sub}`}>
              {r.label}
              {showPct && <span className={`tabular ${dark ? '' : 'text-cocoa-muted'}`}> · {r.pct} %</span>}
            </p>
          </div>
        </div>
      ))}
    </div>
  )
}
