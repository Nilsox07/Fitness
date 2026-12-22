// Seiten des Rückblicks zeichnen (Canvas 1080×1920). `t` = Sekunden seit Erscheinen der Seite: dieselbe
// Zeichnung läuft animiert in der App und liefert mit t = Infinity das fertige Bild zum Teilen.
// Gestaltung: vollflächiger Grund (Akzent, Schwarz oder Grau im Wechsel), riesige Schrift, je Seite eine
// eigene Form der Daten. Inhalte zwischen y 200 und 1730 – darüber/darunter liegen die Leisten der Story-Apps.

import {
  WEEKDAYS,
  bestMonth,
  sessionsNote,
  summaryStats,
  weightCompare,
  type Recap,
  type RecapSlide,
  type RecapTone,
} from './recap'
import { SHARE_BRAND, volumeParts, volumeStat, wrapTwoLines } from './shareCard'
import { currentAccent, ensureFont, fitText, rr, setFont, type Ctx } from './shareRender'

export const RECAP_W = 1080
export const RECAP_H = 1920
/** Danach steht jede Seite still. */
export const RECAP_SETTLE_S = 2.6

const W = RECAP_W
const H = RECAP_H
const X = 84
const IW = W - 2 * X
const INK = '17, 17, 19'
const WHITE = '255, 255, 255'

interface Tone {
  bg: string
  fg: string
  /** Schriftfarbe mit Deckkraft */
  a: (alpha: number) => string
  /** Hervorhebung und Schrift darauf */
  mark: string
  onMark: string
  /** große Gegenfläche (Scheibe hinter Buddy) */
  disc: string
}

function toneOf(tone: RecapTone): Tone {
  const acc = currentAccent()
  const triple = (s: string) =>
    s
      .trim()
      .split(/[\s,]+/)
      .join(', ')
  const accent = `rgb(${triple(acc.base)})`
  const on = triple(acc.onAccent)
  if (tone === 'accent')
    return {
      bg: accent,
      fg: `rgb(${on})`,
      a: (x) => `rgba(${on}, ${x})`,
      mark: `rgb(${on})`,
      onMark: accent,
      disc: `rgb(${INK})`,
    }
  const fg = tone === 'dark' ? WHITE : INK
  return {
    bg: tone === 'dark' ? `rgb(${INK})` : 'rgb(242, 242, 244)',
    fg: `rgb(${fg})`,
    a: (x) => `rgba(${fg}, ${x})`,
    mark: accent,
    onMark: `rgb(${on})`,
    disc: tone === 'dark' ? 'rgb(50, 50, 56)' : `rgb(${INK})`,
  }
}

// ---------------------------------------------------------------- Bewegung

const clamp = (v: number) => Math.min(1, Math.max(0, v))
/** weich auslaufend */
const ease = (t: number, delay: number, dur = 0.7) => 1 - (1 - clamp((t - delay) / dur)) ** 4
/** federt leicht über */
const pop = (t: number, delay: number, dur = 0.55) => {
  const x = clamp((t - delay) / dur)
  return x === 0 ? 0 : x === 1 ? 1 : 1 + 2.4 * (x - 1) ** 3 + 1.4 * (x - 1) ** 2
}

/** Inhalt steigt auf und blendet ein. */
function up(ctx: Ctx, p: number, draw: () => void, dist = 70) {
  if (p <= 0) return
  ctx.save()
  ctx.globalAlpha *= clamp(p * 1.4)
  ctx.translate(0, (1 - p) * dist)
  draw()
  ctx.restore()
}

interface Scene {
  ctx: Ctx
  r: Recap
  t: number
  c: Tone
  buddy: HTMLImageElement | null
}

// ---------------------------------------------------------------- Bausteine

/** Kopf: kleine Zeile und große Überschrift (bis zwei Zeilen). Liefert die Unterkante. */
function head(s: Scene, kicker: string, title: string, size = 104): number {
  const { ctx, t, c } = s
  ctx.textAlign = 'left'
  up(ctx, ease(t, 0.05), () =>
    fitText(ctx, kicker.toUpperCase(), X, 262, { size: 34, weight: 600, color: c.a(0.6), maxW: IW, tracking: 0.08 }),
  )
  setFont(ctx, 700, size, -0.04)
  const lines = wrapTwoLines(title, IW, (x) => ctx.measureText(x).width)
  lines.forEach((l, i) =>
    up(ctx, ease(t, 0.15 + i * 0.08), () =>
      fitText(ctx, l, X, 270 + size * (1 + i * 1.02), { size, weight: 700, color: c.fg, maxW: IW, tracking: -0.04 }),
    ),
  )
  return 270 + size * (1 + (lines.length - 1) * 1.02) + size * 0.24
}

