import { useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Download, Loader2, Palette, Share2, X } from 'lucide-react'
import { MyBuddy } from '../buddy/MyBuddy'
import { openShareImage } from '../share/ShareHost'
import { useAllSets } from '../../hooks/useWorkouts'
import { useExercises } from '../../hooks/useExercises'
import { useAllFoodEntries, useNutritionSettings } from '../../hooks/useNutrition'
import { useActivityTotals } from '../../hooks/useHealth'
import { usePrefs } from '../../lib/prefs'
import { backStackSize, useBackClose } from '../../lib/backStack'
import { haptic } from '../../lib/native'
import { track } from '../../lib/track'
import { saveImage, saveOutcomeText, shareFile, shareOutcomeText } from '../../lib/shareFile'
import { ensureFont, svgToImage } from '../../lib/shareRender'
import {
  buildRecap,
  recapCard,
  recapLabel,
  recapRange,
  recapSlides,
  slideText,
  slideTones,
  type Recap,
  type RecapKey,
} from '../../lib/recap'
import { RECAP_SETTLE_S, drawRecapSlide, renderRecapSlide } from '../../lib/recapDraw'

/** So lange steht eine Seite, bevor es weitergeht (Sekunden). */
const SLIDE_S = 6
/** Kürzer gedrückt = Tippen (blättern), länger = Halten (Pause). */
const TAP_MS = 260

const reducedMotion = () => !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

/** Rückblick auf Monat oder Jahr: bildschirmfüllende Story, jede Seite einzeln teilbar. */
export function RecapStory({ recapKey, onClose }: { recapKey: RecapKey; onClose: () => void }) {
  const { data: sets } = useAllSets()
  const { data: exercises } = useExercises()
  const { showNutrition, hasWatch } = usePrefs()
  const food = useAllFoodEntries()
  const { data: settings, isLoading: settingsLoading } = useNutritionSettings()
  const range = recapRange(recapKey)
  const moves = useActivityTotals(range.start, range.end)
  useBackClose(onClose)

  const ready =
    !!sets &&
    !!exercises &&
    (!showNutrition || (!food.isLoading && !settingsLoading)) &&
    (!hasWatch || !moves.isLoading)
  // Einmal rechnen und festhalten – ein Neuladen im Hintergrund soll die Story nicht von vorn starten
  const [recap, setRecap] = useState<Recap | null>(null)
  useEffect(() => {
    if (!ready || recap) return
    const names = new Map(exercises.map((e) => [e.id, e.name]))
    setRecap(
      buildRecap(recapKey, {
        sets,
        exerciseName: (id) => names.get(id),
        food: showNutrition ? (food.data ?? []) : null,
        proteinTarget: settings?.protein_target ?? 0,
        activities: hasWatch ? (moves.data ?? null) : null,
      }),
    )
  }, [ready, recap, exercises, sets, recapKey, showNutrition, food.data, settings, hasWatch, moves.data])

  // Buddy als Bild und App-Schrift, bevor die erste Seite läuft
  const buddyRef = useRef<HTMLDivElement>(null)
  const [assets, setAssets] = useState<{ buddy: HTMLImageElement | null } | null>(null)
  useEffect(() => {
    let alive = true
    const svg = buddyRef.current?.querySelector('svg') ?? null
    void Promise.all([svg ? svgToImage(svg) : null, ensureFont()]).then(([buddy]) => alive && setAssets({ buddy }))
    return () => {
      alive = false
    }
  }, [])

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Rückblick ${recapLabel(recapKey)}`}
      className="anim-fade fixed inset-0 z-[60] flex select-none flex-col items-center justify-center bg-black pb-[calc(12px+env(safe-area-inset-bottom))] pt-[calc(8px+env(safe-area-inset-top))] text-white"
    >
      <div ref={buddyRef} className="pointer-events-none fixed -left-[9999px] top-0" aria-hidden>
        <MyBuddy size={420} mood="proud" animate={false} />
      </div>
      {recap && assets ? (
        <Player recap={recap} buddy={assets.buddy} onClose={onClose} />
      ) : (
        <>
          <Loader2 className="animate-spin text-white/60" aria-label="Rückblick wird vorbereitet" />
          <CloseButton onClose={onClose} className="absolute right-4 top-[calc(20px+env(safe-area-inset-top))]" />
        </>
      )}
    </div>,
    document.body,
  )
}

function CloseButton({ onClose, className }: { onClose: () => void; className: string }) {
  return (
    <button
      type="button"
      onClick={onClose}
      aria-label="Schließen"
      className={`grid h-11 w-11 place-items-center rounded-full bg-[#111113] text-white transition active:scale-90 ${className}`}
    >
      <X size={20} />
    </button>
  )
}

