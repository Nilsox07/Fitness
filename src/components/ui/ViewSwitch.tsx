import { useSearchParams } from 'react-router-dom'
import { haptic } from '../../lib/native'

/**
 * Umschalter aus Glas mit gleitender Pille (z. B. Training „Plan | Verlauf“).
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
      className={`glass relative grid rounded-full p-1 ${className}`}
      style={{ gridTemplateColumns: `repeat(${n}, 1fr)` }}
    >
      <span
        aria-hidden
        className="absolute inset-y-1 left-1 rounded-full bg-brand shadow-[inset_0_1px_0_rgb(255_255_255/0.45),0_6px_16px_-4px_rgb(var(--c-ruby)/0.6)] transition-transform duration-500 ease-[cubic-bezier(0.34,1.56,0.64,1)]"
        style={{ width: `calc((100% - 8px) / ${n})`, transform: `translateX(${idx * 100}%)` }}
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
          className={`relative h-9 rounded-full px-4 text-sm font-semibold transition-colors duration-300 ${
            i === idx ? 'text-on-brand' : 'text-cocoa-light'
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
