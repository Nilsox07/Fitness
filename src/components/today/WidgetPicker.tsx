// „Widget hinzufügen“ wie die Widget-Auswahl auf Android: jedes Widget als verkleinerte Live-Vorschau mit echten
// Daten, darunter Name und – wo mehrere gehen – die Größe. Antippen fügt es hinzu; Gedrückthalten hebt es aus
// dem Sheet, dann legt man es selbst an die richtige Stelle (siehe WidgetGrid).

import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react'
import { LayoutGrid, Plus, SlidersHorizontal } from 'lucide-react'
import type { TodaySummary } from '../../hooks/useToday'
import {
  SIZE_LABEL,
  SIZE_SPAN,
  placeWidgets,
  resizable,
  type SizeMap,
  type WidgetId,
  type WidgetSize,
} from '../../lib/dashboard'
import { allowedSizes, sizePx } from '../../lib/dashboardDrag'
import { PremiumSheet } from '../ui/PremiumSheet'
import { renderWidget } from './Widgets'

export interface AddableWidget {
  id: WidgetId
  label: string
  hint: string
  /** Gerade nicht sichtbar (z. B. noch kein Wert) – Hinweis statt Beschreibung */
  note?: string
}

/** Maße des Rasters auf „Heute“ (für Vorschauen in echter Größe). */
export interface PickerGeom {
  col: number
  gap: number
  row: number
}

/** Kleines Symbol für eine Größe: 2×2-Raster, die belegten Felder gefüllt. */
export function SizeGlyph({ size, className = '' }: { size: WidgetSize; className?: string }) {
  const { cols, rows } = SIZE_SPAN[size]
  const cells = [
    [0, 0],
    [1, 0],
    [0, 1],
    [1, 1],
  ] as const
  return (
    <svg width={18} height={18} viewBox="0 0 18 18" aria-hidden className={className}>
      {cells.map(([x, y]) => {
        const on = x < cols && y < rows
        return (
          <rect
            key={`${x}${y}`}
            x={x * 10 + 0.75}
            y={y * 10 + 0.75}
            width={6.5}
            height={6.5}
            rx={2}
            fill={on ? 'currentColor' : 'none'}
            stroke="currentColor"
            strokeWidth={1.5}
            opacity={on ? 1 : 0.35}
          />
        )
      })}
      {/* belegte Felder verbinden – so liest man „breit“/„hoch“ als eine Fläche */}
      {(cols > 1 || rows > 1) && (
        <rect
          x={0.75}
          y={0.75}
          width={(cols - 1) * 10 + 6.5}
          height={(rows - 1) * 10 + 6.5}
          rx={2}
          fill="currentColor"
        />
      )}
    </svg>
  )
}

/** Umschalter für die Größe (abgerundete Rechtecke, aktiv schwarz). `labels` = Namen unter den Symbolen. */
export function SizeSwitch({
  sizes,
  value,
  onChange,
  label,
  labels = false,
}: {
  sizes: readonly WidgetSize[]
  value: WidgetSize
  onChange: (s: WidgetSize) => void
  label: string
  labels?: boolean
}) {
  return (
    <div
      role="radiogroup"
      aria-label={`Größe von ${label}`}
      className="flex shrink-0 gap-0.5 rounded-[14px] bg-sand p-1"
    >
      {sizes.map((s) => {
        const on = s === value
        return (
          <button
            key={s}
            type="button"
            role="radio"
            aria-checked={on}
            aria-label={SIZE_LABEL[s]}
            onClick={(e) => {
              e.stopPropagation()
              onChange(s)
            }}
            className={`flex flex-col items-center justify-center gap-0.5 rounded-[10px] transition active:scale-95 ${
              labels ? 'h-11 w-[52px]' : 'h-9 w-10'
            } ${on ? 'bg-cocoa text-bg' : 'text-cocoa-light'}`}
          >
            <SizeGlyph size={s} />
            {labels && <span className="text-[10px] font-semibold leading-none">{SIZE_LABEL[s]}</span>}
          </button>
        )
      })}
    </div>
  )
}

/** Ein Widget in echter Größe, verkleinert und ohne Bedienung (nur ansehen). */
export function WidgetPreview({
  id,
  t,
  size,
  geom,
  zoom,
}: {
  id: WidgetId
  t: TodaySummary
  size: WidgetSize
  geom: PickerGeom
  zoom: number
}) {
  const px = sizePx(size, geom)
  // wie im Raster: Mindesthöhe nur für Widgets mit wählbarer Größe (feste Karten sind so hoch wie ihr Inhalt)
  const minHeight = resizable(id) ? px.h : undefined
  return (
    <div
      aria-hidden
      ref={(el) => el?.setAttribute('inert', '')}
      className="pointer-events-none select-none"
      style={{ zoom, width: px.w }}
    >
      <div data-p className="grid" style={{ minHeight }}>
        {renderWidget(id, t, size)}
      </div>
      <p
        className="card hidden text-center text-sm text-cocoa-light [[data-p]:empty+&]:grid [[data-p]:empty+&]:place-items-center"
        style={{ minHeight: px.h }}
      >
        Erscheint, sobald es Werte gibt
      </p>
    </div>
  )
}

