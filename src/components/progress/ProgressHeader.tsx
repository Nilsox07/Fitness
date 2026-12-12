import type { ReactNode } from 'react'
import { enter } from '../home/motion'
import { ProgressSwitch } from '../ProgressSwitch'
import { TabHeader } from '../ui/TabHeader'

/** Kopf des Fortschritt-Tabs: einheitlicher Tab-Kopf (Zeitraum rechts), darunter Training · Ernährung · Erfolge. */
export function ProgressHeader({
  title,
  subtitle,
  action,
}: {
  title: string
  subtitle?: ReactNode
  action?: ReactNode
}) {
  return (
    <div className="space-y-3" style={enter(0)}>
      <TabHeader overline={subtitle} title={title} />
      <ProgressSwitch extra={action} />
    </div>
  )
}

/** Kleine Abschnitts-Überschrift (Versalien, gedämpft) mit optionalem rechten Slot. */
export function SectionLabel({ children, right }: { children: ReactNode; right?: ReactNode }) {
  return (
    <div className="mb-2 flex min-h-[20px] items-center justify-between gap-2 px-1">
      <h2 className="text-[12px] font-semibold uppercase tracking-[0.06em] text-cocoa-muted">{children}</h2>
      {right}
    </div>
  )
}

/** Kapsel-Umschalter (wie ViewSwitch): der aktive Teil gleitet als dunkle Kapsel hinüber. */
export function Segmented<T extends string>({
  value,
  options,
  onChange,
  label,
}: {
  value: T
  options: { value: T; label: string }[]
  onChange: (v: T) => void
  label?: string
}) {
  const idx = Math.max(
    0,
    options.findIndex((o) => o.value === value),
  )
  const n = options.length
  return (
    <div
      className="relative inline-grid rounded-[14px] bg-cream p-1"
      style={{ gridTemplateColumns: `repeat(${n}, minmax(0, 1fr))` }}
      role="tablist"
      aria-label={label}
    >
      <span
        aria-hidden
        className="absolute inset-y-1 left-1 rounded-[10px] bg-cocoa transition-transform duration-[400ms] ease-[cubic-bezier(0.3,1.2,0.4,1)]"
        style={{ width: `calc((100% - 8px) / ${n})`, transform: `translateX(${idx * 100}%)` }}
      />
      {options.map((o, i) => (
        <button
          key={o.value}
          role="tab"
          aria-selected={i === idx}
          onClick={() => onChange(o.value)}
          className={`relative h-9 px-3.5 text-[13px] font-semibold transition-colors duration-300 ${
            i === idx ? 'text-bg' : 'text-cocoa-light'
          }`}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}