function brand(s: Scene) {
  const { ctx, c, r } = s
  setFont(ctx, 600, 32)
  ctx.fillStyle = c.a(0.55)
  ctx.textAlign = 'left'
  ctx.fillText(SHARE_BRAND, X, 1716)
  ctx.textAlign = 'right'
  ctx.fillText(r.kind === 'year' ? r.year : `${r.title} ${r.year}`, W - X, 1716)
  ctx.textAlign = 'left'
}

/** Riesige Zahl mit kleiner Einheit daneben; zählt hoch. */
function giant(
  s: Scene,
  value: number,
  y: number,
  o: { size: number; unit?: string; decimals?: number; delay?: number },
) {
  const { ctx, t, c } = s
  const f = (v: number) =>
    v.toLocaleString('de-DE', { minimumFractionDigits: o.decimals ?? 0, maximumFractionDigits: o.decimals ?? 0 })
  // Größe nach dem Endwert – sonst springt die Schrift beim Hochzählen
  let size = o.size
  const width = () => {
    setFont(ctx, 700, size * 0.26, -0.02)
    const u = o.unit ? ctx.measureText(o.unit).width + size * 0.07 : 0
    setFont(ctx, 700, size, -0.055)
    return ctx.measureText(f(value)).width + u
  }
  while (width() > IW && size > 120) size -= 8
  const p = ease(t, o.delay ?? 0.3, 1.1)
  up(
    ctx,
    ease(t, o.delay ?? 0.3, 0.6),
    () => {
      setFont(ctx, 700, size, -0.055)
      ctx.fillStyle = c.fg
      const text = f(p >= 1 ? value : value * p)
      ctx.fillText(text, X - size * 0.045, y)
      const w = ctx.measureText(text).width
      if (o.unit) {
        setFont(ctx, 700, size * 0.26, -0.02)
        ctx.fillStyle = c.a(0.6)
        ctx.fillText(o.unit, X + w + size * 0.02, y)
      }
    },
    120,
  )
}

/** Aussage unter den Daten, groß und bis zu zwei Zeilen; `y` = Grundlinie der letzten Zeile. */
function claim(s: Scene, text: string, y: number, delay = 1, size = 62) {
  const { ctx, t, c } = s
  setFont(ctx, 600, size, -0.025)
  const lines = wrapTwoLines(text, IW, (x) => ctx.measureText(x).width)
  lines.forEach((l, i) =>
    up(ctx, ease(t, delay + i * 0.08), () =>
      fitText(ctx, l, X, y - (lines.length - 1 - i) * size * 1.15, {
        size,
        weight: 600,
        color: c.fg,
        maxW: IW,
        tracking: -0.025,
      }),
    ),
  )
}

// ---------------------------------------------------------------- Seiten

