import { useEffect } from 'react'

/** Was beim Antippen aufleuchtet (Glas-Karten, Hero, Knöpfe). */
const LIT = '.glass, .card, .bg-cream, .glass-hero, .rounded-3xl.bg-cocoa'

/**
 * Hintergrund hinter dem Glas (leuchtende Flecken + Punktraster), der SVG-Filter für die
 * Lichtbrechung (#lgf, nur Chromium – also die Android-App) und das Licht an der Fingerstelle.
 */
export function GlassBackdrop() {
  useEffect(() => {
    let last: HTMLElement | null = null
    const down = (e: PointerEvent) => {
      const el = (e.target as Element | null)?.closest?.(LIT) as HTMLElement | null
      if (!el) return
      const r = el.getBoundingClientRect()
      el.style.setProperty('--px', `${e.clientX - r.left}px`)
      el.style.setProperty('--py', `${e.clientY - r.top}px`)
      el.style.setProperty('--lit', '1')
      last = el
    }
    const up = () => {
      last?.style.setProperty('--lit', '0')
      last = null
    }
    let t: ReturnType<typeof setTimeout> | undefined
    const scroll = () => {
      document.documentElement.classList.add('is-scrolling')
      clearTimeout(t)
      t = setTimeout(() => document.documentElement.classList.remove('is-scrolling'), 150)
    }
    document.addEventListener('scroll', scroll, { passive: true, capture: true })
    window.addEventListener('pointerdown', down, { passive: true })
    window.addEventListener('pointerup', up, { passive: true })
    window.addEventListener('pointercancel', up, { passive: true })
    return () => {
      document.removeEventListener('scroll', scroll, { capture: true })
      clearTimeout(t)
      window.removeEventListener('pointerdown', down)
      window.removeEventListener('pointerup', up)
      window.removeEventListener('pointercancel', up)
    }
  }, [])

  return (
    <>
      <div className="page-backdrop" aria-hidden>
        <i
          style={{
            top: -120,
            right: -90,
            width: 320,
            height: 320,
            background: 'radial-gradient(circle, rgb(var(--c-ruby)) 0%, transparent 70%)',
          }}
        />
      </div>
    </>
  )
}
