// Widgets auf „Heute“ verschieben (Gedrückthalten → Ziehen) – reine Logik ohne DOM.
// Das Raster hat zwei Spalten; Widgets sind ganz breit, halb oder hoch (links über zwei Zeilen, siehe
// bentoLayout). Beim Ziehen wird für jede mögliche Einfügestelle das Raster nachgerechnet: Ziel ist die
// Stelle, deren Platz der Mitte der gezogenen Karte am nächsten liegt. Weil das nur von der Fingerposition
// abhängt (nicht von der gerade gezeigten Reihenfolge), springt nichts hin und her.
// Getestet in dashboardDrag.test.ts.

import { bentoLayout, moveItem, widgetDef, type WidgetDef, type WidgetId } from './dashboard'

export interface DragItem {
  id: WidgetId
  /** Gemessene Höhe in px. 0 = ausgeblendet (Widget zeigt gerade nichts) – belegt keinen Platz. */
  h: number
}

export interface GridGeom {
  /** Breite der linken und rechten Spalte in px */
  cols: readonly [number, number]
  /** Abstand zwischen Spalten und Zeilen in px */
  gap: number
}

export interface Slot {
  x: number
  y: number
  w: number
  h: number
}

type DefOf = (id: WidgetId) => Pick<WidgetDef, 'size' | 'tall'>

/** Wie lange man drücken muss: auf „Heute“ bewusst lang (nichts passiert aus Versehen), im Bearbeiten-Modus kürzer. */
export const HOLD_MS = 450
export const HOLD_EDIT_MS = 250
/** Bewegt sich der Finger vorher weiter als das, ist es Scrollen. */
export const MOVE_SLOP = 8

/**
 * Platz jedes Widgets im Raster – wie CSS-Grid mit automatischer Platzierung (zwei Spalten, ohne „dense“).
 * Zeilenhöhe = höchstes Widget der Zeile; hohe Widgets verteilen Überhang auf ihre zwei Zeilen.
 * null = ausgeblendet.
 */
export function gridSlots(items: readonly DragItem[], geom: GridGeom, defOf: DefOf = widgetDef): (Slot | null)[] {
  const shapes = bentoLayout(
    items.map((i) => i.id),
    defOf,
  )
  const occ: boolean[][] = []
  const free = (r: number, c: number) => !occ[r]?.[c]
  let row = 0
  let col = 0
  const placed = items.map((it, i) => {
    if (it.h <= 0) return null
    const cs = shapes[i] === 'full' ? 2 : 1
    const rs = shapes[i] === 'tall' ? 2 : 1
    for (;;) {
      if (col + cs <= 2) {
        let ok = true
        for (let r = row; r < row + rs; r++) for (let c = col; c < col + cs; c++) if (!free(r, c)) ok = false
        if (ok) break
        col++
      } else {
        row++
        col = 0
      }
    }
    for (let r = row; r < row + rs; r++) for (let c = col; c < col + cs; c++) (occ[r] ??= [false, false])[c] = true
    return { row, col, cs, rs, h: it.h }
  })

  const rows: number[] = []
  for (const p of placed) if (p && p.rs === 1) rows[p.row] = Math.max(rows[p.row] ?? 0, p.h)
  for (const p of placed)
    if (p && p.rs === 2) {
      const a = rows[p.row] ?? 0
      const b = rows[p.row + 1] ?? 0
      const extra = p.h - (a + geom.gap + b)
      rows[p.row] = a + Math.max(0, extra) / 2
      rows[p.row + 1] = b + Math.max(0, extra) / 2
    }
  const top: number[] = []
  let y = 0
  for (let r = 0; r < rows.length; r++) {
    top[r] = y
    y += (rows[r] ?? 0) + geom.gap
  }
  const [w0, w1] = geom.cols
  return placed.map((p) => {
    if (!p) return null
    let h = 0
    for (let r = p.row; r < p.row + p.rs; r++) h += rows[r] ?? 0
    return {
      x: p.col === 0 ? 0 : w0 + geom.gap,
      y: top[p.row],
      w: p.cs === 2 ? w0 + geom.gap + w1 : p.col === 0 ? w0 : w1,
      h: h + geom.gap * (p.rs - 1),
    }
  })
}

/**
 * Wohin soll das gezogene Widget? Liefert den Index in der neuen Reihenfolge.
 * `items` ist die gerade gezeigte Reihenfolge (mit dem gezogenen Widget), `center` die Mitte der
 * gezogenen Karte in Raster-Koordinaten. `margin`: erst umstellen, wenn eine andere Stelle deutlich
 * näher liegt – so zittert nichts an der Grenze zwischen zwei Plätzen.
 */
