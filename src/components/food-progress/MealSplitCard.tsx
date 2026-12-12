import type { CSSProperties } from 'react'
import type { Meal } from '../../types'
import type { MealShare } from '../../lib/foodWeek'
import { fmtInt } from '../../lib/nutritionHome'
import { TipLabel } from './ui'

/**
 * Wann du isst: Anteil der Kalorien je Mahlzeit als Balken, der größte in der Akzentfarbe.
 * Der kleine Strich zeigt deine geplante Aufteilung (Einstellungen), darunter die größte Abweichung.
 */
export function MealSplitCard({
  rows,
  plan,
  hint,
  style,
}: {
  rows: MealShare[]
  plan: Record<Meal, number>
  hint: string | null
  style?: CSSProperties
}) {
  // Skala: bis zum größten Wert (mind. 50 %), damit kleine Anteile nicht verschwinden
  const scale =
    Math.ceil(Math.max(50, ...rows.map((r) => r.pct), ...rows.map((r) => Number(plan[r.meal]) || 0)) / 10) * 10
  const top = Math.max(...rows.map((r) => r.pct))
  return (
    <section className="card space-y-3.5" style={style}>
      <div className="flex items-baseline justify-between gap-2">
        <TipLabel info="Anteil an deinen Kalorien je Mahlzeit, dazu Ø kcal pro Tag. Der Strich zeigt deine geplante Aufteilung – ändern kannst du sie im Profil unter „Meine Einstellungen“.">
          Mahlzeiten
        </TipLabel>
        <span className="flex shrink-0 items-center gap-1.5 text-xs text-cocoa-muted">
          <span aria-hidden className="h-3 w-[3px] rounded-full bg-cocoa" />
          Plan
        </span>
      </div>

      <div className="space-y-3">
        {rows.map((r, i) => {
          const planned = Number(plan[r.meal]) || 0
          return (
            <div key={r.meal} className="flex items-center gap-2.5">
              <span className="w-[88px] shrink-0 truncate text-sm font-medium">{r.label}</span>
              <span className="relative h-2.5 min-w-0 flex-1 rounded-full bg-sand">
                <span
                  className={`anim-grow-x absolute inset-y-0 left-0 rounded-full ${
                    r.pct === top && r.pct > 0 ? 'bg-brand' : 'bg-cocoa-muted'
                  }`}
                  style={{ width: `${(r.pct / scale) * 100}%`, animationDelay: `${i * 60}ms` }}
                />
                {planned > 0 && (
                  <span
                    aria-hidden
                    className="absolute -top-[3px] h-4 w-[3px] -translate-x-1/2 rounded-full bg-cocoa ring-2 ring-cream"
                    style={{ left: `${(planned / scale) * 100}%` }}
                  />
                )}
              </span>
              <span className="tabular w-11 shrink-0 whitespace-nowrap text-right text-sm font-bold">{r.pct} %</span>
              <span className="tabular w-[60px] shrink-0 whitespace-nowrap text-right text-xs text-cocoa-muted">
                {r.kcal > 0 ? `${fmtInt(r.kcal)} kcal` : '–'}
              </span>
            </div>
          )
        })}
      </div>

      {hint && <p className="truncate text-[13px] text-cocoa-light">{hint}</p>}
    </section>
  )
}