function Player({ recap, buddy, onClose }: { recap: Recap; buddy: HTMLImageElement | null; onClose: () => void }) {
  const slides = useMemo(() => recapSlides(recap), [recap])
  const tones = useMemo(() => slideTones(slides), [slides])
  const [i, setI] = useState(0)
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<string | null>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const barRef = useRef<HTMLDivElement>(null)
  /** gedrückt halten oder Teilen offen = Zeit steht (Ref: soll die Zeichenschleife nicht neu starten) */
  const paused = useRef(false)
  const downAt = useRef(0)
  const last = i === slides.length - 1
  const slide = slides[i]
  const tone = tones[i]
  const go = (n: number) => {
    paused.current = false
    setMsg(null)
    setI(Math.max(0, Math.min(slides.length - 1, n)))
  }

  // Zeichnen und Zeit: ein Takt für Animation, Fortschrittsbalken und Weiterblättern
  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const still = reducedMotion()
    canvas.width = Math.min(1080, Math.round(canvas.clientWidth * Math.min(3, window.devicePixelRatio || 1)))
    canvas.height = Math.round((canvas.width * 16) / 9)
    let raf = 0
    let t = 0
    let prev = 0
    let settled = false
    const frame = (now: number) => {
      const dt = prev ? Math.min(0.1, (now - prev) / 1000) : 0
      prev = now
      if (!paused.current) t += dt
      if (!settled) {
        settled = still || t >= RECAP_SETTLE_S
        drawRecapSlide(canvas, { recap, slide, tone, buddy, t: settled ? Infinity : t })
      }
      if (still) {
        // „Bewegung reduzieren“: nichts läuft von selbst, nur Tippen blättert
        if (barRef.current) barRef.current.style.transform = 'none'
        return
      }
      if (barRef.current) barRef.current.style.transform = `scaleX(${Math.min(1, t / SLIDE_S)})`
      if (t >= SLIDE_S) {
        if (!last) setI((n) => n + 1)
        return
      }
      raf = requestAnimationFrame(frame)
    }
    raf = requestAnimationFrame(frame)
    return () => cancelAnimationFrame(raf)
  }, [recap, slide, tone, buddy, last])

  useEffect(() => {
    track('recap_opened', { kind: recap.kind })
  }, [recap.kind])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (backStackSize() > 1) return // Teilen-Fenster liegt darüber
      if (e.key === 'Escape') onClose()
      else if (e.key === 'ArrowRight') go(i + 1)
      else if (e.key === 'ArrowLeft') go(i - 1)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  const name = `rueckblick-${recap.key}-${slide}.png`
  async function output(how: 'share' | 'save') {
    paused.current = true
    setBusy(true)
    setMsg(null)
    try {
      const blob = await renderRecapSlide({ recap, slide, tone, buddy })
      if (how === 'share') {
        const r = await shareFile(blob, name, { title: slideText(recap, slide) })
        if (r === 'shared') track('share', { kind: 'recap', slide })
        setMsg(shareOutcomeText(r))
      } else setMsg(saveOutcomeText(await saveImage(blob, name.replace(/\.png$/, `-${Date.now()}.png`))))
    } catch {
      setMsg('Das Bild ging gerade nicht. Versuch es bitte nochmal.')
    } finally {
      setBusy(false)
    }
  }

  function styles() {
    paused.current = true
    openShareImage({
      title: 'Andere Stile',
      card: recapCard(recap),
      filename: `rueckblick-${recap.key}`,
      kind: recap.kind,
    })
  }

  // Leisten auf der Seite in deren Schriftfarbe
  const ink = tone === 'light' ? 'bg-[#111113]' : tone === 'accent' ? 'bg-on-brand' : 'bg-white'
  const round =
    'grid h-[52px] w-[52px] shrink-0 place-items-center rounded-full bg-[#323238] text-white transition active:scale-90 disabled:opacity-40'

  return (
    <div
      className="flex flex-col gap-3"
      style={{
        // ganze Breite, außer der Bildschirm ist zu niedrig für 9:16 plus Knöpfe
        width:
          'min(100vw, 480px, calc((100dvh - 84px - env(safe-area-inset-top) - env(safe-area-inset-bottom)) * 9 / 16))',
      }}
    >
      <div className="relative overflow-hidden rounded-[28px]">
        <canvas
          ref={canvasRef}
          role="img"
          aria-label={slideText(recap, slide)}
          className="block aspect-[9/16] w-full touch-none"
          onContextMenu={(e) => e.preventDefault()}
          onPointerDown={() => {
            paused.current = true
            downAt.current = Date.now()
          }}
          onPointerCancel={() => (paused.current = false)}
          onPointerUp={(e) => {
            paused.current = false
            if (Date.now() - downAt.current > TAP_MS) return
            const box = e.currentTarget.getBoundingClientRect()
            void haptic('light')
            go(e.clientX - box.left < box.width * 0.32 ? i - 1 : i + 1)
          }}
        />
        <div className="pointer-events-none absolute inset-x-4 top-3 flex gap-1" aria-hidden>
          {slides.map((s, n) => (
            <div key={s} className="relative h-[3px] flex-1 overflow-hidden rounded-full">
              <div className={`absolute inset-0 opacity-30 ${ink}`} />
              {n < i && <div className={`absolute inset-0 ${ink}`} />}
              {n === i && (
                <div
                  ref={barRef}
                  key={i}
                  className={`absolute inset-0 origin-left ${ink}`}
                  style={{ transform: 'scaleX(0)' }}
                />
              )}
            </div>
          ))}
        </div>
        <CloseButton onClose={onClose} className="absolute right-3 top-6" />
        {msg && (
          <p
            role="status"
            className="anim-rise absolute inset-x-4 bottom-4 rounded-[14px] bg-[#111113] px-4 py-3 text-center text-sm text-white"
          >
            {msg}
          </p>
        )}
      </div>
      <div className="flex gap-2 px-4">
        <button
          type="button"
          className="btn-primary h-[52px] min-w-0 flex-1 gap-2 text-base"
          onClick={() => void output('share')}
          disabled={busy}
        >
          {busy ? <Loader2 size={18} className="animate-spin" /> : <Share2 size={18} />} Seite teilen
        </button>
        <button
          type="button"
          className={round}
          onClick={() => void output('save')}
          disabled={busy}
          aria-label="Bild speichern"
        >
          <Download size={20} />
        </button>
        <button
          type="button"
          className={round}
          onClick={styles}
          disabled={busy}
          aria-label="Andere Stile: Quadrat, hell, durchsichtig"
        >
          <Palette size={20} />
        </button>
      </div>
    </div>
  )
}
