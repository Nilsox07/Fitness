// Zeitraffer: Fotos laden und zuschneiden, Bilder auf ein Canvas zeichnen und als Video aufnehmen.
// Alles passiert auf dem Gerät – erst „Teilen“ gibt das fertige Video weiter.

import {
  coverRect,
  deltaLabel,
  frameAt,
  sinceLabel,
  totalDuration,
  type FrameState,
  type TimelapseFrame,
  type Timing,
} from '../../lib/timelapse'
import { cssVarHex } from '../../lib/native'

/** Bildgröße für Anzeige und Video (3:4, scharf genug für Handy-Displays). */
export const TL_W = 720
export const TL_H = 960

export interface LoadedPhoto {
  canvas: HTMLCanvasElement
  /** false = Bild ohne CORS geladen (nur anzeigen, nicht aufnehmen) */
  clean: boolean
}

function loadImage(src: string, cors: boolean): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    if (cors) img.crossOrigin = 'anonymous'
    img.decoding = 'async'
    img.onload = () => resolve(img)
    img.onerror = () => reject(new Error('Bild nicht geladen'))
    img.src = src
  })
}

/**
 * Ein Foto laden und einmal auf 3:4 zuschneiden (wie object-cover). Erst per fetch als Blob –
 * dann bleibt das Canvas „sauber“ und lässt sich aufnehmen; klappt das nicht, normal als Bild.
 */
export async function loadPhoto(url: string): Promise<LoadedPhoto> {
  let img: HTMLImageElement
  let clean = true
  let objectUrl: string | null = null
  try {
    const res = await fetch(url)
    if (!res.ok) throw new Error(String(res.status))
    objectUrl = URL.createObjectURL(await res.blob())
    img = await loadImage(objectUrl, false)
  } catch {
    clean = false
    img = await loadImage(url, false)
  } finally {
    if (objectUrl) URL.revokeObjectURL(objectUrl)
  }
  const canvas = document.createElement('canvas')
  canvas.width = TL_W
  canvas.height = TL_H
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Kein Canvas')
  const r = coverRect(img.naturalWidth || TL_W, img.naturalHeight || TL_H, TL_W, TL_H)
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(img, r.sx, r.sy, r.sw, r.sh, 0, 0, TL_W, TL_H)
  if (clean) {
    try {
      ctx.getImageData(0, 0, 1, 1)
    } catch {
      clean = false
    }
  }
  return { canvas, clean }
}

/** Zwei Fotos übereinander (Überblendung). */
export function drawPhotos(ctx: CanvasRenderingContext2D, photos: HTMLCanvasElement[], st: FrameState) {
  const a = photos[st.index]
  const b = photos[st.next]
  ctx.globalAlpha = 1
  if (a) ctx.drawImage(a, 0, 0, TL_W, TL_H)
  if (b && st.mix > 0 && st.next !== st.index) {
    ctx.globalAlpha = st.mix
    ctx.drawImage(b, 0, 0, TL_W, TL_H)
    ctx.globalAlpha = 1
  }
}

export const dateLong = (d: string) =>
  new Date(`${d}T12:00:00`).toLocaleDateString('de-DE', { day: 'numeric', month: 'short', year: 'numeric' })

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.arcTo(x + w, y, x + w, y + h, r)
  ctx.arcTo(x + w, y + h, x, y + h, r)
  ctx.arcTo(x, y + h, x, y, r)
  ctx.arcTo(x, y, x + w, y, r)
  ctx.closePath()
}

const FONT = '"Geist Variable", Geist, system-ui, sans-serif'

