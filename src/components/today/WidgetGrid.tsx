// „Dein Tag“ auf Heute: Widgets im 2-Spalten-Raster mit Bearbeiten-Modus wie auf dem Android-Startbildschirm.
// Gedrückthalten hebt ein Widget an (Bearbeiten-Modus startet), es folgt dem Finger, die anderen rücken weich
// nach (FLIP). Im Bearbeiten-Modus zeigt ein angetipptes Widget Griffe: Ziehen ändert die Größe (rastet auf
// klein/breit/hoch/groß ein), unten in der Leiste geht es per Tipp. Kurz tippen öffnet sonst weiter das Widget,
// Wischen scrollt. Reine Logik (Plätze, Einrasten, Auto-Scroll, Reihenfolge) in lib/dashboard*.ts.

import {
  Fragment,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent as ReactPointerEvent,
} from 'react'
import { createPortal, flushSync } from 'react-dom'
import { useNavigate } from 'react-router-dom'
import { Minus, Plus } from 'lucide-react'
import type { TodaySummary } from '../../hooks/useToday'
import {
  SIZE_LABEL,
  SIZE_SPAN,
  placeWidgets,
  resizable,
  tidyOrder,
  widgetDef,
  withSize,
  type Cell,
  type SizeMap,
  type WidgetId,
  type WidgetSize,
} from '../../lib/dashboard'
import {
  HOLD_EDIT_MS,
  HOLD_MS,
  allowedSizes,
  autoScrollSpeed,
  dropTarget,
  movedTooFar,
  nudgeSize,
  reconcileOrder,
  reorder,
  sameOrder,
  snapSize,
  withShownOrder,
  type CellGeom,
  type GridGeom,
  type ResizeAxis,
} from '../../lib/dashboardDrag'
import { useBackClose } from '../../lib/backStack'
import { haptic } from '../../lib/native'
import { Label } from '../ui/f2'
import { renderWidget } from './Widgets'
import { SizeSwitch, WidgetPicker, type AddableWidget, type PickerGeom } from './WidgetPicker'

export type { AddableWidget } from './WidgetPicker'

/** Mindesthöhe einer Rasterzeile (klein/breit) – hoch/groß = zwei Zeilen + Abstand. */
const ROW_PX = 120
const GAP_PX = 12

/** Gezogenes Widget: schwebt mit fester Größe über dem Raster, sein Platz ist eine Lücke. */
interface Lifted {
  id: WidgetId
  order: WidgetId[]
  size: WidgetSize
  w: number
  h: number
}

/** Laufendes Ziehen (Werte, die sich jedes Bild ändern – ohne neu zu rendern). */
interface Live {
  id: WidgetId
  pointerId: number
  /** Wo der Finger die Karte gepackt hat */
  grabX: number
  grabY: number
  w: number
  h: number
  heights: Map<WidgetId, number>
  sizes: SizeMap
  geom: GridGeom
  start: WidgetId[]
  order: WidgetId[]
  x: number
  y: number
  raf: number
  scroller: HTMLElement | null
  /** Aus dem „Hinzufügen“-Sheet gehoben: beim Abbrechen wieder entfernen */
  added?: { size: WidgetSize | null }
}

/** Laufende Größenänderung an einem Griff. */
interface Resize {
  id: WidgetId
  pointerId: number
  axis: ResizeAxis
  side: 'left' | 'right'
  x0: number
  y0: number
  /** Widget beim Start, in Raster-Koordinaten */
  rect: { x: number; y: number; w: number; h: number }
  g: CellGeom
  full: number
  allowed: readonly WidgetSize[]
  start: WidgetSize
  current: WidgetSize
  moved: boolean
}

interface Press {
  id: WidgetId
  pointerId: number
  x: number
  y: number
  timer: ReturnType<typeof setTimeout>
}

const ADD_KEY = '__add'
const EASE = 'cubic-bezier(0.2, 0.8, 0.2, 1)'

function reducedMotion(): boolean {
  try {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches
  } catch {
    return false
  }
}

const sameSizes = (a: SizeMap, b: SizeMap) => {
  const ka = Object.keys(a)
  return ka.length === Object.keys(b).length && ka.every((k) => a[k as WidgetId] === b[k as WidgetId])
}

const sizeKey = (m: SizeMap) =>
  Object.keys(m)
    .sort()
    .map((k) => `${k}:${m[k as WidgetId]}`)
    .join(',')

/** Raster vermessen (Spaltenbreiten, Abstand). */
function measureGeom(grid: HTMLElement): GridGeom {
  const gr = grid.getBoundingClientRect()
  const cs = getComputedStyle(grid)
  const cols = cs.gridTemplateColumns.split(' ').map(parseFloat)
  const gap = parseFloat(cs.columnGap) || GAP_PX
  return { cols: [cols[0] || (gr.width - gap) / 2, cols[1] || (gr.width - gap) / 2], gap }
}

