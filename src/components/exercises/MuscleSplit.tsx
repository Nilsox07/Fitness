import type { SplitPart } from '../../lib/trainingDetail'

/**
 * Farben nach Rang (größter Anteil zuerst): Akzent, dann Neutraltöne – F2, keine Zusatzfarben.
 * `rest` (Sammelposten „Weitere“) immer im hellsten Ton.
 */
const RANK = ['bg-brand', 'bg-cocoa', 'bg-cocoa-muted', 'bg-sand-dark']
export const splitTone = (p: SplitPart, i: number) => (p.rest ? 'bg-sand-dark' : (RANK[i] ?? 'bg-sand-dark'))

/**
 * Muskel-Verteilung als Balken. `units`: je Einheit (z. B. je Satz) ein eigenes Segment – so zeigt der Balken
 * zugleich, wie viele Sätze es waren (bei sehr vielen Sätzen durchgehende Abschnitte).
 */
export function MuscleSplitBar({
  parts,
  units = false,
  thin = false,
  className = '',
}: {
  parts: SplitPart[]
  units?: boolean
  thin?: boolean
  className?: string
}) {
  if (parts.length === 0) return null
  const total = parts.reduce((s, p) => s + p.value, 0)
  const perUnit = units && total <= 30 && parts.every((p) => Number.isInteger(p.value))
  const h = thin ? 'h-1.5' : 'h-2'
  return (
    <div
      className={`flex ${thin ? 'gap-[3px]' : 'gap-1.5'} ${className}`}
      role="img"
      aria-label={`Muskeln: ${parts.map((p) => `${p.label} ${Math.round(p.share * 100)} %`).join(', ')}`}
    >
      {parts.map((p, i) =>
        perUnit ? (
          <span key={p.label} className="flex min-w-0 gap-[2px]" style={{ flexGrow: p.value, flexBasis: 0 }}>
            {Array.from({ length: p.value }, (_, k) => (
              <span
                key={k}
                className={`anim-grow-x ${h} min-w-[3px] flex-1 rounded-[3px] ${splitTone(p, i)}`}
                style={{ animationDelay: `${i * 60}ms` }}
              />
            ))}
          </span>
        ) : (
          <span
            key={p.label}
            className={`anim-grow-x ${h} min-w-[4px] rounded-full ${splitTone(p, i)}`}
            style={{ flexGrow: p.value, flexBasis: 0, animationDelay: `${i * 60}ms` }}
          />
        ),
      )}
    </div>
  )
}

/** Legende zum Balken: Punkt in derselben Farbe, Name, optional Wert (z. B. Anzahl Sätze). */
export function MuscleSplitLegend({
  parts,
  values = false,
  className = '',
}: {
  parts: SplitPart[]
  values?: boolean
  className?: string
}) {
  if (parts.length === 0) return null
  return (
    <p className={`flex flex-wrap gap-x-3 gap-y-1 text-[12px] text-cocoa-light ${className}`}>
      {parts.map((p, i) => (
        <span key={p.label} className="flex items-center gap-1.5">
          <span className={`h-2 w-2 shrink-0 rounded-[3px] ${splitTone(p, i)}`} aria-hidden />
          {p.label}
          {values && <span className="tabular font-semibold text-cocoa">{p.value}</span>}
        </span>
      ))}
    </p>
  )
}
