import type { CSSProperties } from 'react'
import { BigNum, Label } from '../ui/f2'
import { useBuddySkin } from '../buddy/useBuddy'
import { useCountUp } from '../food/useCountUp'
import { shortName, type ProteinRow } from '../community/communityUtils'
import { Avatar } from './Avatar'
import { buddyLook, type Person } from './format'

const MAX_ROWS = 4

/**
 * Eiweiß-Duell als Karussell-Karte: Tage mit erreichtem Eiweiß-Ziel (7 Punkte
 * pro Person), rechts daneben Eiweiß von heute.
 */
export function ProteinDuelHero({
  people,
  meId,
  rows,
  leaderId,
  today,
  daysLeft,
  style,
}: {
  people: Person[]
  meId: string
  /** sortiert (Spitze zuerst) */
  rows: ProteinRow[]
  leaderId: string | null
  today: string
  daysLeft: number
  style?: CSSProperties
}) {
  const mySkin = useBuddySkin()
  const byId = new Map(people.map((u) => [u.user_id, u]))
  const mine = rows.find((r) => r.user_id === meId)
  const myDays = useCountUp(mine?.days ?? 0, 700)
  // Vergangene Tage dieser Woche inkl. heute (für die Punkte-Optik)
  const elapsed = 7 - daysLeft

  // Du bist immer sichtbar, auch wenn du nicht unter den ersten vier bist.
  let shown = rows.slice(0, MAX_ROWS)
  if (mine && !shown.includes(mine)) shown = [...shown.slice(0, MAX_ROWS - 1), mine]
  const more = rows.length - shown.length

  const leader = leaderId ? byId.get(leaderId) : undefined
  const headline = leaderId
    ? leaderId === meId
      ? 'Du liegst vorne'
      : `${shortName(leader?.display_name)} liegt vorne`
    : rows.some((r) => r.days > 0 || r.today > 0)
      ? 'Kopf an Kopf'
      : 'Wer schafft zuerst sein Eiweiß-Ziel?'

  return (
    <section className="card flex flex-col" style={style}>
      <Label>Eiweiß-Duell</Label>
      <div className="mt-1 flex items-end justify-between gap-3">
        <h3 className="min-w-0 text-[20px] font-bold leading-tight tracking-[-0.02em]">{headline}</h3>
        <div className="shrink-0 text-right">
          <BigNum value={Math.round(myDays)} unit="/7" size="lg" />
          <div className="mt-1 text-[12px] text-cocoa-muted">deine Ziel-Tage</div>
        </div>
      </div>

      <ul className="mt-4 space-y-3">
        {shown.map((r) => {
          const u = byId.get(r.user_id)
          if (!u) return null
          const isMe = r.user_id === meId
          return (
            <li key={r.user_id} className="flex items-center gap-3">
              <Avatar buddy={buddyLook(u, isMe, mySkin, today)} name={u.display_name} size={38} />
              <div className="min-w-0 flex-1">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="truncate text-sm font-semibold">{isMe ? 'Du' : shortName(u.display_name)}</span>
                  <span className="tabular shrink-0 text-xs text-cocoa-light">
                    {r.today > 0 ? `${r.today} g heute` : `${r.days} ${r.days === 1 ? 'Tag' : 'Tage'}`}
                  </span>
                </div>
                <div className="mt-1.5 flex gap-1" aria-label={`${r.days} von 7 Tagen`}>
                  {Array.from({ length: 7 }, (_, i) => (
                    <span
                      key={i}
                      className={`h-2.5 flex-1 rounded-full transition-colors duration-500 ${
                        i < r.days ? 'bg-brand' : i < elapsed ? 'bg-sand-dark' : 'bg-sand'
                      }`}
                      style={
                        i < r.days
                          ? { animation: 'check-pop .28s ease-out backwards', animationDelay: `${i * 50}ms` }
                          : undefined
                      }
                    />
                  ))}
                </div>
              </div>
            </li>
          )
        })}
      </ul>

      <p className="mt-auto flex items-center justify-between pt-4 text-xs text-cocoa-muted">
        <span>Ein Punkt = Tag mit Eiweiß-Ziel</span>
        {more > 0 && <span className="tabular font-semibold">+{more} weitere</span>}
      </p>
    </section>
  )
}