/** Titelseite: riesiger Name, unten geht eine Scheibe mit Ringlinien auf, Buddy hüpft hervor. */
function intro(s: Scene) {
  const { ctx, t, c, r, buddy } = s
  const cy = 1560
  const rise = ease(t, 0.1, 0.9)
  const R = 470
  const y = cy + (1 - rise) * 700
  ctx.save()
  ctx.lineWidth = 3
  for (let i = 1; i <= 9; i++) {
    const p = ease(t, 0.25 + i * 0.07, 1)
    if (p <= 0) continue
    ctx.strokeStyle = c.a(0.26 * (1 - i / 11) * p)
    ctx.beginPath()
    ctx.arc(W / 2, y, R + i * 62 * p, 0, Math.PI * 2)
    ctx.stroke()
  }
  ctx.restore()
  ctx.fillStyle = c.disc
  ctx.beginPath()
  ctx.arc(W / 2, y, R, 0, Math.PI * 2)
  ctx.fill()
  if (buddy) {
    const p = pop(t, 0.65, 0.7)
    const bs = 560
    ctx.save()
    ctx.translate(W / 2, y + 90)
    ctx.scale(Math.max(0.001, p), Math.max(0.001, p))
    ctx.drawImage(buddy, -bs / 2, -bs * 0.72, bs, bs)
    ctx.restore()
  }
  up(ctx, ease(t, 0.15), () =>
    fitText(ctx, r.kind === 'year' ? 'MEIN JAHR' : 'MEIN MONAT', X, 280, {
      size: 40,
      weight: 600,
      color: c.a(0.7),
      maxW: IW,
      tracking: 0.08,
    }),
  )
  const line = (text: string, base: number, size: number, color: string, delay: number) =>
    up(
      ctx,
      ease(t, delay, 0.8),
      () =>
        fitText(ctx, text, X - size * 0.04, base, {
          size,
          weight: 700,
          color,
          maxW: IW + 20,
          tracking: -0.055,
          min: 100,
        }),
      160,
    )
  if (r.kind === 'year') line(r.year, 660, 460, c.fg, 0.25)
  else {
    line(r.title, 480, 240, c.fg, 0.25)
    line(r.year, 690, 240, c.a(0.35), 0.35)
  }
}

/** Trainings: Riesenzahl; Monat als Kalender, Jahr als Punktraster (Zeile = Monat). */
function sessions(s: Scene) {
  const { ctx, t, c, r } = s
  head(s, 'Du warst da', r.sessions === 1 ? 'Training' : 'Trainings')
  giant(s, r.sessions, 860, { size: 520 })
  if (r.kind === 'year') {
    const labelW = 62
    const top = 960
    const cell = (IW - labelW) / 31
    const rowH = 44
    r.days.forEach((days, m) => {
      const y = top + m * rowH
      up(
        ctx,
        ease(t, 0.5 + m * 0.05),
        () => {
          setFont(ctx, 600, 26)
          ctx.fillStyle = c.a(0.5)
          ctx.fillText('JFMAMJJASOND'[m], X, y + 10)
        },
        0,
      )
      days.forEach((d, i) => {
        const p = d === 'done' ? pop(t, 0.6 + m * 0.07 + i * 0.012, 0.45) : ease(t, 0.5 + m * 0.05)
        if (p <= 0) return
        ctx.fillStyle = d === 'done' ? c.mark : c.a((d === 'later' ? 0.07 : 0.16) * p)
        ctx.beginPath()
        ctx.arc(X + labelW + cell * (i + 0.5), y, (d === 'done' ? 12.5 : 8) * (d === 'done' ? p : 1), 0, Math.PI * 2)
        ctx.fill()
      })
    })
    claim(s, sessionsNote(r), 1600, 1.4)
    return
  }
  const days = r.days[0]
  const [y0, m0] = r.key.split('-').map(Number)
  const lead = (new Date(y0, m0 - 1, 1).getDay() + 6) % 7
  const gap = 16
  const cw = (IW - gap * 6) / 7
  const rows = Math.ceil((lead + days.length) / 7)
  const ch = Math.min(96, (560 - gap * (rows - 1)) / rows)
  days.forEach((d, i) => {
    const k = lead + i
    const x = X + (k % 7) * (cw + gap)
    const y = 940 + Math.floor(k / 7) * (ch + gap)
    const done = d === 'done'
    const p = done ? pop(t, 0.6 + i * 0.03) : ease(t, 0.4 + i * 0.012)
    if (p <= 0) return
    ctx.save()
    ctx.translate(x + cw / 2, y + ch / 2)
    if (done) ctx.scale(p, p)
    else ctx.globalAlpha = p
    ctx.fillStyle = done ? c.mark : c.a(d === 'later' ? 0.05 : 0.1)
    rr(ctx, -cw / 2, -ch / 2, cw, ch, 28)
    ctx.fill()
    setFont(ctx, done ? 700 : 500, 34)
    ctx.textAlign = 'center'
    ctx.fillStyle = done ? c.onMark : c.a(d === 'later' ? 0.25 : 0.4)
    ctx.fillText(`${i + 1}`, 0, 12)
    ctx.restore()
  })
  claim(s, sessionsNote(r), 1610, 1.4)
}

