// Teilen-Bilder zeichnen (Canvas, 1080 px breit) – überall gleich im F2-Look:
// grauer bzw. schwarzer Grund, oben Beschriftung und Titel, eine Hauptkarte mit großer Zahl und der
// Form der Daten (Wochen-Säulen oder Kapsel-Säulen), darunter Kennzahlen in Karten, App-Name klein.
// Inhalte, Formate, Farben und Aufteilung kommen aus shareCard.ts (reine Logik, getestet).

import {
  SHARE_BRAND,
  shareLayout,
  sharePalette,
  shareSize,
  stickerNote,
  stickerStats,
  type Box,
  type ShareCard,
  type ShareFormat,
  type ShareLayout,
  type SharePalette,
  type ShareShape,
  type ShareTheme,
} from './shareCard'

const FONT = '"Geist Variable", Geist, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif'

export type Ctx = CanvasRenderingContext2D & { letterSpacing?: string }

/** Gerendertes Buddy-SVG als Bild laden (CSS-Variablen werden aufgelöst). */
export async function svgToImage(svg: SVGSVGElement): Promise<HTMLImageElement | null> {
  try {
    const cs = getComputedStyle(svg)
    let markup = new XMLSerializer().serializeToString(svg)
    for (const v of ['--c-ruby', '--c-ruby-dark', '--c-ruby-light', '--c-text-muted']) {
      const val = cs.getPropertyValue(v).trim()
      if (val) markup = markup.split(`var(${v})`).join(val)
    }
    if (!markup.includes('xmlns=')) markup = markup.replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg"')
    const url = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(markup)}`
    const img = new Image()
    img.src = url
    await img.decode()
    return img
  } catch {
    return null
  }
}

/** Akzentfarbe der App als „r g b“ (und die lesbare Schrift darauf). */
export function currentAccent(): { base: string; onAccent: string } {
  let base = ''
  let on = ''
  try {
    const cs = getComputedStyle(document.documentElement)
    base = cs.getPropertyValue('--c-ruby').trim()
    on = cs.getPropertyValue('--c-on-brand').trim()
  } catch {
    /* ignore */
  }
  return { base: base || '225 29 72', onAccent: on || '255 255 255' }
}

/** App-Schrift laden, bevor gezeichnet wird (sonst nimmt der Canvas die Ersatzschrift). */
export async function ensureFont() {
  try {
    await Promise.all([
      document.fonts?.load(`700 100px "Geist Variable"`),
      document.fonts?.load(`500 100px "Geist Variable"`),
    ])
  } catch {
    /* ignore */
  }
}

// ---------------------------------------------------------------- Hilfen

export function setFont(ctx: Ctx, weight: number, size: number, tracking = 0) {
  ctx.font = `${weight} ${size}px ${FONT}`
  if ('letterSpacing' in ctx) ctx.letterSpacing = `${Math.round(tracking * size * 10) / 10}px`
}

/** Text einzeilig: erst kleiner (bis `min`), dann mit „…“ gekürzt. Liefert die Breite. */
export function fitText(
  ctx: Ctx,
  text: string,
  x: number,
  y: number,
  o: { size: number; weight: number; color: string; maxW: number; tracking?: number; min?: number },
): number {
  let size = o.size
  const min = o.min ?? Math.round(o.size * 0.62)
  setFont(ctx, o.weight, size, o.tracking)
  while (size > min && ctx.measureText(text).width > o.maxW) {
    size -= 2
    setFont(ctx, o.weight, size, o.tracking)
  }
  let t = text
  while (t.length > 1 && ctx.measureText(t).width > o.maxW) t = t.slice(0, -2).trimEnd() + '…'
  ctx.fillStyle = o.color
  ctx.fillText(t, x, y)
  return ctx.measureText(t).width
}

export function rr(ctx: Ctx, x: number, y: number, w: number, h: number, r: number) {
  const rad = Math.max(0, Math.min(r, w / 2, h / 2))
  ctx.beginPath()
  ctx.moveTo(x + rad, y)
  ctx.arcTo(x + w, y, x + w, y + h, rad)
  ctx.arcTo(x + w, y + h, x, y + h, rad)
  ctx.arcTo(x, y + h, x, y, rad)
  ctx.arcTo(x, y, x + w, y, rad)
  ctx.closePath()
}

const withAlpha = (color: string, a: number) => {
  const m = color.match(/(\d+)\D+(\d+)\D+(\d+)/)
  return m ? `rgba(${m[1]}, ${m[2]}, ${m[3]}, ${a})` : color
}

// ---------------------------------------------------------------- Bausteine

/** Logo der App (Hantel wie im App-Symbol) in der Akzentfarbe, daneben der Name. */
function drawBrand(ctx: Ctx, P: SharePalette, y: number, size: number, align: 'center' | 'right', box: Box) {
  const label = SHARE_BRAND
  setFont(ctx, 600, Math.round(size * 0.62))
  const tw = ctx.measureText(label).width
  const total = size + size * 0.36 + tw
  const left = align === 'center' ? box.x + (box.w - total) / 2 : box.x + box.w - total
  const top = y
  // App-Symbol: dunkles Quadrat, Hantel in der Akzentfarbe (Maße aus public/favicon.svg, 64er Raster)
  const s = size / 64
  ctx.fillStyle = P.hero
  rr(ctx, left, top, size, size, 14 * s)
  ctx.fill()
  ctx.fillStyle = P.accent
  for (const [rx, ry, rw, rh, r] of [
    [10, 27, 8, 10, 2],
    [46, 27, 8, 10, 2],
    [18, 29, 6, 6, 1],
    [40, 29, 6, 6, 1],
    [24, 30, 16, 4, 2],
  ]) {
    rr(ctx, left + rx * s, top + ry * s, rw * s, rh * s, r * s)
    ctx.fill()
  }
  ctx.textAlign = 'left'
  ctx.textBaseline = 'middle'
  ctx.fillStyle = P.muted
  setFont(ctx, 600, Math.round(size * 0.62))
  ctx.fillText(label, left + size + size * 0.36, top + size / 2 + 1)
  ctx.textBaseline = 'alphabetic'
}

/** Hauptkarte: Fläche mit feinen Ringlinien aus der Ecke (wie `.hero` in der App). */
function drawHeroSurface(ctx: Ctx, P: SharePalette, b: Box, r: number) {
  ctx.save()
  rr(ctx, b.x, b.y, b.w, b.h, r)
  ctx.fillStyle = P.hero
  ctx.fill()
  ctx.clip()
  const cx = b.x + b.w
  const cy = b.y
  const max = Math.hypot(b.w, b.h)
  ctx.strokeStyle = P.rings
  ctx.lineWidth = 2.6
  for (let rad = 54; rad < max; rad += 54) {
    ctx.beginPath()
    ctx.arc(cx, cy, rad, 0, Math.PI * 2)
    ctx.stroke()
  }
  // Linien laufen zur Mitte hin weich aus
  const fade = ctx.createRadialGradient(cx, cy, 0, cx, cy, b.w * 1.2)
  fade.addColorStop(0, withAlpha(P.hero, 0))
  fade.addColorStop(0.3, withAlpha(P.hero, 0))
  fade.addColorStop(0.72, withAlpha(P.hero, 1))
  ctx.fillStyle = fade
  ctx.fillRect(b.x, b.y, b.w, b.h)
  ctx.restore()
}

function drawCheck(ctx: Ctx, cx: number, cy: number, s: number, color: string) {
  ctx.save()
  ctx.strokeStyle = color
  ctx.lineWidth = s * 0.22
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  ctx.beginPath()
  ctx.moveTo(cx - s * 0.42, cy)
  ctx.lineTo(cx - s * 0.12, cy + s * 0.3)
  ctx.lineTo(cx + s * 0.45, cy - s * 0.32)
  ctx.stroke()
  ctx.restore()
}

/** Form der Daten: Woche (wie WeekBars) oder Kapsel-Säulen (wie CapsuleBars, letzte im Akzent). */
function drawShape(ctx: Ctx, P: SharePalette, shape: ShareShape, b: Box, scale: number) {
  const labelSize = Math.round(24 * scale)
  if (shape.kind === 'week') {
    const n = shape.days.length
    const gap = 16 * scale
    const cw = (b.w - gap * (n - 1)) / n
    const area = b.h - labelSize - 18 * scale
    const tall = area * 0.72
    shape.days.forEach((d, i) => {
      const x = b.x + i * (cw + gap)
      const bottom = b.y + area
      if (d.done) {
        ctx.fillStyle = P.accent
        rr(ctx, x, bottom - tall, cw, tall, 26 * scale)
        ctx.fill()
        drawCheck(ctx, x + cw / 2, bottom - 30 * scale, 28 * scale, P.onAccent)
      } else if (d.today) {
        ctx.save()
        ctx.strokeStyle = withAlpha(P.onHero, 0.5)
        ctx.lineWidth = 4 * scale
        ctx.setLineDash([12 * scale, 9 * scale])
        rr(ctx, x + 2 * scale, bottom - tall + 2 * scale, cw - 4 * scale, tall - 4 * scale, 24 * scale)
        ctx.stroke()
        ctx.restore()
      } else {
        const h = area * 0.2
        ctx.fillStyle = P.track
        rr(ctx, x, bottom - h, cw, h, h / 2)
        ctx.fill()
      }
      ctx.textAlign = 'center'
      setFont(ctx, d.today ? 700 : 600, labelSize)
      ctx.fillStyle = d.today ? P.onHero : P.onHeroMuted
      ctx.fillText(d.label, x + cw / 2, b.y + b.h - 4 * scale)
    })
    ctx.textAlign = 'left'
    return
  }
  if (shape.kind === 'days') {
    // Segmente: ein Strich pro Tag, trainiert = volle Höhe im Akzent
    const n = shape.days.length
    const gap = 7 * scale
    const cw = (b.w - gap * (n - 1)) / n
    const area = b.h - labelSize - 18 * scale
    shape.days.forEach((d, i) => {
      const x = b.x + i * (cw + gap)
      const h = d === 'done' ? area : area * 0.34
      ctx.fillStyle = d === 'done' ? P.accent : d === 'open' ? P.track : withAlpha(P.onHero, 0.05)
      rr(ctx, x, b.y + area - h, cw, h, Math.min(cw / 2, 10 * scale))
      ctx.fill()
    })
    setFont(ctx, 600, labelSize)
    ctx.fillStyle = P.onHeroMuted
    for (const l of shape.labels) {
      if (l.index < 0 || l.index >= n) continue
      const cx = b.x + l.index * (cw + gap) + cw / 2
      ctx.textAlign = l.index === 0 ? 'left' : l.index === n - 1 ? 'right' : 'center'
      const x = l.index === 0 ? b.x : l.index === n - 1 ? b.x + b.w : cx
      ctx.fillText(l.text, x, b.y + b.h - 4 * scale)
    }
    ctx.textAlign = 'left'
    return
  }
  const vals = shape.values
  const n = vals.length
  if (!n) return
  const labels = shape.labels
  const gap = 16 * scale
  const maxCw = 84 * scale
  const cw = Math.min(maxCw, (b.w - gap * (n - 1)) / n)
  const groupW = cw * n + gap * (n - 1)
  const x0 = b.x + (b.w - groupW) / 2
  const area = labels ? b.h - labelSize - 18 * scale : b.h
  const max = Math.max(1, ...vals)
  vals.forEach((v, i) => {
    const h = Math.max(area * 0.1, (v / max) * area)
    const x = x0 + i * (cw + gap)
    ctx.fillStyle = i === n - 1 ? P.accent : withAlpha(P.onHero, 0.2)
    rr(ctx, x, b.y + area - h, cw, h, cw / 2)
    ctx.fill()
    if (labels?.[i]) {
      ctx.textAlign = 'center'
      setFont(ctx, i === n - 1 ? 700 : 600, labelSize)
      ctx.fillStyle = i === n - 1 ? P.onHero : P.onHeroMuted
      ctx.fillText(labels[i], x + cw / 2, b.y + b.h - 4 * scale)
    }
  })
  ctx.textAlign = 'left'
}

function drawHero(ctx: Ctx, P: SharePalette, L: ShareLayout, card: ShareCard, buddy: HTMLImageElement | null) {
  const b = L.hero
  const p = L.heroPad
  const scale = L.w === L.h ? 0.82 : 1
  drawHeroSurface(ctx, P, b, L.radius.hero)

  // Buddy klein oben rechts
  const bs = buddy ? L.buddy : 0
  if (buddy) ctx.drawImage(buddy, b.x + b.w - p - bs + 18 * scale, b.y + p - 30 * scale, bs, bs)

  // Oben Beschriftung und große Zahl, unten die Form der Daten mit ihrer Zeile darüber
  const inner = b.h - 2 * p
  const labelH = L.font.label + 18 * scale
  const noteSize = Math.round(34 * scale)
  const noteH = card.shapeNote ? noteSize + 26 * scale : 0
  let big = L.font.big
  let shapeH = card.shape ? L.shapeH : 0
  // Zahl inkl. Unterlänge (Komma), Abstand zur Form
  const need = () => labelH + big * 0.94 + 24 * scale + noteH + shapeH
  while (need() > inner && shapeH > 130 * scale) shapeH -= 6
  while (need() > inner && big > 120) big -= 6
  // Bleibt Platz, wird die Form größer (bis knapp die Hälfte der Karte)
  if (shapeH) shapeH = Math.max(shapeH, Math.min(inner * 0.42, shapeH + inner - need()))

  let y = b.y + p + L.font.label
  ctx.textAlign = 'left'
  fitText(ctx, card.big.label.toUpperCase(), b.x + p, y, {
    size: L.font.label,
    weight: 600,
    color: P.onHeroMuted,
    maxW: b.w - 2 * p - bs,
    tracking: 0.06,
  })
  y += 18 * scale + big * 0.76
  // große Zahl, Einheit klein und blass daneben
  const unitSize = Math.round(big * 0.26)
  setFont(ctx, 500, unitSize)
  const unitW = card.big.unit ? ctx.measureText(card.big.unit).width + big * 0.08 : 0
  const numW = fitText(ctx, card.big.value, b.x + p, y, {
    size: big,
    weight: 700,
    color: P.onHero,
    maxW: b.w - 2 * p - unitW - (bs ? bs * 0.55 : 0),
    tracking: -0.035,
    min: 100,
  })
  if (card.big.unit) {
    setFont(ctx, 500, unitSize)
    ctx.fillStyle = P.onHeroMuted
    ctx.fillText(card.big.unit, b.x + p + numW + big * 0.08, y)
  }
  const shapeTop = b.y + b.h - p - shapeH
  if (card.shapeNote) {
    const ny = shapeH ? shapeTop - 26 * scale : y + big * 0.18 + 24 * scale + noteSize
    fitText(ctx, card.shapeNote, b.x + p, ny, {
      size: noteSize,
      weight: 500,
      color: P.onHeroMuted,
      maxW: b.w - 2 * p,
    })
  }
  if (card.shape && shapeH) drawShape(ctx, P, card.shape, { x: b.x + p, y: shapeTop, w: b.w - 2 * p, h: shapeH }, scale)
}

function drawStats(ctx: Ctx, P: SharePalette, L: ShareLayout, card: ShareCard) {
  let i = 0
  const pad = L.w === L.h ? 34 : 40
  for (const row of L.stats) {
    for (const t of row) {
      const s = card.stats[i++]
      if (!s) continue
      ctx.fillStyle = P.card
      rr(ctx, t.x, t.y, t.w, t.h, L.radius.card)
      ctx.fill()
      ctx.textAlign = 'left'
      fitText(ctx, s.label.toUpperCase(), t.x + pad, t.y + pad + L.font.label * 0.85, {
        size: Math.round(L.font.label * 0.9),
        weight: 600,
        color: P.label,
        maxW: t.w - 2 * pad,
        tracking: 0.06,
      })
      fitText(ctx, s.value, t.x + pad, t.y + t.h - pad - 4, {
        size: L.font.stat,
        weight: 700,
        color: P.text,
        maxW: t.w - 2 * pad,
        tracking: -0.035,
        min: 34,
      })
    }
  }
}

function drawNotes(ctx: Ctx, P: SharePalette, L: ShareLayout, card: ShareCard) {
  const b = L.notes
  if (!b || !card.notes) return
  ctx.fillStyle = P.card
  rr(ctx, b.x, b.y, b.w, b.h, L.radius.card)
  ctx.fill()
  const rowH = b.h / L.noteCount
  const pad = 44
  card.notes.slice(0, L.noteCount).forEach((n, i) => {
    const y = b.y + i * rowH
    if (i > 0) {
      ctx.fillStyle = P.line
      ctx.fillRect(b.x + pad, y, b.w - 2 * pad, 2)
    }
    const mid = y + rowH / 2 + L.font.note * 0.35
    ctx.textAlign = 'left'
    const lw = fitText(ctx, n.label, b.x + pad, mid, {
      size: 34,
      weight: 500,
      color: P.muted,
      maxW: b.w * 0.4,
    })
    ctx.textAlign = 'right'
    fitText(ctx, n.value, b.x + b.w - pad, mid, {
      size: L.font.note,
      weight: 700,
      color: P.text,
      maxW: b.w - 2 * pad - lw - 32,
      tracking: -0.02,
    })
  })
  ctx.textAlign = 'left'
}

function drawHead(ctx: Ctx, P: SharePalette, L: ShareLayout, card: ShareCard, brandW: number) {
  const b = L.head
  let y = b.y + L.font.kicker
  ctx.textAlign = 'left'
  fitText(ctx, card.kicker.toUpperCase(), b.x, y, {
    size: L.font.kicker,
    weight: 600,
    color: P.label,
    maxW: b.w - brandW,
    tracking: 0.06,
  })
  y += 26 + L.font.title * 0.82
  fitText(ctx, card.title, b.x, y, {
    size: L.font.title,
    weight: 700,
    color: P.text,
    maxW: b.w,
    tracking: -0.03,
  })
  if (L.subtitle && card.subtitle) {
    y += 22 + L.font.subtitle
    fitText(ctx, card.subtitle, b.x, y, {
      size: L.font.subtitle,
      weight: 500,
      color: P.muted,
      maxW: b.w,
    })
  }
}

// ---------------------------------------------------------------- Einstieg

/** Karte als PNG (1080 px breit). */
export async function renderShareCard(
  card: ShareCard,
  opts: { format: ShareFormat; theme: ShareTheme; buddy?: HTMLImageElement | null },
): Promise<Blob> {
  await ensureFont()
  const { w, h } = shareSize(opts.format)
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  const ctx = c.getContext('2d') as Ctx
  const acc = currentAccent()
  const P = sharePalette(opts.theme, acc.base, acc.onAccent)
  const L = shareLayout(opts.format, card)

  ctx.fillStyle = P.ground
  ctx.fillRect(0, 0, w, h)

  const square = opts.format === 'square'
  const brandSize = square ? 44 : 48
  // Quadrat: App-Name oben rechts neben der Beschriftung; Story: mittig unter den Inhalten
  let brandW = 0
  if (square) {
    setFont(ctx, 600, Math.round(brandSize * 0.62))
    brandW = brandSize * 1.36 + ctx.measureText(SHARE_BRAND).width + 32
    drawBrand(ctx, P, L.brand.y - 6, brandSize, 'right', L.brand)
  } else drawBrand(ctx, P, L.brand.y, brandSize, 'center', L.brand)

  drawHead(ctx, P, L, card, brandW)
  drawHero(ctx, P, L, card, card.buddy ? (opts.buddy ?? null) : null)
  drawStats(ctx, P, L, card)
  drawNotes(ctx, P, L, card)

  return new Promise((resolve, reject) =>
    c.toBlob((b) => (b ? resolve(b) : reject(new Error('Bild konnte nicht erstellt werden'))), 'image/png'),
  )
}

// ---------------------------------------------------------------- Durchsichtig

/** Buddy als weiße Silhouette (wie ein Logo) fürs durchsichtige Bild. */
function silhouette(img: HTMLImageElement, size: number): HTMLCanvasElement {
  const c = document.createElement('canvas')
  c.width = size
  c.height = size
  const ctx = c.getContext('2d')!
  ctx.drawImage(img, 0, 0, size, size)
  ctx.globalCompositeOperation = 'source-in'
  ctx.fillStyle = '#fff'
  ctx.fillRect(0, 0, size, size)
  return c
}

/**
 * Durchsichtiges PNG zum Drüberlegen auf ein eigenes Foto (Instagram: Sticker › Foto): nur weiße Schrift
 * mit leichtem Schatten, Kennzahlen als Spalten, Woche/Monat als feine Striche, App-Name klein.
 * 1080 px breit, so hoch wie der Inhalt.
 */
export async function renderShareSticker(
  card: ShareCard,
  opts: { buddy?: HTMLImageElement | null } = {},
): Promise<Blob> {
  await ensureFont()
  const W = 1080
  const pad = 72
  const c = document.createElement('canvas')
  c.width = W
  c.height = 1400
  const ctx = c.getContext('2d') as Ctx
  const white = (a: number) => `rgba(255, 255, 255, ${a})`
  // leichter Schatten, damit die Schrift auch auf hellen Fotos lesbar bleibt
  ctx.shadowColor = 'rgba(0, 0, 0, 0.28)'
  ctx.shadowBlur = 12
  ctx.shadowOffsetY = 2
  ctx.textAlign = 'left'

  const buddy = card.buddy && opts.buddy ? opts.buddy : null
  const bs = buddy ? 150 : 0
  if (buddy) ctx.drawImage(silhouette(buddy, bs), W - pad - bs + 14, 40)

  let y = 64 + 30
  fitText(ctx, card.kicker.toUpperCase(), pad, y, {
    size: 30,
    weight: 600,
    color: white(0.8),
    maxW: W - 2 * pad - bs,
    tracking: 0.08,
  })
  y += 26 + 96 * 0.8
  fitText(ctx, card.title, pad, y, { size: 96, weight: 700, color: '#fff', maxW: W - 2 * pad - bs, tracking: -0.03 })

  y += 48
  ctx.fillStyle = white(0.45)
  ctx.fillRect(pad, y, W - 2 * pad, 3)

  // Kennzahlen als Spalten: Wert groß, Beschriftung klein darunter. Breite nach Inhalt, Abstand gleichmäßig
  // (erste Spalte links bündig, letzte rechts) – lange Werte wie „48,3 t“ stoßen nicht an die nächste Spalte.
  const stats = stickerStats(card)
  const avail = W - 2 * pad
  const minGap = 40
  let vs = 84
  const widths = (size: number) =>
    stats.map((st) => {
      setFont(ctx, 700, size, -0.035)
      const vw = ctx.measureText(st.value).width
      setFont(ctx, 600, 26, 0.08)
      return Math.max(vw, ctx.measureText(st.label.toUpperCase()).width)
    })
  let ws = widths(vs)
  while (vs > 48 && ws.reduce((a, b) => a + b, 0) + minGap * (stats.length - 1) > avail) ws = widths((vs -= 4))
  const used = ws.reduce((a, b) => a + b, 0)
  const gapX = stats.length > 1 ? Math.max(minGap, (avail - used) / (stats.length - 1)) : 0
  y += 56 + vs * 0.78
  let x = pad
  stats.forEach((st, i) => {
    fitText(ctx, st.value, x, y, { size: vs, weight: 700, color: '#fff', maxW: ws[i] + 2, tracking: -0.035, min: 40 })
    fitText(ctx, st.label.toUpperCase(), x, y + 48, {
      size: 26,
      weight: 600,
      color: white(0.8),
      maxW: Math.max(ws[i], avail / stats.length - minGap),
      tracking: 0.08,
    })
    x += ws[i] + gapX
  })
  y += 48

  // Woche (Mo–So) bzw. Monat als feine Striche – trainiert weiß, sonst blass
  const shape = card.shape
  if (shape && (shape.kind === 'week' || shape.kind === 'days')) {
    y += 52
    const n = shape.days.length
    const gap = shape.kind === 'week' ? 14 : 6
    const cw = (W - 2 * pad - gap * (n - 1)) / n
    const h = 14
    shape.days.forEach((d, i) => {
      const done = typeof d === 'string' ? d === 'done' : d.done
      const later = typeof d === 'string' && d === 'later'
      ctx.fillStyle = done ? '#fff' : white(later ? 0.12 : 0.3)
      rr(ctx, pad + i * (cw + gap), y, cw, h, h / 2)
      ctx.fill()
    })
    if (shape.kind === 'week') {
      ctx.textAlign = 'center'
      shape.days.forEach((d, i) => {
        setFont(ctx, d.today ? 700 : 600, 24)
        ctx.fillStyle = d.today ? '#fff' : white(0.75)
        ctx.fillText(d.label, pad + i * (cw + gap) + cw / 2, y + h + 34)
      })
      ctx.textAlign = 'left'
      y += h + 34
    } else y += h
  }

  const note = stickerNote(card)
  if (note) {
    y += 64
    fitText(ctx, note, pad, y, { size: 32, weight: 500, color: white(0.88), maxW: W - 2 * pad })
  }

  // App-Name klein: Hantel (wie im App-Symbol) in Weiß, daneben der Name
  y += 64
  const s = 56 / 64
  ctx.fillStyle = '#fff'
  for (const [rx, ry, rw, rh, r] of [
    [10, 27, 8, 10, 2],
    [46, 27, 8, 10, 2],
    [18, 29, 6, 6, 1],
    [40, 29, 6, 6, 1],
    [24, 30, 16, 4, 2],
  ]) {
    rr(ctx, pad + (rx - 10) * s, y - 10 + (ry - 32) * s, rw * s, rh * s, r * s)
    ctx.fill()
  }
  setFont(ctx, 600, 30)
  ctx.fillStyle = white(0.88)
  ctx.textBaseline = 'middle'
  ctx.fillText(SHARE_BRAND, pad + 44 * s + 18, y - 9)
  ctx.textBaseline = 'alphabetic'
  y += 48

  // auf die genutzte Höhe zuschneiden
  const out = document.createElement('canvas')
  out.width = W
  out.height = Math.ceil(y)
  out.getContext('2d')!.drawImage(c, 0, 0)
  return new Promise((resolve, reject) =>
    out.toBlob((b) => (b ? resolve(b) : reject(new Error('Bild konnte nicht erstellt werden'))), 'image/png'),
  )
}
