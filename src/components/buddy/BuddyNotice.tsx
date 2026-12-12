import { useEffect, useRef, useState, type PointerEvent as RPointerEvent } from 'react'
import { createPortal } from 'react-dom'
import { MyBuddy } from './MyBuddy'
import type { Tip } from '../../lib/buddyTips'

/** Wie lange die Mitteilung steht, bevor sie von selbst verschwindet */
export const NOTICE_MS = 8000
const SPRING = 'cubic-bezier(0.2, 0.9, 0.25, 1.12)'
const OUT = 'cubic-bezier(0.4, 0, 1, 1)'

type Leave = 'up' | 'left' | 'right'

const reduced = () => {
  try {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches
  } catch {
    return false
  }
}

/**
 * Buddys Hinweis als Mitteilung von oben (wie bei Android): gleitet federnd herein, lässt sich nach oben
 * oder zur Seite wegwischen und verschwindet sonst nach ein paar Sekunden von selbst (Zeitleiste unten,
 * hält beim Berühren an). Dunkle Karte auf dem grauen Grund, Akzent nur am Knopf.
 */
export function BuddyNotice({
  tip,
  onDone,
  onAction,
  onLater,
  onOpen,
}: {
  tip: Tip
  /** Nach dem Ausblenden (Animation fertig) */
  onDone: () => void
  onAction: (to: string) => void
  /** „Später“: für heute ausblenden */
  onLater: () => void
  /** Antippen des Texts: Buddy mit passender Frage öffnen */
  onOpen: () => void
}) {
  const [phase, setPhase] = useState<'enter' | 'shown' | Leave>('enter')
  const [drag, setDrag] = useState<{ x: number; y: number } | null>(null)
  const [paused, setPaused] = useState(false)
  const start = useRef<{ x: number; y: number; t: number; moved: boolean } | null>(null)
  const after = useRef<() => void>(() => {})
  const calm = reduced()

  // Herein-Animation im nächsten Frame starten
  useEffect(() => {
    const id = requestAnimationFrame(() => setPhase('shown'))
    return () => cancelAnimationFrame(id)
  }, [])

  // Von selbst verschwinden (pausiert, solange der Finger drauf ist)
  const leftMs = useRef(NOTICE_MS)
  const since = useRef(0)
  useEffect(() => {
    if (phase !== 'shown' || paused) return
    since.current = Date.now()
    const id = window.setTimeout(() => leave('up'), leftMs.current)
    return () => {
      window.clearTimeout(id)
      leftMs.current = Math.max(800, leftMs.current - (Date.now() - since.current))
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, paused])

  function leave(dir: Leave, then: () => void = () => {}) {
    if (phase === 'up' || phase === 'left' || phase === 'right') return
    after.current = then
    setDrag(null)
    setPhase(dir)
    window.setTimeout(
      () => {
        onDone()
        after.current()
      },
      calm ? 120 : 280,
    )
  }

  function down(e: RPointerEvent) {
    if ((e.target as HTMLElement).closest('[data-notice-btn]')) return
    start.current = { x: e.clientX, y: e.clientY, t: Date.now(), moved: false }
    setPaused(true)
    ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
  }
  function move(e: RPointerEvent) {
    const s = start.current
    if (!s) return
    const dx = e.clientX - s.x
    const dy = e.clientY - s.y
    if (!s.moved && Math.hypot(dx, dy) < 6) return
    s.moved = true
    // Nach unten nur mit Widerstand, nach oben / zur Seite folgt die Karte dem Finger
    if (Math.abs(dx) > Math.abs(dy)) setDrag({ x: dx, y: 0 })
    else setDrag({ x: 0, y: dy < 0 ? dy : dy * 0.2 })
  }
  function up(e: RPointerEvent) {
    const s = start.current
    start.current = null
    setPaused(false)
    if (!s) return
    if (!s.moved) {
      setDrag(null)
      onOpen()
      leave('up')
      return
    }
    const dx = e.clientX - s.x
    const dy = e.clientY - s.y
    const fast = Date.now() - s.t < 250
    if (Math.abs(dx) > Math.abs(dy) && (Math.abs(dx) > 90 || (fast && Math.abs(dx) > 30)))
      leave(dx > 0 ? 'right' : 'left')
    else if (dy < -36 || (fast && dy < -12)) leave('up')
    else setDrag(null)
  }

  // Position je Phase
  const w = typeof window !== 'undefined' ? window.innerWidth : 400
  let transform = 'translate3d(0,0,0)'
  let opacity = 1
  let transition = `transform 460ms ${SPRING}, opacity 220ms ease-out`
  if (phase === 'enter') {
    transform = calm ? 'translate3d(0,0,0)' : 'translate3d(0,-130%,0) scale(0.96)'
    opacity = calm ? 0 : 1
  } else if (phase === 'up') {
    transform = calm ? 'translate3d(0,0,0)' : `translate3d(0,-140%,0) scale(0.96)`
    opacity = calm ? 0 : 0.6
    transition = `transform 280ms ${OUT}, opacity 280ms ${OUT}`
  } else if (phase === 'left' || phase === 'right') {
    const x = (phase === 'left' ? -1 : 1) * (w + 40) + (drag?.x ?? 0)
    transform = calm ? 'translate3d(0,0,0)' : `translate3d(${x}px,0,0) rotate(${phase === 'left' ? -6 : 6}deg)`
    opacity = 0
    transition = `transform 280ms ${OUT}, opacity 280ms ${OUT}`
  } else if (drag) {
    transform = `translate3d(${drag.x}px,${drag.y}px,0) rotate(${drag.x / 40}deg)`
    opacity = 1 - Math.min(0.5, Math.abs(drag.x) / (w * 1.2))
    transition = 'none'
  }

  return createPortal(
    <div
      className="pointer-events-none fixed inset-x-0 top-0 z-[45] px-3"
      style={{ paddingTop: 'calc(env(safe-area-inset-top) + 8px)' }}
    >
      <div
        role="status"
        aria-live="polite"
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={() => {
          start.current = null
          setPaused(false)
          setDrag(null)
        }}
        className="ink pointer-events-auto mx-auto max-w-md touch-none select-none rounded-[24px] bg-cocoa p-4 text-bg shadow-[0_20px_44px_-14px_rgb(0_0_0/0.6)] dark:text-cocoa dark:ring-1 dark:ring-white/[0.12]"
        style={{ transform, opacity, transition, willChange: 'transform' }}
      >
        <div className="flex items-start gap-3">
          <span className="grid h-12 w-12 shrink-0 place-items-center overflow-hidden rounded-[16px] bg-white/[0.1]">
            <MyBuddy size={42} mood={tip.mood} />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-bg/50 dark:text-cocoa-muted">
              Buddy · jetzt
            </p>
            <p className="mt-0.5 text-[16px] font-bold leading-snug">{tip.text}</p>
            {tip.sub && <p className="text-[14px] leading-snug text-bg/65 dark:text-cocoa-light">{tip.sub}</p>}
          </div>
        </div>
        <div className="mt-3 flex gap-2">
          {tip.action && (
            <button
              type="button"
              data-notice-btn
              onClick={() => {
                const to = tip.action!.to
                leave('up', () => onAction(to))
              }}
              className="press flex h-10 flex-1 items-center justify-center rounded-[12px] bg-brand text-[14px] font-semibold text-on-brand"
            >
              {tip.action.label}
            </button>
          )}
          <button
            type="button"
            data-notice-btn
            onClick={() => {
              onLater()
              leave('up')
            }}
            className="press flex h-10 flex-1 items-center justify-center rounded-[12px] bg-white/[0.1] text-[14px] font-semibold"
          >
            Später
          </button>
        </div>
        {/* Zeitleiste: läuft ab, bis die Mitteilung von selbst verschwindet */}
        <div className="mt-3 h-1 overflow-hidden rounded-full bg-white/[0.12]">
          <div
            className={`h-full rounded-full bg-white/50 ${phase === 'enter' ? '' : 'anim-notice-timer'}`}
            style={{ animationDuration: `${NOTICE_MS}ms`, animationPlayState: paused ? 'paused' : 'running' }}
          />
        </div>
      </div>
    </div>,
    document.body,
  )
}
