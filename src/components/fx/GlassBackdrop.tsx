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
    window.addEventListener('pointerdown', down, { passive: true })
    window.addEventListener('pointerup', up, { passive: true })
    window.addEventListener('pointercancel', up, { passive: true })
    return () => {
      window.removeEventListener('pointerdown', down)
      window.removeEventListener('pointerup', up)
      window.removeEventListener('pointercancel', up)
    }
  }, [])

  return (
    <>
      <svg width="0" height="0" style={{ position: 'absolute' }} aria-hidden>
        <filter id="lgf" x="-5%" y="-5%" width="110%" height="110%" colorInterpolationFilters="sRGB">
          <feTurbulence type="fractalNoise" baseFrequency="0.009 0.013" numOctaves={2} seed={8} result="n" />
          <feGaussianBlur in="n" stdDeviation={3} result="nb" />
          <feDisplacementMap in="SourceGraphic" in2="nb" scale={40} xChannelSelector="R" yChannelSelector="G" />
        </filter>
      </svg>
      <div className="page-backdrop" aria-hidden>
        <i style={{ top: -120, right: -90, width: 320, height: 320, background: 'rgb(var(--c-ruby))' }} />
        <i
          style={{
            top: '38%',
            left: -130,
            width: 300,
            height: 300,
            background: 'rgb(var(--c-ruby) / 0.7)',
            animationDelay: '-12s',
          }}
        />
        <i
          style={{
            bottom: -110,
            right: -60,
            width: 280,
            height: 280,
            background: 'rgb(var(--c-ruby-light) / 0.8)',
            animationDelay: '-24s',
          }}
        />
      </div>
    </>
  )
}
