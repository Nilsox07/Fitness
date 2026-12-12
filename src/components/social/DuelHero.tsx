import { useState, type CSSProperties } from 'react'
import { ChevronRight, Dumbbell, Target, Drumstick } from 'lucide-react'
import { DUEL_POINTS, WEEKLY_GOAL, type DuelScore, type DuelStandings } from '../../lib/duel'
import { Buddy, type BuddyMood } from '../buddy/Buddy'
import { useBuddySkin } from '../buddy/useBuddy'
import { useCountUp } from '../food/useCountUp'
import { PremiumSheet } from '../ui/PremiumSheet'
import { BigNum, Label } from '../ui/f2'
import { shortName } from '../community/communityUtils'
import { Avatar } from './Avatar'
import { buddyLook, type Person } from './format'

/**
 * Wochen-Duell als Karussell-Karte: zwei Buddies stehen sich gegenüber (du links,
 * Gegner:in rechts). Bei mehreren Freunden: du gegen die Spitze der Freunde + „+N".
 */
export function DuelHero({
  people,
  meId,
  standings,
  includeProtein,
  today,
  style,
}: {
  /** Reihenfolge wie in `standings.scores` */
  people: Person[]
  meId: string
  standings: DuelStandings
  includeProtein: boolean
  today: string
  style?: CSSProperties
}) {
  const [open, setOpen] = useState(false)
  const mySkin = useBuddySkin()
  const { scores, leaderId, lead } = standings
  const byId = new Map(scores.map((s) => [s.user_id, s]))
  const me = people.find((u) => u.user_id === meId)
  const friends = people.filter((u) => u.user_id !== meId)
  // Gegner:in = bester Freund nach Punkten (bei Gleichstand: zuerst gelistet)
  const opp = [...friends].sort((a, b) => (byId.get(b.user_id)?.total ?? 0) - (byId.get(a.user_id)?.total ?? 0))[0]
  const meScore = byId.get(meId)
  const oppScore = opp ? byId.get(opp.user_id) : undefined
  const myPts = useCountUp(meScore?.total ?? 0, 700)
  const oppPts = useCountUp(oppScore?.total ?? 0, 700)
  if (!me || !opp || !meScore || !oppScore) return null

  const pair = meScore.total + oppScore.total
  const myShare = pair > 0 ? (meScore.total / pair) * 100 : 50
  const oppName = shortName(opp.display_name)
  const more = friends.length - 1

  const mood = (id: string, fallback: BuddyMood): BuddyMood =>
    leaderId === id ? 'cheer' : leaderId ? 'focus' : fallback

  const headline = leaderId
    ? leaderId === meId
      ? `Du führst mit ${lead} P`
      : `${shortName(people.find((u) => u.user_id === leaderId)?.display_name)} führt mit ${lead} P`
    : pair > 0
      ? 'Gleichstand'
      : 'Wer legt vor?'

  const side = (u: Person, s: DuelScore, pts: number, isMe: boolean) => {
    const look = buddyLook(u, isMe, mySkin, today)
    return (
      <div className="flex min-w-0 flex-1 flex-col items-center text-center">
        <span className="grid h-[76px] w-[76px] place-items-center rounded-full bg-sand">
          <span className={`block ${isMe ? '' : '-scale-x-100'}`}>
            <Buddy size={72} stage={look.stage} skin={look.skin} mood={mood(u.user_id, look.mood)} />
          </span>
        </span>
        <div className="mt-1.5 w-full truncate text-sm font-semibold">{isMe ? 'Du' : shortName(u.display_name)}</div>
        <BigNum value={Math.round(pts)} unit="P" size="lg" className="mt-0.5" />
        <div className="tabular mt-1 text-[12px] text-cocoa-muted">
          {s.sessions} {s.sessions === 1 ? 'Training' : 'Trainings'}
        </div>
      </div>
    )
  }

  return (
    <section style={style} className="flex flex-col">
      <button
        type="button"
        className="card press flex w-full flex-1 flex-col text-left"
        onClick={() => setOpen(true)}
        aria-label={`Wochen-Duell: ${headline}. Details öffnen`}
      >
        <Label>Wochen-Duell</Label>
        <h3 className="mt-1 w-full truncate text-[20px] font-bold tracking-[-0.02em]">{headline}</h3>

        <div className="mt-4 flex w-full items-start gap-2">
          {side(me, meScore, myPts, true)}
          <div className="flex flex-col items-center gap-1.5 pt-7">
            <span className="text-xs font-bold uppercase tracking-widest text-cocoa-muted">vs</span>
            {more > 0 && (
              <span className="tabular rounded-[8px] bg-sand px-2 py-0.5 text-[11px] font-semibold text-cocoa-light">
                +{more}
              </span>
            )}
          </div>
          {side(opp, oppScore, oppPts, false)}
        </div>

        {/* Verhältnis: du (links, Akzent) vs. Gegner:in (rechts) */}
        <div className="mt-4 flex h-2.5 w-full gap-1" aria-hidden>
          <div
            className={`anim-grow-x h-full rounded-full ${pair > 0 ? 'bg-brand' : 'bg-sand'}`}
            style={{ width: `${myShare}%` }}
          />
          <div className={`h-full flex-1 rounded-full ${pair > 0 ? 'bg-cocoa/25' : 'bg-sand'}`} />
        </div>

        <div className="mt-auto flex w-full items-center justify-between pt-3 text-[13px] text-cocoa-light">
          <span className="truncate">{more > 0 ? `Gegen die Spitze · ${oppName}` : `Du vs. ${oppName}`}</span>
          <span className="flex shrink-0 items-center gap-0.5 font-semibold text-cocoa">
            Details
            <ChevronRight size={14} />
          </span>
        </div>
      </button>

      {open && (
        <DuelSheet
          people={people}
          meId={meId}
          standings={standings}
          includeProtein={includeProtein}
          onClose={() => setOpen(false)}
        />
      )}
    </section>
  )
}

