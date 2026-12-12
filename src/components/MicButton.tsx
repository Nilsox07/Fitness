import { useState } from 'react'
import { Mic } from 'lucide-react'
import { speechAvailable } from '../lib/speech'
import { VoiceSheet } from './VoiceSheet'

/** Spracheingabe verfügbar? */
export const speechSupported: boolean = speechAvailable

/** Diktier-Knopf: öffnet das eigene Sprach-Fenster mit Live-Text und gibt den Text zurück. */
export function MicButton({
  onResult,
  variant = 'default',
  prompt,
}: {
  onResult: (text: string) => void
  /** round = kleiner runder Knopf, z. B. innerhalb einer Chat-Eingabe */
  variant?: 'default' | 'round'
  /** Hinweis im Fenster, solange noch nichts gesagt wurde */
  prompt?: string
}) {
  const [open, setOpen] = useState(false)
  if (!speechAvailable) return null

  const shape =
    variant === 'round'
      ? 'h-9 w-9 self-center rounded-full text-cocoa-light hover:bg-sand'
      : 'min-h-[2.75rem] w-11 self-stretch rounded-full bg-sand text-cocoa-light hover:bg-sand-dark/60'

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Spracheingabe"
        title="Diktieren"
        className={`relative grid shrink-0 place-items-center transition-colors duration-200 active:scale-95 ${shape}`}
      >
        <Mic size={18} />
      </button>
      {open && <VoiceSheet prompt={prompt} onResult={onResult} onClose={() => setOpen(false)} />}
    </>
  )
}
