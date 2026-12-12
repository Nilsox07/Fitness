import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Loader2, Pause, Play, Repeat, Share2, SkipBack, SkipForward, X } from 'lucide-react'
import { useBackClose } from '../../lib/backStack'
import { haptic } from '../../lib/native'
import { shareFile, shareOutcomeText } from '../../lib/shareFile'
import {
  SPEED_LABEL,
  deltaLabel,
  frameAt,
  pickVideoType,
  sinceLabel,
  spanLabel,
  startOf,
  timing,
  totalDuration,
  type TimelapseFrame,
  type TimelapseSpeed,
} from '../../lib/timelapse'
import {
  TL_H,
  TL_W,
  canRecordCanvas,
  dateLong,
  drawPhotos,
  loadPhoto,
  recordTimelapse,
  type LoadedPhoto,
} from './timelapseMedia'

const SPEEDS: TimelapseSpeed[] = ['slow', 'normal', 'fast']
const dateShort = (d: string) =>
  new Date(`${d}T12:00:00`).toLocaleDateString('de-DE', { month: 'short', year: 'numeric' })
const reduceMotion = () => {
  try {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches
  } catch {
    return false
  }
}

/** Fotos vorladen und zuschneiden; Reihenfolge bleibt, fehlgeschlagene fallen raus. */
function usePhotos(frames: TimelapseFrame[], urls: Record<string, string>) {
  const [state, setState] = useState<{ done: number; items: (LoadedPhoto | null)[] | null }>({ done: 0, items: null })
  const key = frames.map((f) => f.path).join('|')
  const allUrls = frames.every((f) => urls[f.path])
  useEffect(() => {
    if (!allUrls) return
    let alive = true
    let done = 0
    setState({ done: 0, items: null })
    void Promise.all(
      frames.map((f) =>
        loadPhoto(urls[f.path])
          .catch(() => null)
          .then((p) => {
            done++
            if (alive) setState((s) => ({ ...s, done }))
            return p
          }),
      ),
    ).then((items) => alive && setState({ done: items.length, items }))
    return () => {
      alive = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, allUrls])
  return state
}

/**
 * Fortschritts-Zeitraffer im Vollbild: Fotos nacheinander mit weicher Überblendung, Datum und Gewicht
 * im Bild, Zeitleiste, Tempo und Endlos. „Als Video teilen“ nimmt alles auf dem Gerät auf.
 */
export function TimelapsePlayer({
  frames: allFrames,
  urls,
  onClose,
}: {
  frames: TimelapseFrame[]
  urls: Record<string, string>
  onClose: () => void
}) {
  const loaded = usePhotos(allFrames, urls)
  const { frames, photos, clean } = useMemo(() => {
    const ok = (loaded.items ?? []).map((p, i) => (p ? { f: allFrames[i], p } : null)).filter((x) => x !== null)
    return {
      frames: ok.map((x) => x!.f),
      photos: ok.map((x) => x!.p.canvas),
      clean: ok.length > 0 && ok.every((x) => x!.p.clean),
    }
  }, [loaded.items, allFrames])
  const n = frames.length
  const ready = loaded.items !== null && n >= 2

  const [playing, setPlaying] = useState(true)
  const [speed, setSpeed] = useState<TimelapseSpeed>('normal')
  const [loop, setLoop] = useState(true)
  const [shown, setShown] = useState(0)
  const [rec, setRec] = useState<{ progress: number } | null>(null)
  const [msg, setMsg] = useState<string | null>(null)
  const video = useMemo(() => (canRecordCanvas() ? pickVideoType((x) => MediaRecorder.isTypeSupported(x)) : null), [])
  const canExport = !!video && clean

  const tm = useMemo(() => timing(speed, loop, reduceMotion()), [speed, loop])
  const total = totalDuration(n, tm)
  const tRef = useRef(0)
  const playRef = useRef(playing)
  playRef.current = playing && !rec
  const tmRef = useRef(tm)
  const scrubbing = useRef(false)
  const dirty = useRef(true)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const fillRef = useRef<HTMLDivElement>(null)
  const knobRef = useRef<HTMLSpanElement>(null)
  const trackRef = useRef<HTMLDivElement>(null)
  const hostRef = useRef<HTMLDivElement>(null)
  const shownRef = useRef(0)
  const abortRef = useRef<AbortController | null>(null)

  const close = useCallback(() => {
    abortRef.current?.abort()
    onClose()
  }, [onClose])
  useBackClose(close)

  // Tempo wechseln: an derselben Stelle weiterlaufen
  useEffect(() => {
    const old = tmRef.current
    if (old.per !== tm.per) tRef.current = (tRef.current * tm.per) / old.per
    tmRef.current = tm
    dirty.current = true
  }, [tm])

  // Zeichnen + Zeitleiste (ohne React-Render pro Bild)
  useEffect(() => {
    if (!ready) return
    const ctx = canvasRef.current?.getContext('2d')
    if (!ctx) return
    let raf = 0
    let last = performance.now()
    const tick = (now: number) => {
      const dt = Math.min(100, now - last)
      last = now
      const t = tmRef.current
      const len = totalDuration(n, t)
      if (playRef.current && !scrubbing.current) {
        tRef.current += dt
        if (!t.loop && tRef.current >= len) {
          tRef.current = len
          setPlaying(false)
        } else if (t.loop) tRef.current %= len
        dirty.current = true
      }
      if (dirty.current) {
        dirty.current = false
        const st = frameAt(tRef.current, n, t)
        drawPhotos(ctx, photos, st)
        const p = len ? Math.min(1, tRef.current / len) : 0
        if (fillRef.current) fillRef.current.style.width = `${p * 100}%`
        if (knobRef.current) knobRef.current.style.left = `${p * 100}%`
        if (st.shown !== shownRef.current) {
          shownRef.current = st.shown
          setShown(st.shown)
        }
      }
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [ready, n, photos])

  const seekRatio = (clientX: number) => {
    const el = trackRef.current
    if (!el) return
    const r = el.getBoundingClientRect()
    const x = Math.max(0, Math.min(1, (clientX - r.left) / r.width))
    tRef.current = x * totalDuration(n, tmRef.current)
    dirty.current = true
  }
  const jump = (i: number) => {
    const k = ((i % n) + n) % n
    tRef.current = startOf(k, tmRef.current)
    dirty.current = true
  }
  const toggle = () => {
    if (!ready || rec) return
    void haptic()
    if (!playing && !loop && tRef.current >= total - 1) tRef.current = 0
    setPlaying((p) => !p)
    dirty.current = true
  }

  // Tastatur: Leertaste, Pfeile, Escape
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close()
      else if (e.key === ' ') {
        e.preventDefault()
        toggle()
      } else if (e.key === 'ArrowRight') jump(shownRef.current + 1)
      else if (e.key === 'ArrowLeft') jump(shownRef.current - 1)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  async function exportVideo() {
    if (!video || rec) return
    setMsg(null)
    setPlaying(false)
    const ac = new AbortController()
    abortRef.current = ac
    setRec({ progress: 0 })
    try {
      await document.fonts?.ready
      const blob = await recordTimelapse(photos, frames, timing(speed, false, false), video.type, {
        signal: ac.signal,
        host: hostRef.current,
        onProgress: (p) => setRec({ progress: p }),
      })
      if (ac.signal.aborted) return
      const r = await shareFile(blob, `zeitraffer-${frames[n - 1].date}.${video.ext}`, { title: 'Mein Fortschritt' })
      setMsg(shareOutcomeText(r, 'Video'))
    } catch (e) {
      if ((e as { name?: string })?.name !== 'AbortError')
        setMsg('Video konnte nicht erstellt werden. Versuch es bitte nochmal.')
    } finally {
      abortRef.current = null
      setRec(null)
    }
  }

  const f = frames[Math.min(shown, n - 1)]
  const round = 'grid h-11 w-11 place-items-center rounded-full bg-white/10 text-white transition active:scale-90'
  // Platz für alles außer dem Foto (Kopf, Zeitleiste, Knöpfe, Teilen)
  const reserve = canExport ? 392 : 316

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Zeitraffer"
      className="anim-fade fixed inset-0 z-[70] flex flex-col bg-black pb-[env(safe-area-inset-bottom)] pt-[env(safe-area-inset-top)] text-white"
    >
      <div ref={hostRef} className="mx-auto flex h-full w-full max-w-md flex-col">
        {/* Kopf */}
        <div className="flex items-center gap-3 px-4 pb-3 pt-3">
          <button className={round} onClick={close} aria-label="Zeitraffer schließen">
            <X size={19} strokeWidth={2.4} />
          </button>
          <div className="min-w-0 flex-1">
            <p className="text-[12px] font-semibold uppercase tracking-[0.06em] text-white/50">Zeitraffer</p>
            <p className="truncate font-semibold leading-tight">
              {allFrames.length} Fotos · {spanLabel(allFrames[allFrames.length - 1]?.day ?? 0)}
            </p>
          </div>
          {ready && (
            <span className="tabular shrink-0 text-sm font-semibold text-white/60" aria-live="off">
              {shown + 1} / {n}
            </span>
          )}
        </div>

        {/* Foto */}
        <div className="flex min-h-0 flex-1 items-center justify-center px-4">
          <div
            className="relative aspect-[3/4] max-h-full overflow-hidden rounded-[24px] bg-white/5"
            style={{
              width: `min(100%, calc((100dvh - ${reserve}px - env(safe-area-inset-top) - env(safe-area-inset-bottom)) * 0.75))`,
            }}
          >
            <canvas
              ref={canvasRef}
              width={TL_W}
              height={TL_H}
              className={`absolute inset-0 h-full w-full transition-opacity duration-300 ${ready ? 'opacity-100' : 'opacity-0'}`}
              onClick={toggle}
              aria-label={f ? `Foto vom ${dateLong(f.date)}` : 'Fotos'}
              role="img"
            />
            {!ready && (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 px-8 text-center">
                {loaded.items === null ? (
                  <>
                    <Loader2 size={26} className="animate-spin text-white/60" />
                    <p className="text-sm text-white/70">
                      Fotos werden geladen … {loaded.done}/{allFrames.length}
                    </p>
                    <div className="flex w-40 gap-[3px]" aria-hidden>
                      {allFrames.map((x, i) => (
                        <span
                          key={x.id}
                          className={`h-1.5 flex-1 rounded-full transition-colors ${i < loaded.done ? 'bg-brand' : 'bg-white/15'}`}
                        />
                      ))}
                    </div>
                  </>
                ) : (
                  <p className="text-sm text-white/70">
                    Die Fotos konnten nicht geladen werden. Versuch es gleich nochmal.
                  </p>
                )}
              </div>
            )}
            {ready && f && (
              <div className="pointer-events-none absolute inset-x-3 bottom-3 flex items-end justify-between gap-3 rounded-[16px] bg-black/55 px-3.5 py-2.5">
                <div key={f.id} className="anim-fade min-w-0">
                  <p className="truncate text-[17px] font-bold leading-tight">{dateLong(f.date)}</p>
                  <p className="text-[12px] text-white/70">{sinceLabel(f.day)}</p>
                </div>
                {f.weightKg !== null && (
                  <div key={`${f.id}-w`} className="anim-fade shrink-0 text-right">
                    <p className="tabular text-[20px] font-bold leading-tight tracking-[-0.03em]">
                      {f.weightKg.toLocaleString('de-DE', { minimumFractionDigits: 1 })}
                      <span className="ml-1 text-[12px] font-medium tracking-normal text-white/70">kg</span>
                    </p>
                    {f.deltaKg !== null && f.day > 0 && (
                      <p className="tabular text-[12px] text-white/70">{deltaLabel(f.deltaKg)} seit Start</p>
                    )}
                  </div>
                )}
              </div>
            )}
            {ready && !playing && !rec && (
              <span className="pointer-events-none absolute left-1/2 top-1/2 grid h-16 w-16 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-black/45">
                <Play size={26} className="ml-1 fill-current" />
              </span>
            )}
          </div>
        </div>

        {/* Zeitleiste */}
        <div className="px-4 pt-4">
          <div
            ref={trackRef}
            className="relative h-8 touch-none select-none"
            onPointerDown={(e) => {
              if (!ready) return
              e.currentTarget.setPointerCapture(e.pointerId)
              scrubbing.current = true
              seekRatio(e.clientX)
            }}
            onPointerMove={(e) => scrubbing.current && seekRatio(e.clientX)}
            onPointerUp={() => (scrubbing.current = false)}
            onPointerCancel={() => (scrubbing.current = false)}
          >
            <div className="absolute inset-x-0 top-1/2 h-1.5 -translate-y-1/2 overflow-hidden rounded-full bg-white/20">
              <div ref={fillRef} className="h-full rounded-full bg-brand" style={{ width: 0 }} />
            </div>
            {ready &&
              frames.map((x, i) => (
                <span
                  key={x.id}
                  aria-hidden
                  className="absolute top-1/2 h-1.5 w-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white/60"
                  style={{ left: `${(startOf(i, tm) / Math.max(1, total)) * 100}%` }}
                />
              ))}
            <span
              ref={knobRef}
              aria-hidden
              className="absolute top-1/2 h-5 w-5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white shadow"
              style={{ left: 0 }}
            />
            <input
              type="range"
              min={0}
              max={Math.max(0, n - 1)}
              value={shown}
              onChange={(e) => jump(Number(e.target.value))}
              aria-label="Foto wählen"
              aria-valuetext={f ? dateLong(f.date) : undefined}
              className="sr-only"
              disabled={!ready}
            />
          </div>
          <div className="tabular flex justify-between text-[12px] text-white/50">
            <span>{allFrames[0] ? dateShort(allFrames[0].date) : ''}</span>
            <span>{allFrames.length ? dateShort(allFrames[allFrames.length - 1].date) : ''}</span>
          </div>
        </div>

        {/* Bedienung */}
        <div className="flex items-center justify-center gap-8 px-4 pt-3">
          <button className={round} onClick={() => jump(shown - 1)} disabled={!ready} aria-label="Vorheriges Foto">
            <SkipBack size={18} className="fill-current" />
          </button>
          <button
            className="grid h-16 w-16 place-items-center rounded-full bg-white text-[#111113] transition active:scale-90 disabled:opacity-40"
            onClick={toggle}
            disabled={!ready || !!rec}
            aria-label={playing ? 'Pause' : 'Abspielen'}
          >
            {playing ? <Pause size={26} className="fill-current" /> : <Play size={26} className="ml-1 fill-current" />}
          </button>
          <button className={round} onClick={() => jump(shown + 1)} disabled={!ready} aria-label="Nächstes Foto">
            <SkipForward size={18} className="fill-current" />
          </button>
        </div>

        <div className="flex items-center gap-2 px-4 pt-4">
          <div
            className="grid flex-1 grid-cols-3 gap-1 rounded-[14px] bg-white/10 p-1"
            role="radiogroup"
            aria-label="Tempo"
          >
            {SPEEDS.map((s) => (
              <button
                key={s}
                type="button"
                role="radio"
                aria-checked={speed === s}
                onClick={() => setSpeed(s)}
                className={`min-h-[36px] rounded-[10px] text-[13px] font-semibold transition-colors ${
                  speed === s ? 'bg-white text-[#111113]' : 'text-white/70'
                }`}
              >
                {SPEED_LABEL[s]}
              </button>
            ))}
          </div>
          <button
            className={`grid h-11 w-11 shrink-0 place-items-center rounded-full transition active:scale-90 ${
              loop ? 'bg-white text-[#111113]' : 'bg-white/10 text-white'
            }`}
            onClick={() => setLoop((l) => !l)}
            aria-pressed={loop}
            aria-label="Endlos abspielen"
          >
            <Repeat size={18} />
          </button>
        </div>

        {/* Teilen – nur wenn das Gerät Videos aus dem Canvas aufnehmen kann */}
        <div className="px-4 pb-4 pt-4">
          {canExport && ready && (
            <>
              {rec ? (
                <div className="flex h-[52px] items-center gap-3 rounded-full bg-white/10 pl-5 pr-1.5">
                  <span className="min-w-0 flex-1 truncate text-[15px] font-semibold">
                    Video wird erstellt … {Math.round(rec.progress * 100)} %
                  </span>
                  <span className="h-1.5 w-16 overflow-hidden rounded-full bg-white/20" aria-hidden>
                    <span className="block h-full rounded-full bg-brand" style={{ width: `${rec.progress * 100}%` }} />
                  </span>
                  <button
                    className="grid h-10 w-10 place-items-center rounded-full bg-white/10"
                    onClick={() => abortRef.current?.abort()}
                    aria-label="Video abbrechen"
                  >
                    <X size={16} />
                  </button>
                </div>
              ) : (
                <button className="btn-primary h-[52px] w-full gap-2 text-base" onClick={exportVideo}>
                  <Share2 size={18} /> Als Video teilen
                </button>
              )}
              <p className="mt-2 text-center text-[12px] text-white/50">
                {msg ?? 'Entsteht nur auf deinem Gerät – geteilt wird erst, wenn du es auswählst.'}
              </p>
            </>
          )}
        </div>
      </div>
    </div>,
    document.body,
  )
}
