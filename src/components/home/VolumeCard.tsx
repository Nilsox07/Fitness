import { useMemo, type CSSProperties } from 'react'
import { useNavigate } from 'react-router-dom'
import { ChevronRight } from 'lucide-react'
import { setVolume } from '../../lib/analytics'
import { lastWeeks, weeklySum } from '../../lib/progressSeries'
import { volumeTrend } from '../../lib/home'
import { BigNum, CapsuleBars, Label } from '../ui/f2'
import type { SetWithDate } from '../../types'

/** Volumen der letzten 8 Wochen als Kapsel-Säulen, diese Woche groß. */
export function VolumeCard({ sets, today, style }: { sets: SetWithDate[]; today: string; style?: CSSProperties }) {
  const navigate = useNavigate()
  const weeks = useMemo(
    () =>
      weeklySum(
        sets.map((s) => ({ date: s.date, value: setVolume(s) })),
        lastWeeks(today, 8),
      ),
    [sets, today],
  )
  if (weeks.every((v) => v === 0)) return null
  const trend = volumeTrend(weeks)
  const now = weeks[weeks.length - 1]
  return (
    <button onClick={() => navigate('/analytics')} className="card press block w-full text-left" style={style}>
      <span className="flex items-center justify-between">
        <Label>Volumen pro Woche</Label>
        {trend != null ? (
          <span
            className={`tabular rounded-[8px] px-2 py-0.5 text-xs font-bold ${
              trend >= 0 ? 'bg-brand text-on-brand' : 'bg-sand text-cocoa-light'
            }`}
          >
            {trend >= 0 ? '+' : ''}
            {trend} %
          </span>
        ) : (
          <ChevronRight size={15} className="text-cocoa-muted" />
        )}
      </span>
      <span className="mt-3 flex items-end gap-4">
        <BigNum
          value={(now / 1000).toLocaleString('de-DE', { maximumFractionDigits: 1 })}
          unit="t"
          size="lg"
          className="shrink-0"
        />
        <CapsuleBars values={weeks} height={64} className="flex-1" />
      </span>
    </button>
  )
}
