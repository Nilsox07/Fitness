import { useEffect } from 'react'
import { Bell, X } from 'lucide-react'
import { PremiumSheet } from '../ui/PremiumSheet'
import { markInboxSeen, useInbox, type InboxItem } from '../../hooks/useInbox'
import { useDismissPoke, useSendPoke } from '../../hooks/useSocial'
import { useBuddySkin } from '../buddy/useBuddy'
import { Avatar } from './Avatar'
import { buddyLook, firstName, timeAgo, type Person } from './format'

function line(x: InboxItem): { text: string; quote?: string } {
  switch (x.type) {
    case 'poke':
      return { text: 'hat dich angestupst', quote: x.text ?? undefined }
    case 'kudos':
      return { text: 'hat dir Kudos gegeben 👏' }
    case 'comment':
      return { text: `hat kommentiert${x.activity ? `: „${x.activity}"` : ''}`, quote: x.text }
    case 'reaction':
      return { text: `hat mit ${x.emoji} reagiert${x.activity ? ` auf „${x.activity}"` : ''}` }
  }
}

/** Nachrichten-Glocke: Anstupser, Kudos, Kommentare und Reaktionen an einem Ort. */
export function InboxSheet({ people, today, onClose }: { people: Person[]; today: string; onClose: () => void }) {
  const { items, seen } = useInbox()
  const dismiss = useDismissPoke()
  const sendPoke = useSendPoke()
  const mySkin = useBuddySkin()
  const byId = new Map(people.map((p) => [p.user_id, p]))

  // Beim Schließen gilt alles als gelesen (beim Öffnen noch „neu" markiert zeigen).
  useEffect(() => () => markInboxSeen(), [])

  const fresh = items.filter((x) => x.at > seen).length

  return (
    <PremiumSheet
      title="Nachrichten"
      subtitle={items.length ? (fresh ? `${fresh} neu · letzte 14 Tage` : 'Letzte 14 Tage') : undefined}
      onClose={onClose}
      bodyClassName="space-y-3"
    >
      {items.length === 0 && (
        <div className="card flex flex-col items-center gap-2 py-8 text-center">
          <span className="grid h-12 w-12 place-items-center rounded-full bg-sand text-cocoa">
            <Bell size={20} />
          </span>
          <p className="text-[15px] font-semibold">Noch nichts Neues</p>
          <p className="text-sm text-cocoa-light">Anstupser, Kommentare und Reaktionen landen hier.</p>
        </div>
      )}
      {items.length > 0 && (
        <ul className="divide-y divide-sand-dark/40 overflow-hidden rounded-[24px] bg-cream">
          {items.map((x, i) => {
            const p = byId.get(x.from)
            const { text, quote } = line(x)
            const isNew = x.at > seen
            return (
              <li
                key={x.key}
                className="anim-rise flex items-start gap-3 px-4 py-3"
                style={{ animationDelay: `${Math.min(i, 8) * 40}ms` }}
              >
                <span className="relative shrink-0">
                  <Avatar name={p?.display_name} buddy={p ? buddyLook(p, false, mySkin, today) : undefined} size={38} />
                  {isNew && (
                    <span
                      className="absolute -right-0.5 -top-0.5 h-3 w-3 rounded-full bg-brand ring-2 ring-cream"
                      aria-label="neu"
                    />
                  )}
                </span>
                <div className="min-w-0 flex-1 text-sm">
                  <div className="leading-snug">
                    <span className="font-semibold">{firstName(p)}</span>{' '}
                    <span className="text-cocoa-light">{text}</span>
                  </div>
                  {quote && (
                    <div className="mt-1.5 w-fit max-w-full rounded-2xl rounded-tl-md bg-sand px-3 py-1.5">{quote}</div>
                  )}
                  <div className="mt-1.5 flex items-center gap-3 text-xs text-cocoa-muted">
                    {timeAgo(x.at)}
                    {x.type === 'poke' && (
                      <button
                        className="-my-2 py-2 font-semibold text-cocoa"
                        onClick={() => {
                          sendPoke.mutate({ toUser: x.from, text: '👋 Zurück angestupst!' })
                          dismiss.mutate(x.id)
                        }}
                      >
                        👋 Zurückstupsen
                      </button>
                    )}
                  </div>
                </div>
                {x.type === 'poke' && (
                  <button
                    className="-mr-2 -mt-1 grid h-10 w-10 shrink-0 place-items-center rounded-full text-cocoa-muted active:bg-sand"
                    onClick={() => dismiss.mutate(x.id)}
                    aria-label="Erledigt"
                  >
                    <X size={16} />
                  </button>
                )}
              </li>
            )
          })}
        </ul>
      )}
    </PremiumSheet>
  )
}
