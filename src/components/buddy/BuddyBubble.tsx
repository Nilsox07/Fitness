import type { CSSProperties } from 'react'
import { MyBuddy } from './MyBuddy'
import { openBuddySheet } from './BuddySheet'
import type { HeroBuddyData } from '../home/HeroBuddy'

/** Buddy mit Sprechblase (gleich auf allen Tabs): Tippen auf den Spruch = passende Aktion, auf Buddy = Buddy. */
export function BuddyBubble({ buddy, style }: { buddy: HeroBuddyData; style?: CSSProperties }) {
  return (
    <div className="flex items-end gap-2.5" style={style}>
      <button type="button" onClick={() => openBuddySheet()} aria-label="Buddy öffnen" className="press -mb-1 shrink-0">
        <MyBuddy size={48} mood={buddy.mood} />
      </button>
      <button
        type="button"
        onClick={buddy.onLine ?? (() => openBuddySheet())}
        className="press anim-bubble min-w-0 flex-1 rounded-[22px] rounded-bl-md bg-cream px-4 py-3 text-left text-[15px] font-medium leading-snug"
      >
        {buddy.line}
      </button>
    </div>
  )
}