export function WidgetPicker({
  addable,
  t,
  order,
  sizes,
  geom,
  onAdd,
  onHold,
  dragging,
  onClose,
  onModules,
}: {
  addable: AddableWidget[]
  t: TodaySummary
  /** Gezeigte Reihenfolge – neue Widgets kommen ans Ende */
  order: WidgetId[]
  sizes: SizeMap
  geom: PickerGeom
  /** Hinzufügen; `size` = selbst gewählt (null = automatisch) */
  onAdd: (w: AddableWidget, size: WidgetSize | null) => void
  /** Gedrückthalten einer Vorschau: aus dem Sheet heben und selbst ablegen */
  onHold?: (w: AddableWidget, size: WidgetSize | null, e: ReactPointerEvent<HTMLElement>) => void
  /** Läuft gerade ein Ziehen aus dem Sheet? Dann scrollt die Liste nicht mit. */
  dragging?: () => boolean
  onClose: () => void
  onModules: () => void
}) {
  const [picked, setPicked] = useState<Partial<Record<WidgetId, WidgetSize>>>({})
  const listRef = useRef<HTMLUListElement>(null)
  const draggingRef = useRef(dragging)
  draggingRef.current = dragging
  // Beim Herausziehen darf die Liste nicht scrollen (React-Listener sind passiv)
  useEffect(() => {
    const el = listRef.current
    if (!el) return
    const block = (e: TouchEvent) => {
      if (draggingRef.current?.() && e.cancelable) e.preventDefault()
    }
    el.addEventListener('touchmove', block, { passive: false })
    return () => el.removeEventListener('touchmove', block)
  }, [])
  // So würde es am Ende von „Dein Tag“ aussehen
  const autoSize = (id: WidgetId) => {
    const cells = placeWidgets([...order, id], sizes)
    return cells[cells.length - 1].size
  }
  // Bühne im Sheet: Sheet-Inhalt (390 − 2×20) − Karte (2×12) − Bühne (2×12); alle Vorschauen gleich verkleinert
  const full = geom.col * 2 + geom.gap
  const stage = Math.min(full, (typeof window === 'undefined' ? 390 : Math.min(window.innerWidth, 448)) - 88)
  const zoom = Math.min(1, stage / full)

  return (
    <PremiumSheet
      title="Widget hinzufügen"
      subtitle="Antippen oder an die Stelle ziehen"
      leading={
        <span className="grid h-9 w-9 place-items-center rounded-xl bg-sand text-cocoa">
          <LayoutGrid size={18} />
        </span>
      }
      onClose={onClose}
    >
      {addable.length > 0 ? (
        <ul ref={listRef} className="space-y-3" aria-label="Widgets zum Hinzufügen">
          {addable.map((w) => {
            const all = allowedSizes(w.id)
            const size = picked[w.id] ?? autoSize(w.id)
            const chosen = picked[w.id] ?? null
            return (
              <li key={w.id} className="rounded-[24px] bg-cream p-3">
                {/* div statt button: die Vorschau enthält selbst Knöpfe (nur zum Ansehen) */}
                <div
                  role="button"
                  tabIndex={0}
                  aria-label={`${w.label} hinzufügen (${SIZE_LABEL[size]})`}
                  className="press relative block w-full cursor-pointer touch-pan-y select-none rounded-2xl outline-none focus-visible:ring-2 focus-visible:ring-brand [-webkit-touch-callout:none]"
                  onClick={() => onAdd(w, chosen)}
                  onKeyDown={(e) => {
                    if (e.key !== 'Enter' && e.key !== ' ') return
                    e.preventDefault()
                    onAdd(w, chosen)
                  }}
                  onPointerDown={onHold ? (e) => onHold(w, chosen, e) : undefined}
                  onContextMenu={(e) => e.preventDefault()}
                >
                  <span className="flex items-center justify-center overflow-hidden rounded-2xl bg-bg p-3">
                    <WidgetPreview key={size} id={w.id} t={t} size={size} geom={geom} zoom={zoom} />
                  </span>
                  {/* wie das „−“ im Bearbeiten-Modus: hier kommt es dazu */}
                  <span className="absolute -right-1.5 -top-1.5 grid h-[26px] w-[26px] place-items-center rounded-full bg-cocoa text-bg ring-[3px] ring-cream">
                    <Plus size={15} strokeWidth={3} />
                  </span>
                </div>
                <div className="mt-2.5 flex items-center gap-3 pl-1">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[15px] font-semibold">{w.label}</p>
                    <p className="truncate text-xs text-cocoa-light">{w.note ?? w.hint}</p>
                  </div>
                  {all.length > 1 && (
                    <SizeSwitch
                      sizes={all}
                      value={size}
                      label={w.label}
                      onChange={(s) => setPicked((p) => ({ ...p, [w.id]: s }))}
                    />
                  )}
                </div>
              </li>
            )
          })}
        </ul>
      ) : (
        <p className="card text-center text-sm text-cocoa-light">Alle Widgets sind schon auf Heute.</p>
      )}
      <button className="flex w-full items-center gap-3 rounded-2xl bg-cream p-3.5 text-left" onClick={onModules}>
        <SlidersHorizontal size={18} className="text-brand" />
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-semibold">Bereiche ein- und ausblenden</span>
          <span className="block text-xs text-cocoa-light">Ernährung, Community, Smartwatch</span>
        </span>
      </button>
    </PremiumSheet>
  )
}
