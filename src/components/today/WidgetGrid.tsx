// „Dein Tag“ auf Heute: Widgets im 2-Spalten-Raster (Bento) mit Bearbeiten-Modus wie auf dem
// Android-Startbildschirm. Gedrückthalten hebt ein Widget an (Bearbeiten-Modus startet), es folgt dem
// Finger, die anderen rücken weich nach (FLIP). Kurz tippen öffnet weiter das Widget, Wischen scrollt.
// Reine Logik (Ziel-Platz, Auto-Scroll, Reihenfolge) in lib/dashboardDrag.ts.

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
import { LayoutGrid, Minus, Plus, SlidersHorizontal } from 'lucide-react'
import type { TodaySummary } from '../../hooks/useToday'
import { bentoLayout, widgetDef, type Shape, type WidgetId } from '../../lib/dashboard'
import {
  HOLD_EDIT_MS,
  HOLD_MS,
  autoScrollSpeed,
  dropTarget,
  movedTooFar,
  reconcileOrder,
  reorder,
  sameOrder,
  type GridGeom,
} from '../../lib/dashboardDrag'
import { useBackClose } from '../../lib/backStack'
import { haptic } from '../../lib/native'
import { Label } from '../ui/f2'
import { PremiumSheet } from '../ui/PremiumSheet'
import { renderWidget } from './Widgets'

export interface AddableWidget {
  id: WidgetId
  label: string
  hint: string
  /** Gerade nicht sichtbar (z. B. noch kein Wert) – Hinweis statt Beschreibung */
  note?: string
}

