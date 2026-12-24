import { useEffect, useRef, useState, type ReactNode } from 'react'

const reducedMotion = () =>
  typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

/** Dauer der Aufklapp-Bewegung (ms) – passt zu `duration-300` unten. */
const MS = 300

/**
 * Weiches Auf- und Zuklappen (Höhe über `grid-template-rows`). Der Inhalt wird erst beim Aufklappen gerendert
 * und nach dem Zuklappen wieder entfernt – lange Listen bleiben schnell. „Bewegung reduzieren“: ohne Animation.
 */
export function Collapse({
  open,
  children,
  className = '',
}: {
  open: boolean
  /** Als Funktion wird der Inhalt erst gebaut, wenn er wirklich zu sehen ist. */
  children: ReactNode | (() => ReactNode)
  className?: string
}) {
  const [mounted, setMounted] = useState(open)
  const [shown, setShown] = useState(open)
  // Erst nach dem Aufklappen sichtbar überlaufen lassen (Fokusringe, Schatten)
  const [settled, setSettled] = useState(open)
  const frame = useRef(0)

  useEffect(() => {
    cancelAnimationFrame(frame.current)
    if (open) {
      setMounted(true)
      if (reducedMotion()) {
        setShown(true)
        setSettled(true)
        return
      }
      // Zwei Frames warten, damit der zugeklappte Zustand einmal gezeichnet ist
      frame.current = requestAnimationFrame(() => {
        frame.current = requestAnimationFrame(() => setShown(true))
      })
      const t = window.setTimeout(() => setSettled(true), MS + 60)
      return () => {
        cancelAnimationFrame(frame.current)
        window.clearTimeout(t)
      }
    }
    setSettled(false)
    setShown(false)
    const t = window.setTimeout(() => setMounted(false), reducedMotion() ? 0 : MS)
    return () => window.clearTimeout(t)
  }, [open])

  if (!mounted) return null
  return (
    <div
      className={`grid grid-cols-[minmax(0,1fr)] transition-[grid-template-rows,opacity] duration-300 ease-[cubic-bezier(0.2,0.8,0.2,1)] ${className}`}
      style={{ gridTemplateRows: shown ? '1fr' : '0fr', opacity: shown ? 1 : 0 }}
    >
      <div className={`min-h-0 ${settled ? '' : 'overflow-hidden'}`}>
        {typeof children === 'function' ? children() : children}
      </div>
    </div>
  )
}
