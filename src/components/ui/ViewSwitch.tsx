import { useSearchParams } from 'react-router-dom'
import { haptic } from '../../lib/native'

/**
 * Umschalter als Reiter mit gleitendem Strich (z. B. Training „Plan | Verlauf“).
 * Der Zustand steht in der URL (?view=…), damit Zurück und Links funktionieren.
 */
export function ViewSwitch({
  options,
  param = 'view',
  className = '',
}: {
  options: { id: string; label: string }[]
  param?: string
  className?: string
}) {
  const [params, setParams] = useSearchParams()
  const current = params.get(param) ?? options[0].id
  const idx = Math.max(
    0,
    options.findIndex((o) => o.id === current),
  )
  const n = options.length
  return (
    <div
      className={`relative grid border-b border-sand-dark/70 ${className}`}
      style={{ gridTemplateColumns: `repeat(${n}, 1fr)` }}
    >
      <span
        aria-hidden
        className="absolute -bottom-px left-0 h-0.5 bg-cocoa transition-transform duration-300 ease-out"
        style={{ width: `calc(100% / ${n})`, transform: `translateX(${idx * 100}%)` }}
      />
      {options.map((o, i) => (
        <button
          key={o.id}
          type="button"
          aria-pressed={i === idx}
          onClick={() => {
            if (i === idx) return
            void haptic()
            const next = new URLSearchParams(params)
            if (i === 0) next.delete(param)
            else next.set(param, o.id)
            setParams(next, { replace: true })
          }}
          className={`relative h-11 px-4 text-[15px] font-semibold transition-colors duration-300 ${
            i === idx ? 'text-cocoa' : 'text-cocoa-muted'
          }`}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}

/** Aktuelle Ansicht aus der URL. */
export function useView(param = 'view'): string | null {
  const [params] = useSearchParams()
  return params.get(param)
}