/** Gezogenes Widget: schwebt mit fester Größe über dem Raster, sein Platz ist eine Lücke. */
interface Lifted {
  id: WidgetId
  order: WidgetId[]
  shape: Shape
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
  geom: GridGeom
  start: WidgetId[]
  order: WidgetId[]
  x: number
  y: number
  raf: number
  scroller: HTMLElement | null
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

export function WidgetGrid({
  layout,
  t,
  editing,
  onEditingChange,
  onChange,
  addable,
  style,
}: {
  /** Gezeigte Widgets in gespeicherter Reihenfolge */
  layout: WidgetId[]
  t: TodaySummary
  editing: boolean
  onEditingChange: (on: boolean) => void
  /** Neue Reihenfolge der gezeigten Widgets speichern (auch nach Entfernen/Hinzufügen) */
  onChange: (next: WidgetId[]) => void
  addable: AddableWidget[]
  style?: CSSProperties
}) {
  const navigate = useNavigate()
  const sectionRef = useRef<HTMLElement>(null)
  const gridRef = useRef<HTMLDivElement>(null)
  const addRef = useRef<HTMLButtonElement>(null)
  const barRef = useRef<HTMLDivElement>(null)
  const els = useRef(new Map<WidgetId, HTMLDivElement>())
  // Eigene Änderung (verschoben, entfernt, hinzugefügt): sofort zeigen, bis der gespeicherte Stand nachzieht
  const [local, setLocal] = useState<WidgetId[] | null>(null)
  const [lifted, setLifted] = useState<Lifted | null>(null)
  const [adding, setAdding] = useState(false)
  const [fresh, setFresh] = useState<WidgetId | null>(null)
  const order = lifted?.order ?? (local ? reconcileOrder(local, layout) : layout)
  const shapes = bentoLayout(order, widgetDef)

  const press = useRef<Press | null>(null)
  const live = useRef<Live | null>(null)
  const swallowUntil = useRef(0)
  const pendingFlip = useRef<Map<string, DOMRect> | null>(null)
  const focusAfter = useRef<WidgetId | null>(null)
  const viaPress = useRef(false)
  // Aufsteigen beim ersten Erscheinen – im Bearbeiten-Modus nicht mehr (verschobene Knoten würden es neu starten)
  const intro = useRef(!editing)
  const latest = useRef({ order, shapes, editing, onChange, onEditingChange })
  latest.current = { order, shapes, editing, onChange, onEditingChange }
  const listeners = useRef<{
    move: (e: PointerEvent) => void
    up: (e: PointerEvent) => void
    cancel: (e: PointerEvent) => void
  } | null>(null)

  useEffect(() => {
    if (editing) intro.current = false
  }, [editing])

  // Gespeicherter Stand hat die eigene Änderung übernommen (oder der Modus ist vorbei) → wieder ihm folgen
  const layoutKey = layout.join(',')
  useEffect(() => {
    setLocal((l) => (l && (!editing || sameOrder(reconcileOrder(l, layout), layout)) ? null : l))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [layoutKey])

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

  // Android-Zurück und Escape beenden den Modus (beim Ziehen: Ziehen abbrechen)
  useBackClose(() => (live.current ? drop(true) : onEditingChange(false)), editing)
  useEffect(() => {
    if (!editing) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      if (live.current) drop(true)
      else if (!adding) onEditingChange(false)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editing, adding, onEditingChange])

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
      detach()
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  )

  // FLIP nach Entfernen/Hinzufügen/Pfeiltasten
  useLayoutEffect(() => {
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
    if (!live.current) detach()
  }

  function onPointerDown(e: ReactPointerEvent<HTMLDivElement>, id: WidgetId) {
    // Hängengebliebenes Ziehen (Maus außerhalb des Fensters losgelassen) ablegen; ein zweiter Finger stört nicht
    if (live.current) {
      if (e.pointerType === 'mouse') drop(false)
      return
    }
    if (press.current || adding) return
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
    if (live.current) {
      if (e.pointerId === live.current.pointerId) drop(false)
    } else if (press.current?.pointerId === e.pointerId) endPress()
  }

  function onCancel(e: PointerEvent) {
    // Abbruch durch das System: Erreichtes behalten
    if (live.current) {
      if (e.pointerId === live.current.pointerId) drop(false)
    } else if (press.current?.pointerId === e.pointerId) endPress()
  }

  function lift() {
    const p = press.current
    press.current = null
    const grid = gridRef.current
    const el = els.current.get(p?.id as WidgetId)
    if (!p || !grid || !el) return detach()
    const { order, shapes, editing: wasEditing } = latest.current
    const index = order.indexOf(p.id)
    if (index < 0) return detach()

    // Maße vor dem Anheben – danach verlässt das Widget den Fluss
    const gr = grid.getBoundingClientRect()
    const cs = getComputedStyle(grid)
    const cols = cs.gridTemplateColumns.split(' ').map(parseFloat)
    const geom: GridGeom = {
      cols: [cols[0] || gr.width / 2, cols[1] || gr.width / 2],
      gap: parseFloat(cs.rowGap) || 12,
    }
    const heights = new Map<WidgetId, number>()
    for (const id of order) heights.set(id, els.current.get(id)?.offsetHeight ?? 0)
    const w = el.offsetWidth
    const h = el.offsetHeight
    live.current = {
      id: p.id,
      pointerId: p.pointerId,
      grabX: p.x - gr.left - el.offsetLeft,
      grabY: p.y - gr.top - el.offsetTop,
      w,
      h,
      heights,
      geom,
      start: [...order],
      order: [...order],
      x: p.x,
      y: p.y,
      raf: 0,
      scroller: (grid.closest('main') as HTMLElement | null) ?? (document.scrollingElement as HTMLElement | null),
    }
    intro.current = false
    viaPress.current = !wasEditing
    flushSync(() => {
      if (!wasEditing) latest.current.onEditingChange(true)
      setLifted({ id: p.id, order: [...order], shape: shapes[index], w, h })
    })
    void haptic(wasEditing ? 'light' : 'medium')
    place()
    live.current.raf = requestAnimationFrame(frame)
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
      const items = L.order.map((id) => ({ id, h: id === L.id ? L.h : (L.heights.get(id) ?? 0) }))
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
    const final = revert ? L.start : L.order
    const changed = !sameOrder(final, L.start)
    const first = snapshot(L.id)
    flushSync(() => {
      setLifted(null)
      if (changed) setLocal(final)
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
      latest.current.onChange(final)
      void haptic('light')
    }
  }

  // ---------- Entfernen, Hinzufügen, Tastatur ----------

  function commit(next: WidgetId[]) {
    pendingFlip.current = snapshot()
    setLocal(next)
    onChange(next)
  }

  function remove(id: WidgetId) {
    void haptic()
    commit(order.filter((x) => x !== id))
  }

  function add(w: AddableWidget) {
    setAdding(false)
    const next = [...order, w.id]
    // Gerade ohne Wert? Gespeichert wird es trotzdem – es erscheint, sobald es etwas zeigt
    if (w.note) {
      onChange(next)
      return
    }
    setFresh(w.id)
    commit(next)
    requestAnimationFrame(() =>
      els.current.get(w.id)?.scrollIntoView({ block: 'nearest', behavior: reducedMotion() ? 'auto' : 'smooth' }),
    )
  }

  function onKey(e: ReactKeyboardEvent<HTMLDivElement>, id: WidgetId, i: number) {
    const d =
      e.key === 'ArrowUp' || e.key === 'ArrowLeft' ? -1 : e.key === 'ArrowDown' || e.key === 'ArrowRight' ? 1 : 0
    if (!d || e.target !== e.currentTarget) return
    e.preventDefault()
    const to = Math.max(0, Math.min(order.length - 1, i + d))
    if (to === i) return
    focusAfter.current = id
    commit(reorder(order, id, to))
  }

  const showAdd = editing || order.length === 0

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
        className={`relative grid select-none grid-cols-[1.1fr_1fr] gap-3 [-webkit-touch-callout:none] [&_input]:select-text ${
          lifted ? 'touch-none' : ''
        }`}
        onContextMenu={(e) => e.preventDefault()}
        onDragStart={(e) => e.preventDefault()}
        onClickCapture={(e) => {
          // Klick nach Anheben/Ablegen schlucken (sonst öffnet sich das Widget)
          if (Date.now() < swallowUntil.current) {
            e.preventDefault()
            e.stopPropagation()
          }
        }}
      >
        {order.map((id, i) => {
          const isLifted = lifted?.id === id
          const span = shapes[i] === 'full' ? 'col-span-2' : shapes[i] === 'tall' ? 'row-span-2' : ''
          const label = widgetDef(id).label
          const rise = intro.current || fresh === id
          return (
            <Fragment key={id}>
              {isLifted && (
                // Lücke, in die das Widget beim Loslassen fällt
                <div
                  aria-hidden
                  className={`${span} rounded-[24px] bg-sand-dark/60 dark:bg-sand/70`}
                  style={{ minHeight: lifted.h }}
                />
              )}
              <div
                ref={(el) => {
                  if (el) els.current.set(id, el)
                  else els.current.delete(id)
                }}
                data-widget={id}
                role={editing ? 'group' : undefined}
                aria-label={editing ? `${label} – mit Pfeiltasten verschieben` : undefined}
                tabIndex={editing ? 0 : undefined}
                className={`relative rounded-[24px] outline-none focus-visible:ring-2 focus-visible:ring-brand [&:has(>[data-w]:empty)]:hidden ${
                  isLifted ? 'z-30' : span
                } ${rise ? 'anim-rise' : ''} ${editing ? 'touch-pan-y' : ''}`}
                style={
                  isLifted
                    ? { position: 'absolute', left: 0, top: 0, width: lifted.w, height: lifted.h, touchAction: 'none' }
                    : rise && intro.current
                      ? { animationDelay: `${200 + i * 60}ms` }
                      : undefined
                }
                onAnimationEnd={fresh === id ? (e) => e.target === e.currentTarget && setFresh(null) : undefined}
                onPointerDown={(e) => onPointerDown(e, id)}
                onKeyDown={editing ? (e) => onKey(e, id, i) : undefined}
              >
                <div
                  data-w
                  className={`h-full rounded-[24px] transition-[transform,box-shadow] duration-200 ${
                    !editing
                      ? ''
                      : isLifted
                        ? 'pointer-events-none scale-[1.04] shadow-[0_24px_48px_-12px_rgb(0_0_0/0.35)] dark:shadow-[0_24px_48px_-8px_rgb(0_0_0/0.9)] dark:outline dark:outline-1 dark:outline-white/25'
                        : 'pointer-events-none scale-[0.955] outline outline-[1.5px] outline-offset-[5px] outline-cocoa/15 dark:outline-white/20'
                  }`}
                >
                  {renderWidget(id, t, isLifted ? lifted.shape : shapes[i])}
                </div>
                {editing && !isLifted && (
                  <button
                    type="button"
                    aria-label={`${label} entfernen`}
                    className="absolute -left-2 -top-2 z-10 grid h-[26px] w-[26px] place-items-center rounded-full bg-cocoa text-bg ring-[3px] ring-bg transition before:absolute before:-inset-2 before:content-[''] active:scale-90"
                    onPointerDown={(e) => e.stopPropagation()}
                    onClick={() => remove(id)}
                  >
                    <Minus size={15} strokeWidth={3} />
                  </button>
                )}
              </div>
            </Fragment>
          )
        })}
        {showAdd && (
          <button
            ref={addRef}
            type="button"
            onClick={() => setAdding(true)}
            className="col-span-2 flex items-center gap-3 rounded-[24px] border-2 border-dashed border-cocoa/15 p-3.5 text-left transition active:scale-[0.98] dark:border-white/15"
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
      </div>

      {editing &&
        createPortal(
          <div
            ref={barRef}
            className="anim-rise fixed inset-x-0 bottom-0 z-20 px-4 pb-[calc(env(safe-area-inset-bottom)+12px)]"
          >
            <div className="mx-auto flex h-16 max-w-md items-center gap-3 rounded-full bg-cream p-2 pl-5 shadow-[0_10px_30px_-8px_rgb(0_0_0/0.18)] ring-1 ring-black/[0.04] dark:shadow-none dark:ring-white/[0.06]">
              <span className="min-w-0 flex-1 text-[13px] leading-tight text-cocoa-light">
                <span className="block font-semibold text-cocoa">Halten und ziehen</span>
                zum Verschieben
              </span>
              <button
                type="button"
                className="btn-primary h-12 px-8"
                onClick={() => (live.current ? drop(false) : onEditingChange(false))}
              >
                Fertig
              </button>
            </div>
          </div>,
          document.body,
        )}

      {adding && (
        <PremiumSheet
          title="Widget hinzufügen"
          subtitle="Kommt ans Ende von „Dein Tag“"
          leading={
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-sand text-cocoa">
              <LayoutGrid size={18} />
            </span>
          }
          onClose={() => setAdding(false)}
        >
          {addable.length > 0 ? (
            <ul className="space-y-2" aria-label="Widgets zum Hinzufügen">
              {addable.map((w) => (
                <li key={w.id}>
                  <button
                    className="flex w-full items-center gap-3 rounded-2xl bg-cream p-3 text-left transition active:scale-[0.99]"
                    onClick={() => add(w)}
                  >
                    <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-sand text-cocoa">
                      <Plus size={18} strokeWidth={2.6} />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-semibold">{w.label}</span>
                      <span className="block truncate text-xs text-cocoa-light">{w.note ?? w.hint}</span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="card text-center text-sm text-cocoa-light">Alle Widgets sind schon auf Heute.</p>
          )}
          <button
            className="flex w-full items-center gap-3 rounded-2xl bg-cream p-3.5 text-left"
            onClick={() => {
              setAdding(false)
              onEditingChange(false)
              navigate('/profile?s=modules')
            }}
          >
            <SlidersHorizontal size={18} className="text-brand" />
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-semibold">Bereiche ein- und ausblenden</span>
              <span className="block text-xs text-cocoa-light">Ernährung, Community, Smartwatch</span>
            </span>
          </button>
        </PremiumSheet>
      )}
    </section>
  )
}
