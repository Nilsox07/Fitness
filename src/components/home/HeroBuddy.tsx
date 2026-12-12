import type { ReactNode } from 'react'
import type { BuddyMood } from '../buddy/Buddy'

export interface HeroBuddyData {
  mood: BuddyMood
  /** Kernaussage (fett, kurz) */
  line: string
  /** Unterzeile mit dem konkreten Vorschlag */
  sub?: string
  stage: number
  skin: string
  /** Hinweis antippbar (Buddy mit passender KI-Frage öffnen) */
  onLine?: () => void
  /** Knopf für die Handlung (z. B. „Starten“, „Eintragen“) */
  action?: { label: string; run: () => void; plus?: boolean }
  /** „Später“: Hinweis für heute ausblenden */
  onLater?: () => void
  /** true = Seiten-Tipp (passt zur Seite), false = allgemeiner Spruch */
  fromTip?: boolean
}

/**
 * Hero-Karte (früher mit Buddy-Sprechblase darunter). Buddys Hinweise erscheinen jetzt als kurzes Popup
 * über dem Buddy-Knopf (BuddyCorner) – nicht mehr fest in der Seite. `buddy` bleibt für alte Aufrufer.
 */
export function HeroWithBuddy({ buddy, children }: { buddy?: HeroBuddyData; children: ReactNode }) {
  void buddy
  return <>{children}</>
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
  // F2: der Spruch steht in der Sprechblase unter der Karte (HeroWithBuddy)
  void line
  void tone
  void onClick
  void long
  return null
}
