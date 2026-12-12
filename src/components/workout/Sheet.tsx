import type { ReactNode } from 'react'
import { PremiumSheet } from '../ui/PremiumSheet'

/**
 * Einfaches Bottom-Sheet (F2): gleicher Rahmen wie `PremiumSheet` – grauer Grund, Griff, runder
 * Schließen-Knopf –, der Inhalt steht in einer weißen Karte. So sehen alle Sheets gleich aus,
 * auch wenn der Inhalt für eine weiße Fläche gebaut ist (Eingabefelder, `bg-sand`-Chips).
 * Optional: Unterzeile und eine feste Hauptaktion unten (`footer`).
 * Per Portal in <body>, Escape, Tipp außerhalb und die Android-Zurück-Taste schließen.
 */
export function Sheet({
  title,
  subtitle,
  footer,
  onClose,
  children,
}: {
  title: string
  subtitle?: ReactNode
  footer?: ReactNode
  onClose: () => void
  children: ReactNode
}) {
  return (
    <PremiumSheet title={title} subtitle={subtitle} footer={footer} onClose={onClose} bodyClassName="">
      <div className="card space-y-3">{children}</div>
    </PremiumSheet>
  )
}