/** Volumen: Langhantel, auf die von beiden Seiten Scheiben rutschen. */
function volume(s: Scene) {
  const { ctx, t, c, r } = s
  head(s, 'Bewegtes Gewicht', 'Alles zusammen')
  const raw = volumeStat(r.volume)
  const tons = raw.label === 'Tonnen'
  const num = tons ? r.volume / 1000 : r.volume
  // gleiche Rundung wie überall in der App
  const dec = raw.value.includes(',') ? raw.value.split(',')[1].length : 0
  giant(s, num, 820, { size: 460, unit: volumeParts(r.volume).unit, decimals: dec })
  const cy = 1180
  const bar = ease(t, 0.4, 0.8)
  ctx.fillStyle = c.a(0.28)
  rr(ctx, W / 2 - (W / 2 + 40) * bar, cy - 13, (W + 80) * bar, 26, 13)
  ctx.fill()
  // Griff
  ctx.fillStyle = c.fg
  rr(ctx, W / 2 - 130 * bar, cy - 17, 260 * bar, 34, 17)
  ctx.fill()
  const plates = [
    { h: 420, w: 84 },
    { h: 420, w: 84 },
    { h: 310, w: 66 },
    { h: 210, w: 50 },
  ]
  for (const side of [-1, 1]) {
    let x = 160
    plates.forEach((p, i) => {
      const k = pop(t, 0.7 + i * 0.16, 0.5)
      if (k <= 0) return
      const px = x + (1 - k) * 420
      rr(ctx, side < 0 ? W / 2 - px - p.w : W / 2 + px, cy - p.h / 2, p.w, p.h, 26)
      // erst deckend, damit die Stange nicht durchscheint
      ctx.fillStyle = c.bg
      ctx.fill()
      ctx.fillStyle = i === 0 ? c.mark : i === 1 ? c.fg : c.a(i === 2 ? 0.55 : 0.3)
      ctx.fill()
      x += p.w + 12
    })
  }
  claim(s, weightCompare(r.volume) ?? '', 1610, 1.4, 76)
}

/** Stärkster Monat: zwölf Säulen, die beste sticht heraus. */
function months(s: Scene) {
  const { ctx, t, c, r } = s
  const b = bestMonth(r)
  head(s, 'Dein stärkster Monat', b.name, 170)
  const gap = 16
  const cw = (IW - gap * 11) / 12
  const base = 1430
  const tall = 780
  b.all.forEach((n, i) => {
    const best = i === b.index
    const h = Math.max(cw, (n / Math.max(1, b.sessions)) * tall) * pop(t, 0.35 + i * 0.06, 0.7)
    if (h <= 0) return
    const x = X + i * (cw + gap)
    ctx.fillStyle = best ? c.mark : c.a(n ? 0.22 : 0.09)
    rr(ctx, x, base - h, cw, h, cw / 2)
    ctx.fill()
    ctx.textAlign = 'center'
    setFont(ctx, best ? 700 : 600, 32)
    ctx.fillStyle = best ? c.fg : c.a(0.5)
    ctx.fillText('JFMAMJJASOND'[i], x + cw / 2, base + 56)
    ctx.textAlign = 'left'
  })
  claim(s, `${b.sessions} Trainings in einem Monat`, 1610, 1.3)
}

/** Top-Übungen: drei Balken, Platz 1 am größten. */
function exercises(s: Scene) {
  const { ctx, t, c, r } = s
  const y0 = Math.max(560, head(s, 'Dein Klassiker', r.top[0].name, 130) + 70)
  const max = r.top[0].sets
  const heights = [360, 290, 250]
  const total = heights.slice(0, r.top.length).reduce((a, h) => a + h + 28, 0)
  let y = y0 + Math.max(0, (1620 - y0 - total) / 2)
  r.top.forEach((e, i) => {
    const h = heights[i]
    const y0i = y
    const p = ease(t, 0.4 + i * 0.18, 0.9)
    const w = Math.max(IW * 0.44, IW * (e.sets / max)) * p
    ctx.fillStyle = i === 0 ? c.mark : c.a(i === 1 ? 0.2 : 0.12)
    rr(ctx, X, y, w, h, 48)
    ctx.fill()
    const full = Math.max(IW * 0.44, IW * (e.sets / max))
    up(
      ctx,
      ease(t, 0.75 + i * 0.18),
      () => {
        const col = i === 0 ? c.onMark : c.fg
        const size = [190, 130, 104][i]
        const by = y0i + h / 2 + size * 0.36 + (i ? 26 : 0)
        const nw = fitText(ctx, `${e.sets}`, X + 44, by, {
          size,
          weight: 700,
          color: col,
          maxW: full * 0.6,
          tracking: -0.05,
        })
        setFont(ctx, 600, 34)
        ctx.fillStyle = col
        ctx.globalAlpha *= 0.65
        ctx.fillText('Sätze', X + 44 + nw + 16, by)
      },
      30,
    )
    // Name über dem Balken rechts bzw. im Balken oben
    up(
      ctx,
      ease(t, 0.75 + i * 0.18),
      () =>
        i > 0 &&
        fitText(ctx, e.name, X + 44, y0i + 68, {
          size: 40,
          weight: 600,
          color: c.fg,
          maxW: full - 80,
          tracking: -0.01,
        }),
      30,
    )
    y += h + 28
  })
}

