import { Link } from 'react-router-dom'
import { ChevronRight, Flag } from 'lucide-react'
import { useGoalPath } from '../../hooks/useGoalPath'
import { signedKg, weeksLabel } from '../../lib/goalPath'
import { InfoTip } from '../ui/InfoTip'
import { IconBox } from '../health/ui'
import { BigNum } from '../ui/f2'

const kg = (n: number) => `${n.toLocaleString('de-DE', { maximumFractionDigits: 1 })} kg`

/** Zielgewicht mit ungefährem Weg: Rest, Spanne in Wochen, Wochenziel und Fortschrittsbalken. */
export function GoalPathCard() {
  const p = useGoalPath()

  if (p.status === 'no_target') {
    return (
      <Link to="/profile?s=goal" className="card press flex items-center gap-3">
        <IconBox>
          <Flag size={18} />
        </IconBox>
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-semibold">Zielgewicht festlegen</span>
          <span className="block truncate text-xs text-cocoa-light">Dann siehst du den ungefähren Weg</span>
        </span>
        <ChevronRight size={18} className="shrink-0 text-cocoa-muted" />
      </Link>
    )
  }

  const reached = p.status === 'reached'
  const pct = Math.round(p.progress * 100)

  return (
    <section className="card space-y-3">
      <div className="flex items-center justify-between gap-2">
        <InfoTip
          className="text-[12px] font-semibold uppercase tracking-[0.06em] text-cocoa-muted"
          info={
            <span className="font-normal normal-case tracking-normal">
              Ungefährer Weg, kein Versprechen – Wochenziele zählen. Gerechnet mit deinem geglätteten Gewicht und{' '}
              {p.direction === 'up' ? '0,25–0,5 %' : '0,5–1 %'} deines Gewichts pro Woche.
            </span>
          }
        >
          Ziel {kg(p.target!)}
        </InfoTip>
        {p.status === 'path' && (
          <span className="tabular shrink-0 text-xs text-cocoa-muted">{weeksLabel(p.weeksMin, p.weeksMax)}</span>
        )}
      </div>

      {p.status === 'no_data' && <p className="text-sm text-cocoa-light">Trag dein Gewicht ein, dann geht’s los.</p>}

      {reached && <p className="text-xl font-bold tracking-tight">Ziel erreicht – jetzt halten</p>}

      {p.status === 'path' && (
        <div className="flex items-end justify-between gap-2">
          <div>
            <BigNum value={p.remaining.toLocaleString('de-DE', { maximumFractionDigits: 1 })} unit="kg" />
            <p className="mt-1 text-xs text-cocoa-light">noch bis zum Ziel</p>
          </div>
          <div className="text-right">
            <p className="tabular text-[17px] font-bold leading-tight">{signedKg(p.weekly)}</p>
            <p className="mt-1 text-xs text-cocoa-light">diese Woche</p>
          </div>
        </div>
      )}

      {p.start !== null && (p.total > 0 || reached) && (
        <div>
          <div
            className="h-2.5 overflow-hidden rounded-full bg-sand"
            role="progressbar"
            aria-valuenow={pct}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label="Weg zum Zielgewicht"
          >
            <div
              className={`anim-grow-x h-full rounded-full ${reached ? 'bg-success' : 'bg-brand'}`}
              style={{ width: `${Math.max(pct, 2)}%` }}
            />
          </div>
          <div className="tabular mt-1.5 flex justify-between text-[11px] text-cocoa-muted">
            <span>Start {kg(p.start)}</span>
            {p.current !== null && !reached && <span>jetzt {kg(p.current)}</span>}
            <span>{kg(p.target!)}</span>
          </div>
        </div>
      )}

      {p.mismatch && (
        <Link
          to="/profile?s=goal"
          className="flex min-h-[2.75rem] items-center gap-1.5 text-xs font-medium text-cocoa-light"
        >
          <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-gold" aria-hidden />
          Passt nicht ganz zu deinem Ziel – im Profil prüfen
        </Link>
      )}
    </section>
  )
}
