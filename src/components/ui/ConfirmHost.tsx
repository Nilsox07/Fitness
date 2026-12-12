import { useEffect, useState } from 'react'
import { PremiumSheet } from './PremiumSheet'

/** Rückfrage im App-Design statt des System-Dialogs (der auf Android „localhost meldet …“ zeigt). */
export interface ConfirmOptions {
  title: string
  text?: string
  /** Beschriftung der Bestätigung (Standard „OK“) */
  confirm?: string
  /** Löschen & Co.: Bestätigung rot */
  danger?: boolean
}

type Pending = ConfirmOptions & { resolve: (ok: boolean) => void }

const EVENT = 'app-confirm'

/** Fragt nach und liefert true/false. Ohne gemounteten Host: System-Dialog als Rückfall. */
export function askConfirm(o: ConfirmOptions): Promise<boolean> {
  return new Promise((resolve) => {
    const detail: Pending & { accepted?: boolean } = { ...o, resolve }
    window.dispatchEvent(new CustomEvent(EVENT, { detail }))
    if (!detail.accepted) resolve(window.confirm(o.text ? `${o.title}\n\n${o.text}` : o.title))
  })
}

/** Einmal in App.tsx mounten. */
export function ConfirmHost() {
  const [q, setQ] = useState<Pending | null>(null)
  useEffect(() => {
    const on = (e: Event) => {
      const d = (e as CustomEvent<Pending & { accepted?: boolean }>).detail
      d.accepted = true
      setQ((cur) => {
        cur?.resolve(false)
        return d
      })
    }
    window.addEventListener(EVENT, on)
    return () => window.removeEventListener(EVENT, on)
  }, [])
  if (!q) return null
  const done = (ok: boolean) => {
    q.resolve(ok)
    setQ(null)
  }
  return (
    <PremiumSheet
      title={q.title}
      onClose={() => done(false)}
      z="z-[70]"
      footer={
        <div className="grid grid-cols-2 gap-2">
          <button className="btn-ghost h-12 bg-cream" onClick={() => done(false)}>
            Abbrechen
          </button>
          <button
            className={`btn h-12 ${q.danger ? 'bg-red-600 text-white dark:bg-red-500' : 'bg-brand text-on-brand'}`}
            onClick={() => done(true)}
          >
            {q.confirm ?? 'OK'}
          </button>
        </div>
      }
    >
      {q.text && <p className="text-[15px] leading-relaxed text-cocoa-light">{q.text}</p>}
    </PremiumSheet>
  )
}