/** Steigerung: zwei Säulen – vorher und jetzt. */
function gains(s: Scene) {
  const { ctx, t, c, r } = s
  const g = r.gains[0]
  const kg = (n: number) => n.toLocaleString('de-DE', { maximumFractionDigits: 2 })
  head(s, 'Stärker geworden', g.name, 112)
  const gap = 32
  const cw = (IW - gap) / 2
  const base = 1470
  const tall = 850
  // ehrliche Verhältnisse, aber der kleinere Balken bleibt sichtbar
  const hs = [Math.max(240, tall * (g.from / g.to)), tall]
  ;[g.from, g.to].forEach((v, i) => {
    const h = hs[i] * pop(t, 0.35 + i * 0.3, 0.8)
    if (h <= 0) return
    const x = X + i * (cw + gap)
    ctx.fillStyle = i ? c.mark : c.a(0.13)
    rr(ctx, x, base - h, cw, h, 60)
    ctx.fill()
    up(
      ctx,
      ease(t, 0.7 + i * 0.3),
      () => {
        const col = i ? c.onMark : c.fg
        ctx.globalAlpha *= i ? 1 : 0.7
        fitText(ctx, kg(v), x + 44, base - 100, {
          size: 150,
          weight: 700,
          color: col,
          maxW: cw - 88,
          tracking: -0.055,
        })
        setFont(ctx, 600, 36)
        ctx.fillText(i ? 'kg jetzt' : 'kg vorher', x + 48, base - 46)
        if (i) {
          fitText(ctx, `+${kg(Math.round((g.to - g.from) * 100) / 100)} kg`, x + 44, base - tall + 104, {
            size: 72,
            weight: 700,
            color: col,
            maxW: cw - 88,
            tracking: -0.03,
          })
        }
      },
      40,
    )
  })
  const more = r.gains.length - 1
  claim(
    s,
    more > 0 ? `${more} weitere ${more === 1 ? 'Übung' : 'Übungen'} gesteigert` : 'Mehr als je zuvor',
    1610,
    1.4,
    56,
  )
}

/** Lieblingstag: sieben Säulen Mo–So. */
function weekday(s: Scene) {
  const { ctx, t, c, r } = s
  const max = Math.max(...r.weekdays)
  const best = r.weekdays.indexOf(max)
  head(s, 'Dein Tag', WEEKDAYS[best], 190)
  const gap = 20
  const cw = (IW - gap * 6) / 7
  const base = 1430
  r.weekdays.forEach((n, i) => {
    const h = Math.max(cw, (n / max) * 760) * pop(t, 0.35 + i * 0.08, 0.7)
    if (h <= 0) return
    const x = X + i * (cw + gap)
    ctx.fillStyle = i === best ? c.mark : c.a(n ? 0.18 : 0.08)
    rr(ctx, x, base - h, cw, h, 44)
    ctx.fill()
    ctx.textAlign = 'center'
    if (n && h > 100) {
      setFont(ctx, 700, 48, -0.03)
      ctx.fillStyle = i === best ? c.onMark : c.fg
      ctx.fillText(`${n}`, x + cw / 2, base - h + 78)
    }
    setFont(ctx, i === best ? 700 : 600, 36)
    ctx.fillStyle = i === best ? c.fg : c.a(0.5)
    ctx.fillText(WEEKDAYS[i].slice(0, 2), x + cw / 2, base + 60)
    ctx.textAlign = 'left'
  })
  claim(s, `${max} von ${r.sessions} Trainings`, 1610, 1.3)
}

