import { useEffect, useState } from 'react'
import { enter } from '../home/motion'
import { Label } from '../ui/f2'
import { formatVolume } from './progressUtils'

/** Breiten erst nach dem Mount setzen → Balken wachsen sanft hinein. */
function useGrow(): boolean {
  const [ready, setReady] = useState(false)
  useEffect(() => {
    const t = requestAnimationFrame(() => setReady(true))
    return () => cancelAnimationFrame(t)
  }, [])
  return ready
}

function Split({
  a,
  b,
  labelA,
  labelB,
  grow,
}: {
  a: number
  b: number
  labelA: string
  labelB: string
  grow: boolean
}) {
  const total = a + b
  const pct = total > 0 ? Math.round((a / total) * 100) : 50
  return (
    <div className="min-w-0">
      <div className="tabular flex justify-between gap-2 text-[11px] text-cocoa-light">
        <span className="whitespace-nowrap">
          <span className="font-semibold text-cocoa">{pct} %</span> {labelA}
        </span>
        <span className="whitespace-nowrap">
          {labelB} <span className="font-semibold text-cocoa">{100 - pct} %</span>
        </span>
      </div>
      <div className="mt-1.5 flex h-2 gap-1">
        <div
          className="h-full rounded-full bg-brand transition-[width] duration-700 ease-out"
          style={{ width: grow ? `${pct}%` : '50%' }}
        />
        <div className="h-full flex-1 rounded-full bg-sand" />
      </div>
    </div>
  )
}

/**
 * Muskelbalance: Drücken/Ziehen + Ober/Unter als kompakte Splits, darunter
 * runde Balken je Muskel mit Wert; der Spitzenreiter ist hervorgehoben.
 */
export function MuscleBalance({
  muscles,
  push,
  pull,
  upper,
  lower,
  stale,
  index,
}: {
  muscles: { muscle: string; value: number }[]
  push: number
  pull: number
  upper: number
  lower: number
  stale: { muscle: string; daysAgo: number }[]
  index: number
}) {
  const grow = useGrow()
  if (muscles.length === 0) return null
  const max = Math.max(1, ...muscles.map((m) => m.value))
  const total = muscles.reduce((s, m) => s + m.value, 0)

  return (
    <section className="card space-y-4" style={enter(index)}>
      <Label>Muskelbalance</Label>
      <div className="grid grid-cols-2 gap-4">
        <Split a={push} b={pull} labelA="Drücken" labelB="Ziehen" grow={grow} />
        <Split a={upper} b={lower} labelA="Oben" labelB="Beine" grow={grow} />
      </div>
      <ul className="space-y-2.5">
        {muscles.slice(0, 7).map((m, i) => {
          const top = i === 0
          const share = total > 0 ? Math.round((m.value / total) * 100) : 0
          return (
            <li key={m.muscle} className="flex items-center gap-3">
              <span
                className={`w-24 shrink-0 truncate text-sm ${top ? 'font-semibold text-cocoa' : 'text-cocoa-light'}`}
              >
                {m.muscle}
              </span>
              <div className="relative h-2.5 flex-1 overflow-hidden rounded-full bg-sand">
                <div
                  className={`h-full rounded-full transition-[width] duration-700 ease-out ${
                    top ? 'bg-brand' : 'bg-cocoa-muted/45'
                  }`}
                  style={{
                    width: grow ? `${Math.max(4, (m.value / max) * 100)}%` : '0%',
                    transitionDelay: `${i * 40}ms`,
                  }}
                />
              </div>
              <span className="tabular w-[4.5rem] shrink-0 text-right text-xs">
                <span className={top ? 'font-semibold text-cocoa' : 'text-cocoa-light'}>{formatVolume(m.value)}</span>
                <span className="text-cocoa-muted"> · {share} %</span>
              </span>
            </li>
          )
        })}
      </ul>
      {stale.length > 0 && (
        <p className="border-t border-sand-dark/40 pt-3 text-xs text-cocoa-light">
          Länger nicht trainiert:{' '}
          {stale.map((r, i) => (
            <span key={r.muscle}>
              {i > 0 && ', '}
              <span className="font-medium text-cocoa">{r.muscle}</span>{' '}
              <span className="tabular text-cocoa-muted">({r.daysAgo} T.)</span>
            </span>
          ))}
        </p>
      )}
    </section>
  )
}