/** Griffe am ausgewählten Widget: Seite (Breite), unten (Höhe), Ecke (beides) – nur, wo sich etwas ändern kann. */
function handlesFor(id: WidgetId, cell: Cell): { axis: ResizeAxis; side: 'left' | 'right' }[] {
  const all = allowedSizes(id)
  const span = SIZE_SPAN[cell.size]
  const x = all.some((s) => SIZE_SPAN[s].cols !== span.cols)
  const y = all.some((s) => SIZE_SPAN[s].rows !== span.rows)
  // Rechts stehende schmale Widgets wachsen nach links
  const side = span.cols === 1 && cell.col === 1 ? 'left' : 'right'
  const out: { axis: ResizeAxis; side: 'left' | 'right' }[] = []
  if (x) out.push({ axis: 'x', side })
  if (y) out.push({ axis: 'y', side })
  if (x && y) out.push({ axis: 'xy', side })
  return out
}

export function WidgetGrid({
  layout,
  sizes,
  t,
  editing,
  onEditingChange,
  onChange,
  addable,
  style,
}: {
  /** Gezeigte Widgets in gespeicherter Reihenfolge */
  layout: WidgetId[]
  /** Selbst gewählte Größen (fehlt = automatisch) */
  sizes: SizeMap
  t: TodaySummary
  editing: boolean
  onEditingChange: (on: boolean) => void
  /** Neue Reihenfolge (und ggf. Größen) der gezeigten Widgets speichern – auch nach Entfernen/Hinzufügen */
  onChange: (next: WidgetId[], sizes?: SizeMap) => void
  addable: AddableWidget[]
  style?: CSSProperties
}) {
  const navigate = useNavigate()
  const sectionRef = useRef<HTMLElement>(null)
  const gridRef = useRef<HTMLDivElement>(null)
  const addRef = useRef<HTMLButtonElement>(null)
  const barRef = useRef<HTMLDivElement>(null)
  const contourRef = useRef<HTMLDivElement>(null)
  const els = useRef(new Map<WidgetId, HTMLDivElement>())
  // Eigene Änderung (verschoben, Größe, entfernt, hinzugefügt): sofort zeigen, bis der gespeicherte Stand nachzieht
  const [local, setLocal] = useState<WidgetId[] | null>(null)
  const [localSizes, setLocalSizes] = useState<SizeMap | null>(null)
  const [lifted, setLifted] = useState<Lifted | null>(null)
  const [adding, setAdding] = useState<PickerGeom | null>(null)
  // Beim Ziehen aus dem Sheet bleibt es (unsichtbar) offen, bis das Widget liegt – der Finger hängt noch daran
  const pickerEl = useRef<HTMLElement | null>(null)
  // Aus dem Sheet gezogen, aber noch nicht gespeichert: gehört schon zum Raster
  const [pendingAdd, setPendingAdd] = useState<WidgetId | null>(null)
  const [fresh, setFresh] = useState<WidgetId | null>(null)
  const [selected, setSelected] = useState<WidgetId | null>(null)
  const [resizing, setResizing] = useState<{ id: WidgetId; size: WidgetSize } | null>(null)
  // Widgets, die gerade nichts zeigen (Inhalt leer) – belegen keinen Platz
  const [emptyKey, setEmptyKey] = useState('')
  const empty = new Set(emptyKey.split(',').filter(Boolean) as WidgetId[])

  const known = pendingAdd && !layout.includes(pendingAdd) ? [...layout, pendingAdd] : layout
  const order = lifted?.order ?? (local ? reconcileOrder(local, known) : layout)
  const baseSizes = localSizes ?? sizes
  const curSizes = resizing ? withSize(baseSizes, resizing.id, resizing.size) : baseSizes
  const shown = order.filter((id) => !empty.has(id))
  const cells = placeWidgets(shown, curSizes)
  const cellOf = new Map(shown.map((id, i) => [id, cells[i]]))

  const press = useRef<Press | null>(null)
  const live = useRef<Live | null>(null)
  const rz = useRef<Resize | null>(null)
  const swallowUntil = useRef(0)
  const pendingFlip = useRef<Map<string, DOMRect> | null>(null)
  const focusAfter = useRef<WidgetId | null>(null)
  const viaPress = useRef(false)
  // Aufsteigen beim ersten Erscheinen – im Bearbeiten-Modus nicht mehr (verschobene Knoten würden es neu starten)
  const intro = useRef(!editing)
  const latest = useRef({ order, cellOf, baseSizes, empty, editing, onChange, onEditingChange })
  latest.current = { order, cellOf, baseSizes, empty, editing, onChange, onEditingChange }
  const listeners = useRef<{
    move: (e: PointerEvent) => void
    up: (e: PointerEvent) => void
    cancel: (e: PointerEvent) => void
  } | null>(null)

  useEffect(() => {
    if (editing) intro.current = false
    else setSelected(null)
  }, [editing])

  // Gespeicherter Stand hat die eigene Änderung übernommen (oder der Modus ist vorbei) → wieder ihm folgen
  const layoutKey = layout.join(',')
  useEffect(() => {
    if (pendingAdd && layout.includes(pendingAdd)) setPendingAdd(null)
    setLocal((l) => (l && (!editing || sameOrder(reconcileOrder(l, layout), layout)) ? null : l))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [layoutKey])
  const sizesKey = sizeKey(sizes)
  useEffect(() => {
    setLocalSizes((l) => (l && (!editing || sameSizes(l, sizes)) ? null : l))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sizesKey])

  // Über „Anpassen“, die Suche (?edit=1) oder den Knopf oben: zum Raster scrollen, falls es nicht im Blick ist
  useEffect(() => {
    if (!editing) return
    if (viaPress.current) {
      viaPress.current = false
      return
    }
    // Kurz warten: ?edit=1 wird gleich aus der Adresse entfernt, und dabei springt die Seite nach oben
    const timer = setTimeout(() => {
      const s = sectionRef.current
      const main = s?.closest('main')
      if (!s || !main) return
      const r = s.getBoundingClientRect()
      const m = main.getBoundingClientRect()
      if (r.top < m.top || r.top > m.top + m.height * 0.45)
        s.scrollIntoView({ block: 'start', behavior: reducedMotion() ? 'auto' : 'smooth' })
    }, 200)
    return () => clearTimeout(timer)
  }, [editing])

  // Android-Zurück und Escape: erst Ziehen/Größe abbrechen, dann Auswahl lösen, dann Modus beenden
  function back() {
    if (live.current) drop(true)
    else if (rz.current) endResize(true)
    else if (selected) setSelected(null)
    else onEditingChange(false)
  }
  useBackClose(back, editing)
  useEffect(() => {
    if (!editing) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !adding) back()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  // Während des Ziehens darf die Seite nicht scrollen: touchmove abfangen (React-Listener sind passiv)
  useEffect(() => {
    const g = gridRef.current
    if (!g) return
    const block = (e: TouchEvent) => {
      if (live.current && e.cancelable) e.preventDefault()
    }
    g.addEventListener('touchmove', block, { passive: false })
    return () => g.removeEventListener('touchmove', block)
  }, [])

  // Aufräumen beim Verlassen der Seite
  useEffect(
    () => () => {
      if (press.current) clearTimeout(press.current.timer)
      if (live.current) cancelAnimationFrame(live.current.raf)
      press.current = null
      live.current = null
      rz.current = null
      detach()
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  )

  // Leere Widgets erkennen (Inhalt null) – auch, wenn sie später etwas zeigen
  const observer = useRef<MutationObserver | null>(null)
  function checkEmpty() {
    const ids: string[] = []
    for (const [id, el] of els.current) {
      const w = el.querySelector(':scope > [data-w]')
      if (w && w.childElementCount === 0) ids.push(id)
    }
    const key = ids.sort().join(',')
    setEmptyKey((k) => (k === key ? k : key))
  }
  useEffect(() => {
    observer.current = new MutationObserver(() => checkEmpty())
    return () => observer.current?.disconnect()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // FLIP nach Entfernen/Hinzufügen/Pfeiltasten/Größe; leere Widgets prüfen
  useLayoutEffect(() => {
    for (const el of els.current.values()) {
      const w = el.querySelector(':scope > [data-w]')
      if (w) observer.current?.observe(w, { childList: true })
    }
    checkEmpty()
    const first = pendingFlip.current
    if (first) {
      pendingFlip.current = null
      play(first)
    }
    const f = focusAfter.current
    if (f) {
      focusAfter.current = null
      els.current.get(f)?.focus({ preventScroll: true })
    }
  })

  // ---------- FLIP: Positionen merken → umstellen → von alt nach neu gleiten ----------

  function snapshot(skip = live.current?.id): Map<string, DOMRect> {
    const m = new Map<string, DOMRect>()
    for (const [id, el] of els.current) if (id !== skip) m.set(id, el.getBoundingClientRect())
    if (addRef.current) m.set(ADD_KEY, addRef.current.getBoundingClientRect())
    return m
  }

  function play(first: Map<string, DOMRect>) {
    if (reducedMotion()) return
    const nodes: [string, HTMLElement][] = [...els.current].filter(([id]) => id !== live.current?.id && first.has(id))
    if (addRef.current && first.has(ADD_KEY)) nodes.push([ADD_KEY, addRef.current])
    for (const [, el] of nodes) {
      el.style.transition = 'none'
      el.style.transform = ''
    }
    const moved: HTMLElement[] = []
    for (const [id, el] of nodes) {
      const a = first.get(id)!
      const b = el.getBoundingClientRect()
      if (!b.width) continue
      const dx = a.left - b.left
      const dy = a.top - b.top
      if (Math.abs(dx) < 0.5 && Math.abs(dy) < 0.5) continue
      el.style.transform = `translate(${dx}px, ${dy}px)`
      moved.push(el)
    }
    if (!moved.length) return
    void gridRef.current?.offsetWidth
    for (const el of moved) {
      el.style.transition = `transform 260ms ${EASE}`
      el.style.transform = ''
      el.addEventListener('transitionend', () => (el.style.transition = ''), { once: true })
    }
  }

  // ---------- Gedrückthalten → Anheben → Ziehen → Ablegen ----------

  function attach() {
    if (listeners.current) return
    const l = { move: onMove, up: onUp, cancel: onCancel }
    listeners.current = l
    window.addEventListener('pointermove', l.move, true)
    window.addEventListener('pointerup', l.up, true)
    window.addEventListener('pointercancel', l.cancel, true)
  }

  function detach() {
    const l = listeners.current
    if (!l) return
    listeners.current = null
    window.removeEventListener('pointermove', l.move, true)
    window.removeEventListener('pointerup', l.up, true)
    window.removeEventListener('pointercancel', l.cancel, true)
  }

  function endPress() {
    if (press.current) clearTimeout(press.current.timer)
    press.current = null
    if (!live.current && !rz.current) detach()
  }

  function onPointerDown(e: ReactPointerEvent<HTMLDivElement>, id: WidgetId) {
    // Hängengebliebenes Ziehen (Maus außerhalb des Fensters losgelassen) ablegen; ein zweiter Finger stört nicht
    if (live.current) {
      if (e.pointerType === 'mouse') drop(false)
      return
    }
    if (press.current || rz.current || adding) return
    if (e.pointerType === 'mouse' && e.button !== 0) return
    // In Eingabefeldern bleibt langes Drücken fürs Einfügen/Markieren
    if ((e.target as HTMLElement).closest('input, textarea, select, [contenteditable="true"]')) return
    const hold = latest.current.editing ? HOLD_EDIT_MS : HOLD_MS
    press.current = {
      id,
      pointerId: e.pointerId,
      x: e.clientX,
      y: e.clientY,
      timer: setTimeout(lift, hold),
    }
    attach()
  }

  function onMove(e: PointerEvent) {
    if (rz.current) return resizeMove(e)
    const L = live.current
    if (L) {
      if (e.pointerId !== L.pointerId) return
      if (e.pointerType === 'mouse' && e.buttons === 0) return drop(false)
      L.x = e.clientX
      L.y = e.clientY
      return
    }
    const p = press.current
    // Vor Ablauf der Haltezeit bewegt → normales Scrollen
    if (p && e.pointerId === p.pointerId && movedTooFar(e.clientX - p.x, e.clientY - p.y)) endPress()
  }

  function onUp(e: PointerEvent) {
    if (rz.current) {
      if (e.pointerId === rz.current.pointerId) endResize(false)
    } else if (live.current) {
      if (e.pointerId === live.current.pointerId) drop(false)
    } else if (press.current?.pointerId === e.pointerId) endPress()
  }

  function onCancel(e: PointerEvent) {
    // Abbruch durch das System: Erreichtes behalten
    onUp(e)
  }

  /** Widget anheben und dem Finger folgen lassen. `added`: kommt gerade aus dem „Hinzufügen“-Sheet. */
  function startLive(
    id: WidgetId,
    pointer: { id: number; x: number; y: number },
    grab: { x: number; y: number } | null,
    added?: Live['added'],
  ) {
    const grid = gridRef.current
    const el = els.current.get(id)
    if (!grid || !el) return detach()
    const { order, cellOf, baseSizes, editing: wasEditing } = latest.current
    if (order.indexOf(id) < 0) return detach()

    // Maße vor dem Anheben – danach verlässt das Widget den Fluss
    const gr = grid.getBoundingClientRect()
    const geom = measureGeom(grid)
    const heights = new Map<WidgetId, number>()
    for (const o of order) heights.set(o, els.current.get(o)?.offsetHeight ?? 0)
    const w = el.offsetWidth
    const h = el.offsetHeight
    live.current = {
      id,
      pointerId: pointer.id,
      grabX: grab ? grab.x : pointer.x - gr.left - el.offsetLeft,
      grabY: grab ? grab.y : pointer.y - gr.top - el.offsetTop,
      w,
      h,
      heights,
      sizes: baseSizes,
      geom,
      start: [...order],
      order: [...order],
      x: pointer.x,
      y: pointer.y,
      raf: 0,
      scroller: (grid.closest('main') as HTMLElement | null) ?? (document.scrollingElement as HTMLElement | null),
      added,
    }
    intro.current = false
    viaPress.current = !wasEditing
    flushSync(() => {
      if (!wasEditing) latest.current.onEditingChange(true)
      setSelected(null)
      setLifted({ id, order: [...order], size: cellOf.get(id)?.size ?? 'wide', w, h })
    })
    void haptic(wasEditing ? 'light' : 'medium')
    place()
    live.current.raf = requestAnimationFrame(frame)
  }

  function lift() {
    const p = press.current
    press.current = null
    if (!p) return detach()
    startLive(p.id, { id: p.pointerId, x: p.x, y: p.y }, null)
  }

  /** Gezogene Karte unter den Finger setzen; liefert ihre Mitte in Raster-Koordinaten. */
  function place(): { x: number; y: number } | null {
    const L = live.current
    const grid = gridRef.current
    const el = L && els.current.get(L.id)
    if (!L || !grid || !el) return null
    const gr = grid.getBoundingClientRect()
    const x = L.x - gr.left - L.grabX
    const y = L.y - gr.top - L.grabY
    el.style.transition = 'none'
    el.style.transform = `translate3d(${x}px, ${y}px, 0)`
    return { x: x + L.w / 2, y: y + L.h / 2 }
  }

  function frame() {
    const L = live.current
    if (!L) return
    // Nah am Rand: automatisch scrollen (unten über der schwebenden Leiste)
    const sc = L.scroller
    if (sc) {
      const r = sc.getBoundingClientRect()
      const bar = barRef.current?.getBoundingClientRect()
      const bottom = Math.min(r.bottom, window.innerHeight, bar ? bar.top : Infinity)
      const v = autoScrollSpeed(L.y, Math.max(r.top, 0), bottom)
      if (v) sc.scrollTop += v
    }
    const c = place()
    if (c) {
      const items = L.order.map((id) => ({
        id,
        h: id === L.id ? L.h : (L.heights.get(id) ?? 0),
        size: L.sizes[id],
      }))
      const k = dropTarget(items, L.id, c, L.geom)
      if (k >= 0 && k !== L.order.indexOf(L.id)) {
        const next = reorder(L.order, L.id, k)
        const first = snapshot()
        L.order = next
        flushSync(() => setLifted((d) => (d ? { ...d, order: next } : d)))
        play(first)
      }
    }
    L.raf = requestAnimationFrame(frame)
  }

  /** Loslassen: Karte gleitet in ihre Lücke, neue Reihenfolge wird gespeichert. `revert` = abbrechen. */
  function drop(revert: boolean) {
    const L = live.current
    if (!L) return
    cancelAnimationFrame(L.raf)
    live.current = null
    detach()
    swallowUntil.current = Date.now() + 450
    const el = els.current.get(L.id)
    const from = el?.getBoundingClientRect()
    // Aus dem Sheet gezogen und abgebrochen: Widget wieder weg, Sheet wieder da
    if (L.added && revert) {
      const first = snapshot(L.id)
      flushSync(() => {
        setLifted(null)
        setLocal(L.start.filter((x) => x !== L.id))
        setPendingAdd(null)
      })
      play(first)
      showPicker(true)
      return
    }
    const final = revert ? L.start : L.order
    const changed = !sameOrder(final, L.start) || !!L.added
    const tidy = changed ? tidyShown(final, L.sizes) : final
    const first = snapshot(L.id)
    flushSync(() => {
      setLifted(null)
      if (changed) setLocal(tidy)
      if (L.added) {
        setLocalSizes(L.sizes)
        setAdding(null)
      }
      // Hochgehoben und ohne Verschieben losgelassen: Griffe für die Größe zeigen (wie auf Android)
      if (!changed && resizable(L.id)) setSelected(L.id)
    })
    play(first)
    if (el) {
      el.style.transition = 'none'
      el.style.transform = ''
      if (from && !reducedMotion()) {
        const to = el.getBoundingClientRect()
        el.style.transform = `translate(${from.left - to.left}px, ${from.top - to.top}px)`
        void el.offsetWidth
        el.style.transition = `transform 240ms ${EASE}`
        el.style.transform = ''
        el.addEventListener('transitionend', () => (el.style.transition = ''), { once: true })
      } else el.style.transition = ''
    }
    if (changed) {
      latest.current.onChange(tidy, L.added ? L.sizes : undefined)
      void haptic('light')
    }
  }

  // ---------- Größe ändern: Griff ziehen → Kontur folgt, Widget rastet ein ----------

  function startResize(e: ReactPointerEvent<HTMLElement>, id: WidgetId, axis: ResizeAxis, side: 'left' | 'right') {
    e.stopPropagation()
    e.preventDefault()
    if (live.current || rz.current || press.current) return
    if (e.pointerType === 'mouse' && e.button !== 0) return
    const grid = gridRef.current
    const el = els.current.get(id)
    const cell = latest.current.cellOf.get(id)
    if (!grid || !el || !cell) return
    const geom = measureGeom(grid)
    const span = SIZE_SPAN[cell.size]
    const rect = { x: el.offsetLeft, y: el.offsetTop, w: el.offsetWidth, h: el.offsetHeight }
    const row = Math.max(ROW_PX, span.rows === 1 ? rect.h : (rect.h - geom.gap) / 2)
    rz.current = {
      id,
      pointerId: e.pointerId,
      axis,
      side,
      x0: e.clientX,
      y0: e.clientY,
      rect,
      g: { col: geom.cols[0], row, gap: geom.gap },
      full: geom.cols[0] + geom.gap + geom.cols[1],
      allowed: allowedSizes(id),
      start: cell.size,
      current: cell.size,
      moved: false,
    }
    attach()
  }

  function resizeMove(e: PointerEvent) {
    const R = rz.current
    if (!R || e.pointerId !== R.pointerId) return
    const dx = e.clientX - R.x0
    const dy = e.clientY - R.y0
    if (!R.moved) {
      if (!movedTooFar(dx, dy, 4)) return
      R.moved = true
      flushSync(() => setResizing({ id: R.id, size: R.current }))
    }
    const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v))
    const w = clamp(R.axis === 'y' ? R.rect.w : R.rect.w + (R.side === 'left' ? -dx : dx), R.g.col * 0.6, R.full)
    const h = clamp(R.axis === 'x' ? R.rect.h : R.rect.h + dy, R.g.row * 0.6, 2 * R.g.row + R.g.gap + 48)
    const c = contourRef.current
    if (c) {
      c.style.left = `${R.side === 'left' ? R.rect.x + R.rect.w - w : R.rect.x}px`
      c.style.top = `${R.rect.y}px`
      c.style.width = `${w}px`
      c.style.height = `${h}px`
    }
    const snapped = snapSize({ w, h }, R.g, R.allowed, R.start, R.current, R.axis)
    if (snapped !== R.current) {
      R.current = snapped
      void haptic('light')
      const first = snapshot()
      flushSync(() => setResizing({ id: R.id, size: snapped }))
      play(first)
    }
  }

  function endResize(cancel: boolean) {
    const R = rz.current
    if (!R) return
    rz.current = null
    detach()
    if (!R.moved) return
    swallowUntil.current = Date.now() + 400
    const final = cancel ? R.start : R.current
    pendingFlip.current = snapshot()
    if (final === R.start) {
      setResizing(null)
      return
    }
    setResizing(null)
    commit(latest.current.order, withSize(latest.current.baseSizes, R.id, final), false)
  }

  // ---------- Entfernen, Hinzufügen, Größe per Tipp, Tastatur ----------

  /** Reihenfolge = was man sieht (leere Widgets behalten ihren Platz). */
  function tidyShown(list: WidgetId[], s: SizeMap): WidgetId[] {
    const empties = latest.current.empty
    const vis = list.filter((id) => !empties.has(id))
    return withShownOrder(list, vis, tidyOrder(vis, s))
  }

  function commit(next: WidgetId[], nextSizes?: SizeMap, flip = true) {
    const tidy = tidyShown(next, nextSizes ?? latest.current.baseSizes)
    if (flip) pendingFlip.current = snapshot()
    setLocal(tidy)
    if (nextSizes) setLocalSizes(nextSizes)
    onChange(tidy, nextSizes)
  }

  function remove(id: WidgetId) {
    void haptic()
    if (selected === id) setSelected(null)
    commit(order.filter((x) => x !== id))
  }

  function setSize(id: WidgetId, size: WidgetSize) {
    if (cellOf.get(id)?.size === size && baseSizes[id] === size) return
    void haptic('light')
    commit(order, withSize(baseSizes, id, size))
  }

  function openPicker() {
    const grid = gridRef.current
    const geom = grid ? measureGeom(grid) : null
    const col = geom?.cols[0] || (Math.min(window.innerWidth, 448) - 32 - GAP_PX) / 2
    setAdding({ col, gap: geom?.gap ?? GAP_PX, row: ROW_PX })
  }

  function add(w: AddableWidget, size: WidgetSize | null) {
    // Klick nach dem Ablegen eines aus dem Sheet gezogenen Widgets
    if (Date.now() < swallowUntil.current || live.current) return
    setAdding(null)
    const next = [...order, w.id]
    const nextSizes = size ? withSize(baseSizes, w.id, size) : undefined
    // Gerade ohne Wert? Gespeichert wird es trotzdem – es erscheint, sobald es etwas zeigt
    if (w.note) {
      onChange(next, nextSizes)
      return
    }
    setFresh(w.id)
    commit(next, nextSizes)
    requestAnimationFrame(() =>
      els.current.get(w.id)?.scrollIntoView({ block: 'nearest', behavior: reducedMotion() ? 'auto' : 'smooth' }),
    )
  }

  /** Sheet ein-/ausblenden, ohne es zu schließen (der Finger, der es gehalten hat, bleibt gültig). */
  function showPicker(on: boolean) {
    const el = pickerEl.current
    if (!el) return
    el.style.transition = 'opacity 160ms ease-out'
    el.style.opacity = on ? '' : '0'
    el.style.pointerEvents = on ? '' : 'none'
  }

  /** Vorschau im Sheet gedrückt halten: Sheet blendet aus, das Widget hängt am Finger und wird abgelegt. */
  function holdFromPicker(w: AddableWidget, size: WidgetSize | null, e: ReactPointerEvent<HTMLElement>) {
    if (w.note || live.current || press.current || rz.current) return
    if (e.pointerType === 'mouse' && e.button !== 0) return
    pickerEl.current = (e.currentTarget.closest('[role="dialog"]')?.parentElement as HTMLElement | null) ?? null
    const pointer = { id: e.pointerId, x: e.clientX, y: e.clientY }
    const timer = setTimeout(() => {
      const p = press.current
      press.current = null
      const { order, baseSizes } = latest.current
      flushSync(() => {
        setPendingAdd(w.id)
        setLocal([...order.filter((x) => x !== w.id), w.id])
        if (size) setLocalSizes(withSize(baseSizes, w.id, size))
      })
      const el = els.current.get(w.id)
      if (!el) return detach()
      showPicker(false)
      // Finger mitten auf der Karte – sie springt aus dem Sheet unter den Finger
      startLive(
        w.id,
        { ...pointer, x: p?.x ?? pointer.x, y: p?.y ?? pointer.y },
        { x: el.offsetWidth / 2, y: Math.min(el.offsetHeight / 2, 64) },
        { size },
      )
    }, HOLD_EDIT_MS + 150)
    press.current = { id: w.id, pointerId: e.pointerId, x: e.clientX, y: e.clientY, timer }
    attach()
  }

  /** Läuft gerade ein Ziehen? (das Sheet sperrt dann sein Scrollen) */
  const dragging = () => !!live.current

  function onKey(e: ReactKeyboardEvent<HTMLDivElement>, id: WidgetId, i: number) {
    const x = e.key === 'ArrowLeft' ? -1 : e.key === 'ArrowRight' ? 1 : 0
    const y = e.key === 'ArrowUp' ? -1 : e.key === 'ArrowDown' ? 1 : 0
    const d = x || y
    if (!d || e.target !== e.currentTarget) return
    e.preventDefault()
    focusAfter.current = id
    // Umschalt + Pfeil: Größe (links/rechts = schmaler/breiter, oben/unten = niedriger/höher)
    if (e.shiftKey) {
      const cur = cellOf.get(id)?.size ?? 'wide'
      const next = nudgeSize(allowedSizes(id), cur, x ? 'x' : 'y', d as 1 | -1)
      if (next !== cur) setSize(id, next)
      return
    }
    const to = Math.max(0, Math.min(order.length - 1, i + d))
    if (to === i) return
    commit(reorder(order, id, to))
  }

  const showAdd = editing || order.length === 0
  const sel = selected && !lifted && order.includes(selected) ? selected : null
  const selCell = sel ? cellOf.get(sel) : undefined

  return (
    <section ref={sectionRef} className="scroll-mt-4 space-y-2.5" style={style} aria-label="Dein Tag">
      <div className="flex min-h-[20px] items-baseline justify-between px-1">
        <Label>Dein Tag</Label>
        {!editing && order.length > 0 && (
          <button
            className="text-[13px] font-semibold text-brand active:opacity-60"
            onClick={() => onEditingChange(true)}
          >
            Anpassen
          </button>
        )}
      </div>
      <div
        ref={gridRef}
        className={`relative grid select-none grid-cols-2 gap-3 [-webkit-touch-callout:none] [&_input]:select-text ${
          lifted ? 'touch-none' : ''
        }`}
        onContextMenu={(e) => e.preventDefault()}
        onDragStart={(e) => e.preventDefault()}
        onClickCapture={(e) => {
          // Klick nach Anheben/Ablegen/Größe schlucken (sonst öffnet sich das Widget)
          if (Date.now() < swallowUntil.current) {
            e.preventDefault()
            e.stopPropagation()
          }
        }}
        onClick={(e) => {
          // Tipp in eine Lücke zwischen den Widgets: Auswahl lösen
          if (e.target === e.currentTarget) setSelected(null)
        }}
      >
        {order.map((id, i) => {
          const isLifted = lifted?.id === id
          const cell = cellOf.get(id)
          const hidden = !cell
          const size = isLifted ? lifted.size : (cell?.size ?? 'wide')
          const span = SIZE_SPAN[size]
          const area: CSSProperties = cell
            ? { gridColumn: `${cell.col + 1} / span ${span.cols}`, gridRow: `${cell.row + 1} / span ${span.rows}` }
            : {}
          const minHeight = resizable(id) ? (span.rows === 1 ? ROW_PX : 2 * ROW_PX + GAP_PX) : undefined
          const label = widgetDef(id).label
          const rise = intro.current || fresh === id
          const isSel = sel === id
          return (
            <Fragment key={id}>
              {isLifted && cell && (
                // Lücke, in die das Widget beim Loslassen fällt
                <div
                  aria-hidden
                  className="rounded-[24px] bg-sand-dark/60 dark:bg-sand/70"
                  style={{ ...area, minHeight: Math.max(lifted.h, minHeight ?? 0) }}
                />
              )}
              <div
                ref={(el) => {
                  if (el) els.current.set(id, el)
                  else els.current.delete(id)
                }}
                data-widget={id}
                data-size={size}
                role={editing ? 'group' : undefined}
                aria-label={
                  editing
                    ? `${label}, ${SIZE_LABEL[size]} – Pfeiltasten verschieben${resizable(id) ? ', mit Umschalt Größe ändern' : ''}`
                    : undefined
                }
                tabIndex={editing ? 0 : undefined}
                className={`relative rounded-[24px] outline-none focus-visible:ring-2 focus-visible:ring-brand ${
                  hidden ? 'hidden' : ''
                } ${isLifted ? 'z-30' : ''} ${isSel ? 'z-10' : ''} ${rise ? 'anim-rise' : ''} ${editing ? 'touch-pan-y' : ''}`}
                style={
                  isLifted
                    ? { position: 'absolute', left: 0, top: 0, width: lifted.w, height: lifted.h, touchAction: 'none' }
                    : {
                        ...area,
                        minHeight,
                        ...(rise && intro.current ? { animationDelay: `${200 + i * 60}ms` } : {}),
                      }
                }
                onAnimationEnd={fresh === id ? (e) => e.target === e.currentTarget && setFresh(null) : undefined}
                onPointerDown={(e) => onPointerDown(e, id)}
                onClick={editing ? () => setSelected(resizable(id) ? id : null) : undefined}
                onFocus={
                  editing
                    ? (e) => {
                        // nur per Tastatur (Tab) – Antippen wählt über den Klick
                        if (e.target === e.currentTarget && e.currentTarget.matches(':focus-visible'))
                          setSelected(resizable(id) ? id : null)
                      }
                    : undefined
                }
                onKeyDown={editing ? (e) => onKey(e, id, i) : undefined}
              >
                <div
                  data-w
                  className={`h-full rounded-[24px] transition-[transform,box-shadow] duration-200 ${
                    !editing
                      ? ''
                      : isLifted
                        ? 'pointer-events-none scale-[1.04] shadow-[0_24px_48px_-12px_rgb(0_0_0/0.35)] dark:shadow-[0_24px_48px_-8px_rgb(0_0_0/0.9)] dark:outline dark:outline-1 dark:outline-white/25'
                        : isSel
                          ? 'pointer-events-none scale-[0.955] outline outline-2 outline-offset-[5px] outline-brand'
                          : 'pointer-events-none scale-[0.955] outline outline-[1.5px] outline-offset-[5px] outline-cocoa/15 dark:outline-white/20'
                  }`}
                >
                  {renderWidget(id, t, size)}
                </div>
                {/* Ist ein Widget ausgewählt, gehören die Griffe ihm – die anderen „−“ ruhen, damit nichts danebengeht */}
                {editing && !isLifted && (!sel || isSel) && (
                  <button
                    type="button"
                    aria-label={`${label} entfernen`}
                    className="absolute -left-2 -top-2 z-10 grid h-[26px] w-[26px] place-items-center rounded-full bg-cocoa text-bg ring-[3px] ring-bg transition before:absolute before:-inset-2 before:content-[''] active:scale-90"
                    onPointerDown={(e) => e.stopPropagation()}
                    onClick={(e) => {
                      e.stopPropagation()
                      remove(id)
                    }}
                  >
                    <Minus size={15} strokeWidth={3} />
                  </button>
                )}
                {isSel &&
                  cell &&
                  handlesFor(id, cell).map((hd) => (
                    <span
                      key={hd.axis}
                      aria-hidden
                      data-handle={hd.axis}
                      className="absolute z-20 grid h-11 w-11 touch-none place-items-center"
                      style={
                        hd.axis === 'x'
                          ? { top: '50%', marginTop: -22, [hd.side]: -22 }
                          : hd.axis === 'y'
                            ? { bottom: -22, left: '50%', marginLeft: -22 }
                            : { bottom: -22, [hd.side]: -22 }
                      }
                      onPointerDown={(e) => startResize(e, id, hd.axis, hd.side)}
                      onClick={(e) => e.stopPropagation()}
                    >
                      <span
                        className={`block rounded-full border-[3px] border-brand bg-cream shadow-[0_1px_4px_rgb(0_0_0/0.25)] ${
                          hd.axis === 'xy' ? 'h-5 w-5' : 'h-[18px] w-[18px]'
                        }`}
                      />
                    </span>
                  ))}
              </div>
            </Fragment>
          )
        })}
        {resizing && (
          // Vorschau-Kontur: folgt dem Finger, das Widget darunter rastet auf die nächste Größe ein
          <div
            ref={contourRef}
            aria-hidden
            className="pointer-events-none absolute z-30 rounded-[24px] border-2 border-dashed border-brand"
          />
        )}
      </div>
      {showAdd && (
        <button
          ref={addRef}
          type="button"
          onClick={openPicker}
          className="flex w-full items-center gap-3 rounded-[24px] border-2 border-dashed border-cocoa/15 p-3.5 text-left transition active:scale-[0.98] dark:border-white/15"
        >
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-cocoa text-bg">
            <Plus size={20} strokeWidth={2.6} />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-[15px] font-semibold">Widget hinzufügen</span>
            <span className="block truncate text-xs text-cocoa-light">
              {addable.length
                ? `${addable.length} ${addable.length === 1 ? 'weiteres' : 'weitere'} zur Auswahl`
                : 'Alle sind schon da'}
            </span>
          </span>
        </button>
      )}

      {editing &&
        createPortal(
          <div
            ref={barRef}
            className="anim-rise fixed inset-x-0 bottom-0 z-20 px-4 pb-[calc(env(safe-area-inset-bottom)+12px)]"
          >
            <div className="mx-auto flex h-16 max-w-md items-center gap-3 rounded-full bg-cream p-2 pl-5 shadow-[0_10px_30px_-8px_rgb(0_0_0/0.18)] ring-1 ring-black/[0.04] dark:shadow-none dark:ring-white/[0.06]">
              {sel && selCell ? (
                <span className="-ml-3 min-w-0 flex-1">
                  <SizeSwitch
                    sizes={allowedSizes(sel)}
                    value={baseSizes[sel] ?? selCell.size}
                    label={widgetDef(sel).label}
                    onChange={(s) => setSize(sel, s)}
                    labels
                  />
                </span>
              ) : (
                <span className="min-w-0 flex-1 text-[13px] leading-tight text-cocoa-light">
                  <span className="block font-semibold text-cocoa">Halten und ziehen</span>
                  antippen für die Größe
                </span>
              )}
              <button
                type="button"
                className={`btn-primary h-12 shrink-0 ${sel ? 'px-6' : 'px-8'}`}
                onClick={() => (live.current ? drop(false) : onEditingChange(false))}
              >
                Fertig
              </button>
            </div>
          </div>,
          document.body,
        )}

      {adding && (
        <WidgetPicker
          addable={addable}
          t={t}
          order={shown}
          sizes={baseSizes}
          geom={adding}
          onAdd={add}
          onHold={holdFromPicker}
          dragging={dragging}
          onClose={() => setAdding(null)}
          onModules={() => {
            setAdding(null)
            onEditingChange(false)
            navigate('/profile?s=modules')
          }}
        />
      )}
    </section>
  )
}