/** Essen: eingetragene Tage groß, Eiweißziel als Tacho. */
function food(s: Scene) {
  const { ctx, t, c, r } = s
  const f = r.food!
  head(s, 'Gut im Blick', 'Tage Essen eingetragen')
  giant(s, f.days, 940, { size: 430 })
  if (f.proteinDays) {
    const R = 290
    const cx = W / 2
    const cy = 1400
    ctx.lineCap = 'round'
    ctx.lineWidth = 74
    ctx.strokeStyle = c.a(0.14)
    ctx.beginPath()
    ctx.arc(cx, cy, R, Math.PI, 2 * Math.PI)
    ctx.stroke()
    const p = ease(t, 0.6, 1.2) * (f.proteinDays / f.days)
    if (p > 0) {
      ctx.strokeStyle = c.mark
      ctx.beginPath()
      ctx.arc(cx, cy, R, Math.PI, Math.PI * (1 + p))
      ctx.stroke()
    }
    up(ctx, ease(t, 0.9), () => {
      ctx.textAlign = 'center'
      fitText(ctx, `${f.proteinDays}×`, cx, cy - 40, {
        size: 140,
        weight: 700,
        color: c.fg,
        maxW: 420,
        tracking: -0.05,
      })
      fitText(ctx, 'Eiweißziel geschafft', cx, cy + 16, { size: 36, weight: 600, color: c.a(0.6), maxW: 460 })
      ctx.textAlign = 'left'
    })
  }
  if (f.favorite) claim(s, `Dauergast: ${f.favorite}`, 1610, 1.4, 56)
}