export function dropTarget(
  items: readonly DragItem[],
  dragId: WidgetId,
  center: { x: number; y: number },
  geom: GridGeom,
  margin = 12,
  defOf: DefOf = widgetDef,
): number {
  const current = items.findIndex((i) => i.id === dragId)
  if (current < 0) return -1
  const dragged = items[current]
  const others = items.filter((_, i) => i !== current)
  let best = current
  let bestD = Infinity
  let bestH = Infinity
  let currentD = Infinity
  for (let k = 0; k <= others.length; k++) {
    const order = [...others.slice(0, k), dragged, ...others.slice(k)]
    const slots = gridSlots(order, geom, defOf)
    const s = slots[k]
    if (!s) continue
    const d = Math.hypot(center.x - (s.x + s.w / 2), center.y - (s.y + s.h / 2))
    // Gleich nah (z. B. ganz breites Widget zwischen oder nach zwei halben)? Dann die kompaktere Anordnung –
    // keine halben Kacheln, die allein in ihrer Zeile stehen.
    const height = Math.max(0, ...slots.map((x) => (x ? x.y + x.h : 0)))
    if (k === current) currentD = d
    if (d < bestD - 0.5 || (d <= bestD + 0.5 && height < bestH)) {
      bestD = d
      bestH = height
      best = k
    }
  }
  return currentD - bestD < margin ? current : best
}

/** Gezogenes Widget an Stelle `to` setzen (Reihenfolge der anderen bleibt). */
export function reorder(ids: readonly WidgetId[], id: WidgetId, to: number): WidgetId[] {
  return moveItem(ids, ids.indexOf(id), to)
}

/**
 * Automatisch scrollen, wenn der Finger nah am Rand ist: negativ = nach oben, positiv = nach unten
 * (px pro Bild). `top`/`bottom` sind die sichtbaren Ränder (unten über der schwebenden Leiste).
 */
export function autoScrollSpeed(y: number, top: number, bottom: number, zone = 80, max = 18): number {
  const up = (top + zone - y) / zone
  const down = (y - (bottom - zone)) / zone
  const depth = (v: number) => Math.min(1, Math.max(0, v))
  if (up > 0) return -Math.ceil(max * depth(up) ** 2)
  if (down > 0) return Math.ceil(max * depth(down) ** 2)
  return 0
}

/** Ist der Finger vor Ablauf der Haltezeit so weit gewandert, dass es Scrollen ist? */
export function movedTooFar(dx: number, dy: number, slop = MOVE_SLOP): boolean {
  return dx * dx + dy * dy > slop * slop
}

/**
 * Neue Reihenfolge der sichtbaren Widgets (`next`) in die ganze Liste (`all`) einsetzen. Gerade
 * ausgeblendete Widgets (in `all`, aber nicht in `shown` – z. B. Schlaf ohne Wert, Schlafenszeit vor
 * 16 Uhr) behalten ihren Platz. Was in `next` fehlt, ist entfernt; Neues kommt ans Ende.
 */
export function withShownOrder(
  all: readonly WidgetId[],
  shown: readonly WidgetId[],
  next: readonly WidgetId[],
): WidgetId[] {
  const inNext = new Set(next)
  const base = all.filter((id, i) => all.indexOf(id) === i && (inNext.has(id) || !shown.includes(id)))
  const fill = [...inNext].filter((id) => base.includes(id))
  const added = [...inNext].filter((id) => !base.includes(id))
  let q = 0
  return [...base.map((id) => (inNext.has(id) ? fill[q++] : id)), ...added]
}

/**
 * Eigene, noch nicht gespeicherte Reihenfolge mit dem gespeicherten Stand abgleichen (z. B. ein Widget
 * hat gerade keinen Wert mehr): eigene Reihenfolge behalten, Verschwundenes weglassen, Neues hinter
 * seinem Vorgänger aus dem gespeicherten Stand einfügen.
 */
export function reconcileOrder(local: readonly WidgetId[], layout: readonly WidgetId[]): WidgetId[] {
  const out = local.filter((id, i) => layout.includes(id) && local.indexOf(id) === i)
  layout.forEach((id, i) => {
    if (out.includes(id)) return
    const prev = layout
      .slice(0, i)
      .reverse()
      .find((p) => out.includes(p))
    out.splice(prev ? out.indexOf(prev) + 1 : 0, 0, id)
  })
  return out
}

export function sameOrder(a: readonly string[], b: readonly string[]): boolean {
  return a.length === b.length && a.every((x, i) => x === b[i])
}
