import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Check, Loader2, Mic, RotateCcw, X } from 'lucide-react'
import { startSpeech, type SpeechSession } from '../lib/speech'
import { useBackClose } from '../lib/backStack'
import { haptic } from '../lib/native'

const BARS = 28
/** feste Form der Welle: Mitte höher, Ränder flacher */
const SHAPE = Array.from({ length: BARS }, (_, i) => 0.35 + 0.65 * Math.sin((Math.PI * (i + 0.5)) / BARS))

type Phase = 'listening' | 'processing' | 'done' | 'error'

/**
 * Eigenes Fenster für die Spracheingabe: Welle nach Lautstärke, Text erscheint live,
 * „Fertig“ übernimmt. Ersetzt den Google-Dialog.
 */
export function VoiceSheet({
  prompt = 'Sprich einfach los',
  onResult,
  onClose,
}: {
  prompt?: string
  onResult: (text: string) => void
  onClose: () => void
}) {
  const [text, setText] = useState('')
  const [phase, setPhase] = useState<Phase>('listening')
  const [error, setError] = useState<string | null>(null)
  const [level, setLevel] = useState(0)
  const [attempt, setAttempt] = useState(0)
  const session = useRef<SpeechSession | null>(null)
  const resultRef = useRef(onResult)
  resultRef.current = onResult
  const closeRef = useRef(onClose)
  closeRef.current = onClose

  useBackClose(() => cancel())

  useEffect(() => {
    let alive = true
    setText('')
    setError(null)
    setPhase('listening')
    void haptic('light')
    startSpeech({
      onPartial: (t) => alive && setText(t),
      onLevel: (l) => alive && setLevel(l),
      onState: (s) => alive && s === 'processing' && setPhase('processing'),
      onFinal: (t) => {
        if (!alive) return
        setText(t)
        setPhase('done')
        setLevel(0)
        void haptic('success')
        setTimeout(() => {
          if (!alive) return
          resultRef.current(t)
          closeRef.current()
        }, 450)
      },
      onError: (m) => {
        if (!alive) return
        setError(m)
        setPhase('error')
        setLevel(0)
      },
    })
      .then((s) => {
        if (alive) session.current = s
        else s.cancel()
      })
      .catch(() => {
        if (!alive) return
        setError('Spracherkennung ließ sich nicht starten.')
        setPhase('error')
      })
    return () => {
      alive = false
      session.current?.cancel()
      session.current = null
    }
  }, [attempt])

  function cancel() {
    session.current?.cancel()
    session.current = null
    onClose()
  }

  function finish() {
    if (phase !== 'listening') return
    setPhase('processing')
    session.current?.stop()
  }

  const active = phase === 'listening'

  return createPortal(
    <div className="fixed inset-0 z-[80] flex flex-col justify-end" role="dialog" aria-label="Spracheingabe">
      <button className="anim-fade absolute inset-0 bg-black/45" aria-label="Schließen" onClick={cancel} />
      <div className="anim-sheet relative mx-auto w-full max-w-md rounded-t-[30px] bg-bg px-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] pt-3">
        <div className="mx-auto mb-4 h-1 w-10 rounded-full bg-cocoa/15" aria-hidden />
        <div className="flex items-center justify-between">
          <p className="flex items-center gap-2 text-[13px] font-semibold uppercase tracking-[0.08em] text-cocoa-light">
            <span className={`h-2 w-2 rounded-full ${active ? 'animate-pulse bg-brand' : 'bg-cocoa-muted'}`} />
            {phase === 'error' ? 'Spracheingabe' : phase === 'listening' ? 'Hört zu' : 'Fertig gleich'}
          </p>
          <button
            className="grid h-11 w-11 place-items-center rounded-full bg-cream text-cocoa transition active:scale-90"
            onClick={cancel}
            aria-label="Abbrechen"
          >
            <X size={19} />
          </button>
        </div>

        {/* Live-Text */}
        <div className="mt-3 min-h-[112px]" aria-live="polite">
          {phase === 'error' ? (
            <p className="text-[22px] font-semibold leading-snug tracking-[-0.02em] text-cocoa">{error}</p>
          ) : text ? (
            <p className="text-[26px] font-semibold leading-[1.2] tracking-[-0.025em] text-cocoa">
              {text}
              {active && (
                <span className="ml-0.5 inline-block h-[0.9em] w-[3px] animate-pulse rounded-full bg-brand align-[-0.1em]" />
              )}
            </p>
          ) : (
            <p className="text-[26px] font-semibold leading-[1.2] tracking-[-0.025em] text-cocoa-muted">{prompt}…</p>
          )}
        </div>

        {/* Welle */}
        <div className="mt-4 flex h-16 items-center justify-center gap-[3px] rounded-[22px] bg-cream px-4" aria-hidden>
          {SHAPE.map((s, i) => {
            const wobble = 0.55 + 0.45 * Math.sin(i * 1.7 + level * 9)
            const h = active ? Math.max(0.08, Math.min(1, s * (0.12 + level * 1.1) * wobble)) : 0.08
            return (
              <span
                key={i}
                className={`w-[5px] rounded-full transition-[height] duration-150 ease-out ${
                  active ? 'bg-cocoa' : phase === 'done' ? 'bg-brand' : 'bg-sand-dark'
                }`}
                style={{ height: `${Math.round(h * 48)}px` }}
              />
            )
          })}
        </div>

        <div className="mt-4 grid grid-cols-[auto_1fr] gap-2">
          {phase === 'error' ? (
            <>
              <button className="btn-ghost h-[54px] px-5" onClick={cancel}>
                Schließen
              </button>
              <button className="btn-primary h-[54px] gap-2 text-base" onClick={() => setAttempt((a) => a + 1)}>
                <RotateCcw size={17} /> Nochmal
              </button>
            </>
          ) : (
            <>
              <span className="grid h-[54px] w-[54px] place-items-center rounded-full bg-cream text-cocoa">
                <Mic size={20} className={active ? 'text-brand' : ''} />
              </span>
              <button className="btn-primary h-[54px] gap-2 text-base" onClick={finish} disabled={!active || !text}>
                {phase === 'done' ? (
                  <>
                    <Check size={18} strokeWidth={3} className="anim-check" /> Übernommen
                  </>
                ) : phase === 'processing' ? (
                  <>
                    <Loader2 size={18} className="animate-spin" /> Moment…
                  </>
                ) : (
                  <>
                    <Check size={18} strokeWidth={2.6} /> Fertig
                  </>
                )}
              </button>
            </>
          )}
        </div>
      </div>
    </div>,
    document.body,
  )
}
