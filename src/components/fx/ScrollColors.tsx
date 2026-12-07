import { useEffect, useRef, useState } from 'react'

/**
 * Farbflächen, die MIT dem Inhalt scrollen: Glas-Kacheln, die darüber gleiten, färben sich
 * dadurch sanft ein (der Kern des Glas-Effekts). Liegt hinter dem Seiteninhalt.
 */
export function ScrollColors() {
  const ref = useRef<HTMLDivElement>(null)
  const [h, setH] = useState(1200)
  useEffect(() => {
    const parent = ref.current?.parentElement
    if (!parent) return
    const ro = new ResizeObserver(() => setH(parent.scrollHeight))
    ro.observe(parent)
    return () => ro.disconnect()
  }, [])
  // Abwechselnd links/rechts, unterschiedliche Größe und Stärke – keine gleichmäßige Tapete
  const spots: { top: number; side: 'l' | 'r' | 'c'; size: number; a: number; light?: boolean }[] = []
  for (let y = 380, i = 0; y < h - 320; y += 900, i++) {
    spots.push({
      top: y,
      side: (['r', 'l', 'c', 'l', 'r'] as const)[i % 5],
      size: 260 + ((i * 70) % 160),
      a: [0.35, 0.28, 0.3, 0.32, 0.26][i % 5],
      light: i % 3 === 2,
    })
  }
  return (
    <div
      ref={ref}
      aria-hidden
      className="scroll-colors pointer-events-none absolute inset-x-0 top-0 -z-10"
      style={{ height: h }}
    >
      {spots.map((s, i) => (
        <i
          key={i}
          style={{
            top: s.top,
            width: s.size,
            height: s.size,
            left: s.side === 'l' ? -s.size * 0.25 : s.side === 'c' ? `calc(50% - ${s.size / 2}px)` : undefined,
            right: s.side === 'r' ? -s.size * 0.25 : undefined,
            // vorgeweichter Verlauf statt filter: blur – kostet beim Scrollen nichts
            background: `radial-gradient(circle, ${s.light ? 'rgb(var(--c-ruby-light))' : 'rgb(var(--c-ruby))'} 0%, transparent 70%)`,
            opacity: `calc(${s.a} * var(--spot))`,
          }}
        />
      ))}
    </div>
  )
}
