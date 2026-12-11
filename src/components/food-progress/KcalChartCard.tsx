import { useState, type CSSProperties } from 'react'
import { kcalStatus } from '../../lib/foodProgress'
import { fmtInt } from '../../lib/nutritionHome'
import { Label } from '../ui/f2'

export type KcalDay = { date: string; label: string; kcal: number; target: number | null; today: boolean }

const WD = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa']
const MON = ['Jan', 'Feb', 'Mär', 'Apr', 'Mai', 'Jun', 'Jul', 'Aug', 'Sep', 'Okt', 'Nov', 'Dez']
const weekday = (date: string) => {
  const [y, m, d] = date.split('-').map(Number)
  return WD[new Date(y, m - 1, d).getDay()]
}

/**
 * Kalorien je Tag als Kapsel-Säulen: im Ziel (±10 %) Akzent, drüber gold, sonst grau;
 * heute gestrichelt (läuft noch). Gestrichelte Linie = Ø-Ziel. Tippen zeigt den Tag.
 */
export function KcalChartCard({
  data,
  showTarget,
  style,
  title = 'Kalorien pro Tag',
  right,
  weeks = false,
}: {
  data: KcalDay[]
  title?: string
  right?: string
  showTarget: boolean
  /** Jahr: eine Säule je Woche (Ø) */
  weeks?: boolean
  style?: CSSProperties
}) {
  const [sel, setSel] = useState<number | null>(null)
  const H = 132
  const targets = data.map((d) => d.target ?? 0).filter((t) => t > 0)
  const avgTarget = showTarget && targets.length ? targets.reduce((a, b) => a + b, 0) / targets.length : 0
  const max = Math.max(1, avgTarget * 1.15, ...data.map((d) => d.kcal))
  const n = data.length
  const gap = n > 20 ? 2 : n > 10 ? 4 : 8
  const showLabel = (i: number) => {
    if (n <= 7 || i === sel) return true
    // Nachbarn der Auswahl bzw. von heute frei lassen, sonst kleben die Zahlen aneinander
    if (sel !== null && Math.abs(i - sel) <= 1) return false
    if (data[i].today) return sel === null || Math.abs(i - sel) > 1
    if (todayIdx >= 0 && Math.abs(i - todayIdx) <= 2) return false
    return weeks ? i % 8 === 0 : i % 7 === 0
  }
  const picked = sel !== null ? data[sel] : null
  const todayIdx = data.findIndex((d) => d.today)

  return (
    <section className="card space-y-3" style={style}>
      <div className="flex items-baseline justify-between gap-2">
        <Label>{title}</Label>
        {right && <span className="tabular text-xs text-cocoa-muted">{right}</span>}
      </div>

      <p className="tabular -mt-1 h-5 truncate text-sm text-cocoa-light" aria-live="polite">
        {picked ? (
          <>
            <span className="font-semibold text-cocoa">{weeks ? `Woche ab ${picked.label}` : dayName(picked)}</span>
            {' · '}
            {picked.kcal > 0 ? `${fmtInt(picked.kcal)} kcal${weeks ? ' Ø' : ''}` : 'nichts erfasst'}
            {picked.target ? ` · Ziel ${fmtInt(picked.target)}` : ''}
          </>
        ) : (
          <span className="text-xs text-cocoa-muted">Tippe auf eine Säule für Details</span>
        )}
      </p>

      <div className="relative" style={{ height: H }}>
        {avgTarget > 0 && (
          <span
            aria-hidden
            className="absolute inset-x-0 border-t border-dashed border-cocoa-muted/60"
            style={{ bottom: (avgTarget / max) * H }}
          />
        )}
        <div className="absolute inset-0 flex items-end" style={{ gap }}>
          {data.map((d, i) => {
            const st = kcalStatus(d.kcal, d.target ?? 0, d.kcal > 0)
            const h = d.kcal > 0 ? Math.max(8, (d.kcal / max) * H) : 6
            const color = d.today
              ? 'border-2 border-dashed border-cocoa/35 bg-transparent'
              : st === 'ok'
                ? 'bg-brand'
                : st === 'over'
                  ? 'bg-gold'
                  : st === 'empty'
                    ? 'bg-sand'
                    : 'bg-sand-dark'
            return (
              <button
                key={d.date}
                type="button"
                onClick={() => setSel(sel === i ? null : i)}
                aria-label={`${weeks ? `Woche ab ${d.label}` : dayName(d)}: ${fmtInt(d.kcal)} kcal`}
                className="flex h-full min-w-0 flex-1 items-end justify-center"
              >
                <span
                  className={`anim-grow-y block w-full max-w-[30px] rounded-full transition-opacity ${color} ${
                    sel !== null && sel !== i ? 'opacity-40' : ''
                  }`}
                  style={{ height: h, animationDelay: `${Math.min(i, 30) * 25}ms` }}
                />
              </button>
            )
          })}
        </div>
      </div>

      <div className="flex" style={{ gap }} aria-hidden>
        {data.map((d, i) => (
          <span
            key={d.date}
            className={`min-w-0 flex-1 overflow-visible whitespace-nowrap text-[11px] ${
              n > 7 && i === n - 1 ? 'text-right' : n > 7 && i === 0 ? 'text-left' : 'text-center'
            } ${d.today || sel === i ? 'font-semibold text-cocoa' : 'text-cocoa-muted'}`}
          >
            {showLabel(i)
              ? n <= 7
                ? weekday(d.date)
                : weeks
                  ? MON[Number(d.date.slice(5, 7)) - 1]
                  : Number(d.date.slice(8))
              : ''}
          </span>
        ))}
      </div>

      {showTarget && (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-cocoa-muted">
          <Key className="bg-brand">im Ziel</Key>
          <Key className="bg-gold">drüber</Key>
          <Key className="bg-sand-dark">drunter</Key>
          <span className="flex items-center gap-1">
            <span className="w-3 border-t border-dashed border-cocoa-muted" />Ø Ziel
          </span>
        </div>
      )}
    </section>
  )
}

function dayName(d: KcalDay) {
  return d.today ? 'Heute' : `${weekday(d.date)} ${d.label}`
}

function Key({ className, children }: { className: string; children: string }) {
  return (
    <span className="flex items-center gap-1">
      <span className={`h-2 w-2 rounded-full ${className}`} />
      {children}
    </span>
  )
}