/** Ausdauer: eine Strecke zeichnet sich über das ganze Bild. */
function cardio(s: Scene) {
  const { ctx, t, c, r } = s
  const k = r.cardio!
  head(s, 'Unterwegs', k.count === 1 ? 'Eine Einheit' : `${k.count} Einheiten`)
  giant(s, k.km, 800, { size: 430, unit: 'km', decimals: Number.isInteger(k.km) ? 0 : 1 })
  const p = ease(t, 0.5, 1.8)
  const at = (u: number) => ({
    x: -60 + u * (W - 90),
    y: 1200 + Math.sin(u * 7.2 + 0.4) * 170 * (0.55 + u * 0.5) - u * 60,
  })
  const path = (to: number) => {
    ctx.beginPath()
    for (let i = 0; i <= 120; i++) {
      const q = at((i / 120) * to)
      if (i) ctx.lineTo(q.x, q.y)
      else ctx.moveTo(q.x, q.y)
    }
  }
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  ctx.lineWidth = 44
  ctx.strokeStyle = c.a(0.1)
  path(1)
  ctx.stroke()
  if (p > 0) {
    ctx.strokeStyle = c.mark
    path(p)
    ctx.stroke()
    const e = at(p)
    ctx.fillStyle = c.fg
    ctx.beginPath()
    ctx.arc(e.x, e.y, 46, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = c.bg
    ctx.beginPath()
    ctx.arc(e.x, e.y, 18, 0, Math.PI * 2)
    ctx.fill()
  }
  if (k.hours >= 1) claim(s, `${k.hours} ${k.hours === 1 ? 'Stunde' : 'Stunden'} in Bewegung`, 1610, 1.4)
}

/** Plakat am Ende: alles auf einen Blick. */
function summary(s: Scene) {
  const { ctx, t, c, r, buddy } = s
  const bs = buddy ? 230 : 0
  // Buddy auf dunkler Scheibe oben rechts (auf dem Akzent-Grund sonst unsichtbar)
  if (buddy) {
    const p = Math.max(0.001, pop(t, 0.3, 0.7))
    ctx.save()
    ctx.translate(W - X - bs / 2, 330)
    ctx.scale(p, p)
    ctx.fillStyle = c.disc
    ctx.beginPath()
    ctx.arc(0, 0, bs / 2 + 8, 0, Math.PI * 2)
    ctx.fill()
    ctx.drawImage(buddy, -bs * 0.42, -bs * 0.44, bs * 0.84, bs * 0.84)
    ctx.restore()
  }
  const maxW = IW - bs - 40
  up(ctx, ease(t, 0.05), () =>
    fitText(ctx, r.kind === 'year' ? 'MEIN JAHR' : `MEIN MONAT · ${r.year}`, X, 262, {
      size: 34,
      weight: 600,
      color: c.a(0.6),
      maxW,
      tracking: 0.08,
    }),
  )
  up(ctx, ease(t, 0.15), () =>
    fitText(ctx, r.title, X - 6, 430, { size: 170, weight: 700, color: c.fg, maxW, tracking: -0.05 }),
  )
  giant(s, r.sessions, 860, { size: 440, unit: r.sessions === 1 ? 'Training' : 'Trainings', delay: 0.25 })
  // Tage bzw. Monate als feines Muster
  const cells = r.kind === 'year' ? bestMonth(r).all : r.days[0].map((d) => (d === 'done' ? 1 : 0))
  const max = Math.max(1, ...cells)
  const gap = r.kind === 'year' ? 14 : 8
  const cw = (IW - gap * (cells.length - 1)) / cells.length
  cells.forEach((n, i) => {
    const h = Math.max(20, (n / max) * 120) * ease(t, 0.5 + i * 0.02)
    ctx.fillStyle = n ? c.mark : c.a(0.18)
    rr(ctx, X + i * (cw + gap), 1060 - h, cw, h, Math.min(cw / 2, 14))
    ctx.fill()
  })
  // Zahlen in zwei Spalten mit feinen Linien
  const stats = summaryStats(r)
  const rows = stats.length / 2
  const rowH = 172
  const top = 1112
  stats.forEach((st, i) => {
    const row = Math.floor(i / 2)
    const x = X + (i % 2) * (IW / 2 + 16)
    const y = top + row * rowH
    up(ctx, ease(t, 0.7 + i * 0.07), () => {
      ctx.fillStyle = c.a(0.2)
      ctx.fillRect(x, y, IW / 2 - 16, 3)
      fitText(ctx, st.value, x, y + 100, {
        size: 88,
        weight: 700,
        color: c.fg,
        maxW: IW / 2 - 24,
        tracking: -0.045,
      })
      fitText(ctx, st.label, x, y + 144, { size: 32, weight: 500, color: c.a(0.65), maxW: IW / 2 - 24 })
    })
  })
  if (r.top[0] && rows < 3) claim(s, `Am liebsten: ${r.top[0].name}`, 1600, 1.2, 54)
}

const DRAW: Record<RecapSlide, (s: Scene) => void> = {
  intro,
  sessions,
  volume,
  bestMonth: months,
  exercises,
  gains,
  weekday,
  food,
  cardio,
  summary,
}

/** Eine Seite zeichnen; der Canvas darf beliebig groß sein (9:16). */
export function drawRecapSlide(
  canvas: HTMLCanvasElement,
  o: { recap: Recap; slide: RecapSlide; tone: RecapTone; t: number; buddy: HTMLImageElement | null },
) {
  const ctx = canvas.getContext('2d') as Ctx | null
  if (!ctx) return
  const c = toneOf(o.tone)
  ctx.setTransform(canvas.width / W, 0, 0, canvas.height / H, 0, 0)
  ctx.globalAlpha = 1
  ctx.textBaseline = 'alphabetic'
  ctx.fillStyle = c.bg
  ctx.fillRect(0, 0, W, H)
  const scene: Scene = { ctx, r: o.recap, t: o.t, c, buddy: o.buddy }
  ctx.save()
  DRAW[o.slide](scene)
  ctx.restore()
  if (o.slide !== 'intro') brand(scene)
}

/** Seite als fertiges Bild in voller Story-Größe. */
export async function renderRecapSlide(o: {
  recap: Recap
  slide: RecapSlide
  tone: RecapTone
  buddy: HTMLImageElement | null
}): Promise<Blob> {
  await ensureFont()
  const canvas = document.createElement('canvas')
  canvas.width = W
  canvas.height = H
  drawRecapSlide(canvas, { ...o, t: Infinity })
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Bild konnte nicht erstellt werden'))), 'image/png'),
  )
}
