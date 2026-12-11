import type { CSSProperties } from 'react'
import { Check, Flame } from 'lucide-react'
import type { ProteinDot } from '../../lib/foodProgress'
import { fmtInt } from '../../lib/nutritionHome'
import { BigNum, Label } from '../ui/f2'

const WD = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa']
const weekday = (date: string) => {
  const [y, m, d] = date.split('-').map(Number)
  return WD[new Date(y, m - 1, d).getDay()]
}

/** Eiweiß-Konstanz: ein Punkt je Tag (grün = Ziel erreicht), dazu die aktuelle Serie. */
export function ProteinDotsCard({
  dots,
  target,
  streak,
  today,
  style,
}: {
  dots: ProteinDot[]
  target: number
  streak: number
  today: string
  style?: CSSProperties
}) {
  const hits = dots.filter((d) => d.state === 'hit').length
  // Ab zwei Wochen als Kalender-Raster (7 Spalten), sonst eine Zeile
  const grid = dots.length > 14
  return (
    <section className="card space-y-3" style={style}>
      <div className="flex items-baseline justify-between gap-2">
        <Label>Eiweiß-Konstanz</Label>
        <span className="tabular text-xs text-cocoa-muted">Ziel {fmtInt(target)} g</span>
      </div>
      <div className="flex items-end justify-between gap-2">
        <BigNum value={hits} unit={`von ${dots.length} Tagen`} size="md" />
        {streak > 0 && (
          <span className="tabular flex items-center gap-1 text-xs font-semibold text-cocoa">
            <Flame size={13} className="text-brand" />
            {streak} {streak === 1 ? 'Tag' : 'Tage'} in Folge
          </span>
        )}
      </div>
      <div
        className={grid ? 'grid grid-cols-7 justify-items-center gap-y-1.5' : 'flex items-end justify-between'}
        role="list"
      >
        {dots.map((d, i) => {
          const isToday = d.date === today
          const label = grid ? i < 7 : i % 7 === 0 || isToday
          return (
            <div
              key={d.date}
              role="listitem"
              aria-label={`${d.date}: ${d.state === 'hit' ? 'erreicht' : d.state === 'miss' ? 'nicht erreicht' : 'nichts erfasst'}`}
              className="flex flex-col items-center gap-1"
            >
              <span
                className={`grid h-[18px] w-[18px] place-items-center rounded-full transition-colors ${
                  d.state === 'hit'
                    ? 'bg-brand text-on-brand'
                    : d.state === 'miss'
                      ? 'bg-sand-dark'
                      : 'border border-dashed border-sand-dark'
                } ${isToday ? 'ring-2 ring-cocoa/30 ring-offset-1 ring-offset-cream' : ''}`}
                style={{ animation: 'fade-in .3s ease-out backwards', animationDelay: `${i * 25}ms` }}
              >
                {d.state === 'hit' && <Check size={11} strokeWidth={3} />}
              </span>
              {label && (
                <span className={`text-[9px] ${isToday && !grid ? 'font-semibold text-cocoa' : 'text-cocoa-muted'}`}>
                  {isToday && !grid ? 'Heute' : weekday(d.date)}
                </span>
              )}
              {!label && !grid && <span className="text-[9px] text-transparent">·</span>}
            </div>
          )
        })}
      </div>
    </section>
  )
}
