import type { CSSProperties } from 'react'
import { X } from 'lucide-react'
import { MyBuddy } from './MyBuddy'
import { openBuddySheet } from './BuddySheet'
import { PlusBadge } from '../premium/PlusBadge'
import { splitHeadline } from '../../lib/headline'
import type { HeroBuddyData } from '../home/HeroBuddy'

/** Kernaussage und Unterzeile: ohne eigene Unterzeile wird der Spruch am ersten Satz geteilt. */
function parts(b: HeroBuddyData): { head: string; sub: string } {
  if (b.sub != null) return { head: b.line, sub: b.sub }
  const { head, rest } = splitHeadline(b.line, 48)
  return { head, sub: rest ? rest[0].toUpperCase() + rest.slice(1) : '' }
}

/**
 * Buddy-Hinweis (gleich auf allen Seiten): Buddy spricht in einer Sprechblase – fette Kernaussage,
 * Unterzeile mit dem Vorschlag, darunter der Knopf für die Handlung; „×“ blendet ihn für heute aus.
 * Antippen des Texts öffnet Buddy (mit KI-Frage) – verstehen muss man den Hinweis ohne.
 * Hebt sich durch Form (Blase mit Spitze zu Buddy) und einen weichen Schatten ab, nicht durch Farbe.
 */
export function BuddyBubble({ buddy, style }: { buddy: HeroBuddyData; style?: CSSProperties }) {
  const { head, sub } = parts(buddy)
  const open = buddy.onLine ?? (() => openBuddySheet())
  return (
    <section aria-label="Buddy-Hinweis" className="flex items-end gap-2" style={style}>
      <button type="button" onClick={() => openBuddySheet()} aria-label="Buddy öffnen" className="press -mb-1 shrink-0">
        <MyBuddy size={54} mood={buddy.mood} />
      </button>
      <div className="anim-bubble relative min-w-0 flex-1 origin-bottom-left rounded-[24px] rounded-bl-[8px] bg-cream p-4 shadow-[0_12px_28px_-18px_rgb(0_0_0/0.45)] ring-1 ring-black/[0.03] dark:shadow-none dark:ring-white/[0.08]">
        <button type="button" onClick={open} className={`block w-full text-left ${buddy.onLater ? 'pr-6' : ''}`}>
          <span className="block text-[16px] font-bold leading-snug tracking-[-0.01em]">{head}</span>
          {sub && <span className="mt-0.5 block text-[14px] leading-snug text-cocoa-light">{sub}</span>}
        </button>
        {buddy.action && (
          <button
            type="button"
            onClick={buddy.action.run}
            className="press mt-3 flex h-10 items-center gap-1.5 rounded-[12px] bg-cocoa px-4 text-[14px] font-semibold text-bg"
          >
            {buddy.action.label}
            {buddy.action.plus && <PlusBadge />}
          </button>
        )}
        {buddy.onLater && (
          <button
            type="button"
            onClick={buddy.onLater}
            aria-label="Für heute ausblenden"
            className="absolute right-2 top-2 grid h-8 w-8 place-items-center rounded-full text-cocoa-muted active:bg-sand"
          >
            <X size={16} />
          </button>
        )}
      </div>
    </section>
  )
}