/** Beschriftung im Video: Datum + Zeit seit Start links, Gewicht + Veränderung rechts, Fortschritt unten. */
export function drawOverlay(ctx: CanvasRenderingContext2D, f: TimelapseFrame, progress: number, accent: string) {
  const pad = 28
  const boxH = 112
  const y = TL_H - pad - boxH - 14
  ctx.fillStyle = 'rgba(0,0,0,0.55)'
  roundRect(ctx, pad, y, TL_W - pad * 2, boxH, 22)
  ctx.fill()

  ctx.fillStyle = '#fff'
  ctx.textBaseline = 'alphabetic'
  ctx.textAlign = 'left'
  ctx.font = `700 34px ${FONT}`
  ctx.fillText(dateLong(f.date), pad + 24, y + 50)
  ctx.globalAlpha = 0.7
  ctx.font = `500 24px ${FONT}`
  ctx.fillText(sinceLabel(f.day), pad + 24, y + 86)
  ctx.globalAlpha = 1

  if (f.weightKg !== null) {
    ctx.textAlign = 'right'
    ctx.font = `700 38px ${FONT}`
    ctx.fillText(`${f.weightKg.toLocaleString('de-DE', { minimumFractionDigits: 1 })} kg`, TL_W - pad - 24, y + 52)
    if (f.deltaKg !== null && f.day > 0) {
      ctx.globalAlpha = 0.7
      ctx.font = `500 24px ${FONT}`
      ctx.fillText(`${deltaLabel(f.deltaKg)} seit Start`, TL_W - pad - 24, y + 86)
      ctx.globalAlpha = 1
    }
  }

  // Fortschritt als dünne Linie unten
  const barY = TL_H - pad
  ctx.fillStyle = 'rgba(255,255,255,0.25)'
  roundRect(ctx, pad, barY, TL_W - pad * 2, 6, 3)
  ctx.fill()
  ctx.fillStyle = accent
  roundRect(ctx, pad, barY, Math.max(6, (TL_W - pad * 2) * Math.min(1, progress)), 6, 3)
  ctx.fill()
}

/** Akzentfarbe der App fürs Video (Fallback Rubin). */
export function accentHex(): string {
  return cssVarHex('--c-ruby') ?? '#E11D48'
}

/** Kann dieses Gerät ein Canvas als Video aufnehmen? */
export function canRecordCanvas(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.MediaRecorder !== 'undefined' &&
    typeof HTMLCanvasElement !== 'undefined' &&
    typeof HTMLCanvasElement.prototype.captureStream === 'function'
  )
}

/**
 * Zeitraffer als Video aufnehmen (läuft in Echtzeit ab, einmal ohne Endlos-Schleife).
 * `onProgress` 0…1; per `signal` abbrechbar.
 */
export async function recordTimelapse(
  photos: HTMLCanvasElement[],
  frames: TimelapseFrame[],
  t: Timing,
  type: string,
  opts: { onProgress?: (p: number) => void; signal?: AbortSignal; host?: HTMLElement | null } = {},
): Promise<Blob> {
  const canvas = document.createElement('canvas')
  canvas.width = TL_W
  canvas.height = TL_H
  // Im Dokument (unsichtbar), damit auch WebViews zuverlässig Bilder liefern
  canvas.setAttribute('aria-hidden', 'true')
  canvas.style.cssText = 'position:absolute;width:1px;height:1px;opacity:0;pointer-events:none;left:0;top:0'
  opts.host?.appendChild(canvas)
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Kein Canvas')
  const accent = accentHex()
  const run = { ...t, loop: false }
  const n = photos.length
  const total = totalDuration(n, run)
  const paint = (ms: number) => {
    const st = frameAt(ms, n, run)
    drawPhotos(ctx, photos, st)
    drawOverlay(ctx, frames[st.shown], total ? ms / total : 1, accent)
  }
  paint(0)

  const stream = canvas.captureStream(30)
  const rec = new MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: 5_000_000 })
  const chunks: Blob[] = []
  rec.ondataavailable = (e) => {
    if (e.data && e.data.size) chunks.push(e.data)
  }
  const stopped = new Promise<void>((resolve, reject) => {
    rec.onstop = () => resolve()
    rec.onerror = () => reject(new Error('Aufnahme fehlgeschlagen'))
  })

  try {
    rec.start(250)
    const start = performance.now()
    await new Promise<void>((resolve, reject) => {
      const tick = () => {
        if (opts.signal?.aborted) return reject(new DOMException('Abgebrochen', 'AbortError'))
        const ms = performance.now() - start
        paint(Math.min(ms, total))
        opts.onProgress?.(Math.min(1, ms / total))
        // kurz auf dem letzten Bild stehen bleiben, dann beenden
        if (ms >= total + 250) return resolve()
        // setTimeout statt requestAnimationFrame: läuft auch weiter, wenn kurz nichts neu gezeichnet wird
        setTimeout(tick, 1000 / 30)
      }
      tick()
    })
    rec.stop()
    await stopped
  } catch (e) {
    if (rec.state !== 'inactive') rec.stop()
    throw e
  } finally {
    stream.getTracks().forEach((tr) => tr.stop())
    canvas.remove()
  }
  if (!chunks.length) throw new Error('Leeres Video')
  return new Blob(chunks, { type: type.split(';')[0] })
}
