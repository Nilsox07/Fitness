import { useEffect, useState } from 'react'
import { ShareImageSheet } from './ShareImageSheet'
import type { BuddyMood } from '../../lib/buddyMood'
import type { ShareCard } from '../../lib/shareCard'

export interface ShareRequest {
  title?: string
  card: ShareCard
  filename: string
  mood?: BuddyMood
  kind?: string
}

const EVENT = 'app-share-image'

/** Teilen-Sheet von überall öffnen (z. B. aus einem Buddy-Moment). Braucht den `ShareHost` in App.tsx. */
export function openShareImage(r: ShareRequest) {
  window.dispatchEvent(new CustomEvent<ShareRequest>(EVENT, { detail: r }))
}

/** Einmal in App.tsx mounten. */
export function ShareHost() {
  const [req, setReq] = useState<ShareRequest | null>(null)
  useEffect(() => {
    const on = (e: Event) => setReq((e as CustomEvent<ShareRequest>).detail)
    window.addEventListener(EVENT, on)
    return () => window.removeEventListener(EVENT, on)
  }, [])
  if (!req) return null
  return (
    <ShareImageSheet
      title={req.title}
      card={req.card}
      filename={req.filename}
      mood={req.mood}
      kind={req.kind}
      onClose={() => setReq(null)}
    />
  )
}
