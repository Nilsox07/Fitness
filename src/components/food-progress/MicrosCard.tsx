import type { CSSProperties } from 'react'
import { lowMicros, microSources, type MicroAverage } from '../../lib/foodWeek'
import type { MicroKey } from '../../lib/micros'
import { TipLabel } from './ui'

/** Kurze Namen, damit drei Spalten nebeneinander passen. */
const SHORT: Record<MicroKey, string> = {
  vit_c: 'Vitamin C',
  vit_d: 'Vitamin D',
  vit_b12: 'B12',
  folate: 'Folat',
  iron: 'Eisen',
  calcium: 'Calcium',
  magnesium: 'Magnesium',
  zinc: 'Zink',
  potassium: 'Kalium',
}

export interface Extra {
  key: string
  label: string
  /** Ø je Tag in g */
  value: number
  /** Obergrenze je Tag in g (drüber = gold) */
  limit: number
  digits?: number
}

/**
 * Vitamine & mehr (wie unter „Tag“): Ø je Tag gegen die DGE-Richtwerte als kleine Balken, knappe Werte gold,
 * darunter ein Satz mit guten Quellen und Zucker, gesättigte Fette und Salz gegen ihre Obergrenzen.
 */
export function MicrosCard({
  micros,
  extras,
  style,
}: {
  micros: MicroAverage | null
  extras: Extra[]
  style?: CSSProperties
}) {
  const low = lowMicros(micros)
  const lowKeys = new Set(low.map((r) => r.key))
  const fmt = (v: number, digits = 0) => v.toLocaleString('de-DE', { maximumFractionDigits: digits })
  return (
    <section className="card space-y-3.5" style={style}>
      <div className="flex items-baseline justify-between gap-2">
        <TipLabel
          info={
            micros
              ? `Vitamine geschätzt aus Einträgen per Foto, Beschreiben oder Barcode – Ø über ${micros.days} ${micros.days === 1 ? 'Tag' : 'Tage'}, verglichen mit den Richtwerten der DGE. Vitamin D kommt vor allem über Sonne. Zucker, gesättigte Fette und Salz: Ø je Tag gegen die empfohlene Obergrenze.`
              : 'Ø je Tag gegen die empfohlene Obergrenze – drüber wird die Zahl gold.'
          }
        >
          {micros ? 'Vitamine & mehr' : 'Zucker, Fett & Salz'}
        </TipLabel>
        {micros && <span className="shrink-0 text-xs text-cocoa-muted">Ø vom Bedarf</span>}
      </div>

      {micros && (
        <>
          <div className="grid grid-cols-3 gap-x-3 gap-y-3">
            {micros.rows.map((r, i) => {
              const pct = Math.round(r.share * 100)
              return (
                <div key={r.key} className="min-w-0">
                  <p className="truncate text-xs font-medium">{SHORT[r.key]}</p>
                  <div className="mt-1 flex items-center gap-1.5">
                    <div className="h-1.5 min-w-0 flex-1 overflow-hidden rounded-full bg-sand">
                      <div
                        className={`anim-grow-x h-full rounded-full ${lowKeys.has(r.key) ? 'bg-gold' : 'bg-brand'}`}
                        style={{ width: `${Math.max(3, Math.min(1, r.share) * 100)}%`, animationDelay: `${i * 40}ms` }}
                      />
                    </div>
                    <span
                      className={`tabular w-[38px] shrink-0 whitespace-nowrap text-right text-[11px] ${lowKeys.has(r.key) ? 'font-semibold text-gold' : 'text-cocoa-muted'}`}
                    >
                      {pct} %
                    </span>
                  </div>
                </div>
              )
            })}
          </div>

          <div className="text-[13px] leading-snug">
            {low.length ? (
              <>
                <p className="flex items-center gap-1.5 font-semibold">
                  <span aria-hidden className="h-1.5 w-1.5 shrink-0 rounded-full bg-gold" />
                  Knapp: {low.map((r) => r.label).join(' & ')}
                </p>
                <p className="mt-0.5 truncate pl-3 text-cocoa-light">Gut dafür: {microSources(low).join(', ')}</p>
              </>
            ) : micros.coverage < 0.5 ? (
              <p className="text-cocoa-light">
                Erst teilweise erfasst – Vitamine kommen mit Foto, Beschreiben oder Barcode.
              </p>
            ) : (
              <p className="flex items-center gap-1.5 font-semibold">
                <span aria-hidden className="h-1.5 w-1.5 shrink-0 rounded-full bg-good" />
                Gut versorgt – nichts ist auffällig knapp
              </p>
            )}
          </div>
        </>
      )}

      {extras.length > 0 && (
        <div
          className={`grid gap-3 ${extras.length === 3 ? 'grid-cols-3' : extras.length === 2 ? 'grid-cols-2' : 'grid-cols-1'} ${
            micros ? 'border-t border-sand pt-3.5' : ''
          }`}
        >
          {extras.map((x) => {
            const over = x.value > x.limit
            return (
              <div key={x.key} className="min-w-0">
                <p className="tabular truncate text-[17px] font-bold leading-tight">
                  <span className={over ? 'text-gold' : ''}>{fmt(x.value, x.digits)}</span>
                  <span className="text-[11px] font-medium text-cocoa-muted"> / {fmt(x.limit)} g</span>
                </p>
                <p className="truncate text-xs text-cocoa-muted">Ø {x.label}</p>
              </div>
            )
          })}
        </div>
      )}
    </section>
  )
}
