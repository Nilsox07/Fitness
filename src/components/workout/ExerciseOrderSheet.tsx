import { useState } from 'react'
import { ArrowDown, ArrowUp, Check, Play } from 'lucide-react'
import { PremiumSheet } from '../ui/PremiumSheet'
import { Label } from '../ui/f2'

/**
 * Reihenfolge im laufenden Training ändern: was noch kommt (z. B. Gerät besetzt → andere Übung vorziehen)
 * und die schon begonnenen Übungen. Änderungen gelten sofort.
 */
export function ExerciseOrderSheet({
  started,
  planned,
  nameOf,
  doneOf,
  activeId,
  onChange,
  onStartNow,
  onClose,
}: {
  started: string[]
  planned: string[]
  nameOf: (id: string) => string
  doneOf: (id: string) => boolean
  activeId: string
  onChange: (started: string[], planned: string[]) => void
  onStartNow: (id: string) => void
  onClose: () => void
}) {
  const [s, setS] = useState(started)
  const [p, setP] = useState(planned)

  const move = (list: string[], i: number, d: number) => {
    const next = [...list]
    const j = i + d
    if (j < 0 || j >= next.length) return list
    ;[next[i], next[j]] = [next[j], next[i]]
    return next
  }
  const changeStarted = (i: number, d: number) => {
    const n = move(s, i, d)
    setS(n)
    onChange(n, p)
  }
  const changePlanned = (i: number, d: number) => {
    const n = move(p, i, d)
    setP(n)
    onChange(s, n)
  }

  return (
    <PremiumSheet
      title="Reihenfolge"
      subtitle="Gerät besetzt? Einfach umstellen"
      onClose={onClose}
      bodyClassName="space-y-4"
    >
      {p.length > 0 && (
        <section className="space-y-2">
          <Label className="px-1">Kommt noch</Label>
          <ul className="card divide-y divide-sand py-1">
            {p.map((id, i) => (
              <li key={id} className="flex items-center gap-2 py-2">
                <span className="tabular w-6 text-center text-sm font-semibold text-cocoa-muted">{i + 1}</span>
                <span className="min-w-0 flex-1 truncate text-[15px] font-semibold">{nameOf(id)}</span>
                <button
                  className="press flex h-9 items-center gap-1 rounded-[10px] bg-cocoa px-3 text-xs font-semibold text-bg"
                  onClick={() => {
                    onStartNow(id)
                    onClose()
                  }}
                >
                  <Play size={11} className="fill-current" /> Jetzt
                </button>
                <Arrows
                  onUp={() => changePlanned(i, -1)}
                  onDown={() => changePlanned(i, 1)}
                  first={i === 0}
                  last={i === p.length - 1}
                />
              </li>
            ))}
          </ul>
        </section>
      )}
      {s.length > 1 && (
        <section className="space-y-2">
          <Label className="px-1">Heute dabei</Label>
          <ul className="card divide-y divide-sand py-1">
            {s.map((id, i) => (
              <li key={id} className="flex items-center gap-2 py-2">
                <span className="grid w-6 place-items-center">
                  {doneOf(id) ? (
                    <Check size={15} strokeWidth={3} className="text-brand" />
                  ) : (
                    <span className="tabular text-sm font-semibold text-cocoa-muted">{i + 1}</span>
                  )}
                </span>
                <span
                  className={`min-w-0 flex-1 truncate text-[15px] ${id === activeId ? 'font-bold' : 'font-semibold'}`}
                >
                  {nameOf(id)}
                  {id === activeId && <span className="ml-1.5 text-xs font-medium text-cocoa-light">· gerade</span>}
                </span>
                <Arrows
                  onUp={() => changeStarted(i, -1)}
                  onDown={() => changeStarted(i, 1)}
                  first={i === 0}
                  last={i === s.length - 1}
                />
              </li>
            ))}
          </ul>
        </section>
      )}
      <button className="btn-primary h-[52px] w-full text-base" onClick={onClose}>
        Fertig
      </button>
    </PremiumSheet>
  )
}

function Arrows({
  onUp,
  onDown,
  first,
  last,
}: {
  onUp: () => void
  onDown: () => void
  first: boolean
  last: boolean
}) {
  const btn =
    'grid h-10 w-10 place-items-center rounded-full bg-sand text-cocoa transition active:scale-90 disabled:opacity-30'
  return (
    <span className="flex shrink-0 gap-1">
      <button className={btn} onClick={onUp} disabled={first} aria-label="Nach oben">
        <ArrowUp size={16} />
      </button>
      <button className={btn} onClick={onDown} disabled={last} aria-label="Nach unten">
        <ArrowDown size={16} />
      </button>
    </span>
  )
}
