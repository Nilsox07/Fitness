import { useEffect, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { Sparkles } from 'lucide-react'
import { openBuddySheet } from './BuddySheet'
import { useOverlayOpen } from '../../lib/backStack'
import { isWorkoutRunning } from '../../lib/activeWorkout'
import { haptic } from '../../lib/native'
import { useWorkoutViewActive } from '../../lib/workoutView'

/**
 * KI-Knopf unten rechts über der Menüleiste (wie bei Google Health): öffnet den Assistenten.
 * Verschwindet bei offenen Fenstern, kurz beim Scrollen und im laufenden Training.
 */
export function FloatingBuddy() {
  const { pathname } = useLocation()
  const overlay = useOverlayOpen()
  const [scrolling, setScrolling] = useState(false)
  const inWorkout = useWorkoutViewActive()

  useEffect(() => {
    const main = document.querySelector('main')
    if (!main) return
    let id: ReturnType<typeof setTimeout> | undefined
    const on = () => {
      setScrolling(true)
      clearTimeout(id)
      id = setTimeout(() => setScrolling(false), 900)
    }
    main.addEventListener('scroll', on, { passive: true })
    return () => {
      main.removeEventListener('scroll', on)
      clearTimeout(id)
    }
  }, [pathname])

  if (pathname === '/profile' || pathname.startsWith('/exercises/')) return null
  // Im Training nie über „Nächste“, Timer und Satzaktionen
  const hidden = overlay || (pathname === '/' && (inWorkout || isWorkoutRunning()))

  return (
    <button
      type="button"
      aria-label="Buddy fragen – dein KI-Assistent"
      onClick={() => {
        void haptic()
        openBuddySheet()
      }}
      className={`fixed right-4 z-[25] grid h-12 w-12 place-items-center rounded-full bg-cocoa text-bg shadow-[0_6px_20px_-6px_rgb(0_0_0/0.4)] dark:bg-sand-dark dark:text-cocoa transition-all duration-300 active:scale-90 ${
        hidden
          ? 'pointer-events-none translate-y-4 scale-75 opacity-0'
          : scrolling
            ? 'translate-y-2 opacity-40'
            : 'opacity-100'
      }`}
      style={{ bottom: 'calc(env(safe-area-inset-bottom) + 76px)' }}
      aria-hidden={hidden}
    >
      <Sparkles size={20} strokeWidth={2.2} />
    </button>
  )
}
