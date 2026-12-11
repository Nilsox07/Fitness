import type { CSSProperties } from 'react'
import { Label } from '../ui/f2'
import { useAnswerChallenge } from '../../hooks/useChallenges'
import { CHALLENGE_KINDS, outcome, outcomeText, weekEnd, type Challenge } from '../../lib/stakes'
import { daysBetween } from './format'

/** Karussell-Karte einer Wette: offen (annehmen/ablehnen), laufend (Du vs. Freund) oder Ergebnis. */
export function StakeCard({
  c,
  meId,
  friendName,
  today,
  style,
}: {
  c: Challenge
  meId: string
  friendName: string
  today: string
  style?: CSSProperties
}) {
  const answer = useAnswerChallenge()
  const iAmCreator = c.creator === meId
  const mine = iAmCreator ? c.creator_value : c.opponent_value
  const theirs = iAmCreator ? c.opponent_value : c.creator_value
  const unit = CHALLENGE_KINDS.find((k) => k.kind === c.kind)?.unit ?? ''
  const res = c.status === 'active' ? outcome(c, meId, today) : 'running'
  // wie „noch X Tage“ im Wochenkopf: Tage nach heute
  const left = Math.max(0, daysBetween(today, weekEnd(c.week_start)))

  const bar = (label: string, v: number, highlight: boolean) => (
    <div>
      <div className="flex items-baseline justify-between text-sm">
        <span className="font-semibold">{label}</span>
        <span className="tabular text-cocoa-light">
          {Math.min(v, c.target)}/{c.target}
        </span>
      </div>
      <div className="mt-1 h-2.5 overflow-hidden rounded-full bg-sand">
        <div
          className={`anim-grow-x h-full rounded-full ${highlight ? 'bg-brand' : 'bg-cocoa/40'}`}
          style={{ width: `${Math.min(100, (v / c.target) * 100)}%` }}
        />
      </div>
    </div>
  )

  return (
    <section className="card flex flex-col gap-4" style={style}>
      <div>
        <div className="flex items-center justify-between gap-2">
          <Label>Wette</Label>
          <span className="tabular text-xs font-semibold text-cocoa-light">
            {res !== 'running'
              ? 'Ergebnis'
              : left === 0
                ? 'letzter Tag'
                : `noch ${left} ${left === 1 ? 'Tag' : 'Tage'}`}
          </span>
        </div>
        <h3 className="mt-1 text-[20px] font-bold leading-tight tracking-[-0.02em]">
          {c.status === 'pending' && !iAmCreator ? `${friendName} fordert dich heraus` : `Du vs. ${friendName}`}
        </h3>
        <p className="tabular mt-0.5 text-sm text-cocoa-light">
          Je {c.target} {unit} bis Sonntag
        </p>
      </div>

      <div className="flex flex-1 flex-col items-center justify-center rounded-2xl bg-sand px-3 py-5 text-center">
        <Label>Einsatz</Label>
        <p className="mt-1 text-[26px] font-bold leading-tight tracking-[-0.03em]">{c.stake}</p>
      </div>

      {c.status === 'pending' ? (
        <div className="space-y-3">
          {iAmCreator ? (
            <p className="text-sm text-cocoa-light">Wartet darauf, dass {friendName} annimmt.</p>
          ) : (
            <div className="flex gap-2">
              <button
                className="btn-ghost h-11 flex-1"
                onClick={() => answer.mutate({ id: c.id, accept: false })}
                disabled={answer.isPending}
              >
                Ablehnen
              </button>
              <button
                className="btn h-11 flex-1 bg-cocoa text-bg"
                onClick={() => answer.mutate({ id: c.id, accept: true })}
                disabled={answer.isPending}
              >
                Annehmen
              </button>
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-3">
          {bar('Du', mine, true)}
          {bar(friendName, theirs, false)}
          {res !== 'running' && (
            <p className="rounded-2xl bg-sand p-3 text-sm font-semibold">{outcomeText(res, c.stake, friendName)}</p>
          )}
        </div>
      )}
    </section>
  )
}
