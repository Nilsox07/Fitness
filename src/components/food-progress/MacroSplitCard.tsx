import type { CSSProperties } from 'react'
import { macroSplit } from '../../lib/foodProgress'
import { fmtInt } from '../../lib/nutritionHome'
import { Label, VFill } from '../ui/f2'

/** Ø Makros pro Tag als senkrechte Füllstände gegen das Ziel, dazu der Anteil an den Kalorien. */
export function MacroSplitCard({
  protein,
  carbs,
  fat,
  targets,
  style,
}: {
  protein: number
  carbs: number
  fat: number
  targets: { protein: number; carbs: number; fat: number }
  style?: CSSProperties
}) {
  const s = macroSplit(protein, carbs, fat)
  const rows = [
    { key: 'p', label: 'Eiweiß', g: protein, pct: s.protein, target: targets.protein, bar: 'bg-brand' },
    { key: 'c', label: 'Kohlenh.', g: carbs, pct: s.carbs, target: targets.carbs, bar: 'bg-cocoa' },
    { key: 'f', label: 'Fett', g: fat, pct: s.fat, target: targets.fat, bar: 'bg-cocoa' },
  ]
  return (
    <section className="card space-y-3" style={style}>
      <div className="flex items-baseline justify-between gap-2">
        <Label>Makros</Label>
        <span className="text-xs text-cocoa-muted">Ø pro Tag</span>
      </div>
      <div className="grid grid-cols-3 gap-2">
        {rows.map((r, i) => (
          <div key={r.key} className="flex min-w-0 items-stretch gap-2">
            <VFill
              pct={r.target > 0 ? r.g / r.target : r.pct / 100}
              className="h-[60px] w-3 bg-sand"
              barClass={r.bar}
            />
            <div className="anim-rise flex min-w-0 flex-col justify-between" style={{ animationDelay: `${i * 60}ms` }}>
              <p className="tabular truncate text-[20px] font-bold leading-none tracking-[-0.03em]">
                {fmtInt(r.g)}
                <span className="ml-0.5 text-[12px] font-medium tracking-normal text-cocoa-light">g</span>
              </p>
              <div className="min-w-0">
                <p className="truncate text-xs font-medium text-cocoa">{r.label}</p>
                <p className="tabular truncate text-[11px] text-cocoa-muted">
                  {r.target > 0 ? `von ${fmtInt(r.target)} · ` : ''}
                  {r.pct} %
                </p>
              </div>
            </div>
          </div>
        ))}
      </div>
    </section>
  )
}