/** Aufschlüsselung aller Teilnehmer + „So zählt's". */
function DuelSheet({
  people,
  meId,
  standings,
  includeProtein,
  onClose,
}: {
  people: Person[]
  meId: string
  standings: DuelStandings
  includeProtein: boolean
  onClose: () => void
}) {
  const mySkin = useBuddySkin()
  const byId = new Map(people.map((u) => [u.user_id, u]))
  const ranked = [...standings.scores].sort((a, b) => b.total - a.total)
  const rules = [
    { Icon: Dumbbell, pts: `${DUEL_POINTS.training} P`, text: 'pro Training diese Woche' },
    { Icon: Target, pts: `+${DUEL_POINTS.goal} P`, text: `Bonus ab ${WEEKLY_GOAL} Trainings` },
    ...(includeProtein
      ? [{ Icon: Drumstick, pts: `${DUEL_POINTS.protein} P`, text: 'pro Tag mit erreichtem Eiweiß-Ziel' }]
      : []),
  ]

  return (
    <PremiumSheet title="Wochen-Duell" subtitle="Mo–So · startet jeden Montag neu" onClose={onClose}>
      <ol className="divide-y divide-sand-dark/40 overflow-hidden rounded-[24px] bg-cream">
        {ranked.map((s, i) => {
          const u = byId.get(s.user_id)
          if (!u) return null
          const isMe = s.user_id === meId
          const parts = [
            `${s.sessions}× Training`,
            ...(s.goal ? [`+${s.goal} Ziel`] : []),
            ...(includeProtein && s.proteinDays ? [`${s.proteinDays} Eiweiß-Tage`] : []),
          ]
          return (
            <li
              key={s.user_id}
              className="anim-rise flex min-h-[60px] items-center gap-3 px-4 py-2.5"
              style={{ animationDelay: `${i * 50}ms` }}
            >
              <span
                className={`tabular w-4 text-center text-sm font-bold ${i === 0 ? 'text-brand' : 'text-cocoa-muted'}`}
              >
                {i + 1}
              </span>
              <Avatar buddy={buddyLook(u, isMe, mySkin)} name={u.display_name} size={38} />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[15px] font-semibold">
                  {isMe ? 'Du' : shortName(u.display_name)}
                </span>
                <span className="tabular block truncate text-xs text-cocoa-light">{parts.join(' · ')}</span>
              </span>
              <BigNum value={s.total} unit="P" size="sm" />
            </li>
          )
        })}
      </ol>

      <section className="space-y-2">
        <Label className="px-1">So zählt’s</Label>
        <ul className="divide-y divide-sand-dark/40 overflow-hidden rounded-[24px] bg-cream">
          {rules.map(({ Icon, pts, text }) => (
            <li key={text} className="flex min-h-[52px] items-center gap-3 px-4 py-2.5 text-sm">
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-[14px] bg-sand">
                <Icon size={16} />
              </span>
              <span className="tabular w-12 shrink-0 font-bold">{pts}</span>
              <span className="min-w-0 text-cocoa-light">{text}</span>
            </li>
          ))}
        </ul>
        <p className="px-1 text-xs text-cocoa-muted">Geteilt werden nur Summen.</p>
      </section>
    </PremiumSheet>
  )
}
