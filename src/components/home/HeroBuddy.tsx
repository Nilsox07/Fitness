import { createContext, useContext, type CSSProperties, type ReactNode } from 'react'
import { MessageCircle } from 'lucide-react'
import { Buddy, type BuddyMood } from '../buddy/Buddy'
import { openBuddySheet } from '../buddy/BuddySheet'

export interface HeroBuddyData {
  mood: BuddyMood
  line: string
  stage: number
  skin: string
  /** Sprechblase antippbar (z. B. „Frag Buddy“ oder passende Aktion) */
  onLine?: () => void
}

/** Innerhalb einer Karte mit Buddy-Pille: der alte Spruch in der Karte entfällt. */
const InPill = createContext(false)

/**
 * Buddy als Glas-Pille über der Karte (Design D): Gesicht, Spruch, Chat-Knopf.
 * Ohne `buddy` wird nur `children` gerendert.
 */
export function HeroWithBuddy({ buddy, children }: { buddy?: HeroBuddyData; children: ReactNode }) {
  if (!buddy) return <>{children}</>
  return (
    <div className="space-y-3">
      <BuddyPill buddy={buddy} />
      <InPill.Provider value={true}>{children}</InPill.Provider>
    </div>
  )
}

/** Glas-Pille: Buddy-Gesicht · Spruch (antippbar) · Chat. */
export function BuddyPill({ buddy, style }: { buddy: HeroBuddyData; style?: CSSProperties }) {
  return (
    <div className="glass flex items-center gap-3 rounded-[999px] py-2 pl-2 pr-2.5" style={style}>
      <button
        type="button"
        onClick={() => openBuddySheet()}
        aria-label="Buddy öffnen"
        className="anim-float grid h-12 w-12 shrink-0 place-items-center overflow-visible"
      >
        <Buddy size={52} mood={buddy.mood} stage={buddy.stage} skin={buddy.skin} title="Buddy" />
      </button>
      <button
        type="button"
        onClick={buddy.onLine ?? (() => openBuddySheet())}
        className="line-clamp-2 min-w-0 flex-1 text-left text-[13.5px] font-medium leading-snug text-cocoa"
        style={{ animation: 'review-rise .5s .15s both' }}
      >
        {buddy.line}
      </button>
      <button
        type="button"
        onClick={() => openBuddySheet()}
        aria-label="Mit Buddy schreiben"
        className="glass grid h-9 w-9 shrink-0 place-items-center rounded-full text-cocoa"
      >
        <MessageCircle size={16} />
      </button>
    </div>
  )
}

/**
 * Buddys Spruch als kleine Sprechblase oben in der Hero-Karte (zeigt nach rechts
 * oben zu Buddy). `tone`: 'dark' = auf der dunklen Karte, 'light' = auf heller Karte.
 */
export function BuddyLine({
  line,
  tone,
  onClick,
  long = false,
}: {
  line: string
  tone: 'dark' | 'light'
  onClick?: () => void
  /** etwas mehr Platz (3 statt 2 Zeilen) */
  long?: boolean
}) {
  // In Karten mit Buddy-Pille steht der Spruch schon oben in der Pille
  const inPill = useContext(InPill)
  if (inPill) return null
  // Buddys Spruch ist die Überschrift der Karte: groß, fett, kurz – keine graue Sprechblase mit Fließtext
  const color = tone === 'dark' ? 'text-bg dark:text-cocoa' : 'text-cocoa'
  const cls = `mb-3 mr-[5.5rem] ${long ? 'line-clamp-3' : 'line-clamp-2'} text-left text-[17px] font-bold leading-snug tracking-tight ${color}`
  if (onClick)
    return (
      <button type="button" onClick={onClick} className={`${cls} block transition active:opacity-70`}>
        {line}
        <span aria-hidden className="ml-1 opacity-50">
          ›
        </span>
      </button>
    )
  return <p className={cls}>{line}</p>
}
