import type { CSSProperties } from 'react'
import type { TopFood } from '../../lib/foodWeek'
import { Label } from '../ui/f2'

/** Was du am häufigsten isst: Rangliste mit Anzahl und Anteil an deinen Kalorien. */
export function TopFoodsCard({ foods, style }: { foods: TopFood[]; style?: CSSProperties }) {
  return (
    <section className="card space-y-3" style={style}>
      <div className="flex items-baseline justify-between gap-2">
        <Label>Am häufigsten</Label>
        <span className="text-xs text-cocoa-muted">Anteil kcal</span>
      </div>
      <ol className="space-y-2.5">
        {foods.map((f, i) => {
          const pct = Math.round(f.share * 100)
          return (
            <li key={f.name} className="anim-rise flex items-center gap-3" style={{ animationDelay: `${i * 50}ms` }}>
              <span className="tabular w-4 shrink-0 text-sm font-semibold text-cocoa-muted">{i + 1}</span>
              <span className="min-w-0 flex-1 truncate text-[15px] font-medium">{f.name}</span>
              <span className="tabular shrink-0 rounded-[10px] bg-sand px-2 py-0.5 text-xs font-semibold">
                {f.count}×
              </span>
              <span className="tabular w-11 shrink-0 text-right text-xs text-cocoa-muted">
                {pct < 1 ? '<1 %' : `${pct} %`}
              </span>
            </li>
          )
        })}
      </ol>
    </section>
  )
}
