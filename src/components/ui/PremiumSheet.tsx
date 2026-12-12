import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent,
  type ReactNode,
} from 'react'
import { createPortal } from 'react-dom'
import { ChevronLeft, X } from 'lucide-react'
import { useBackClose } from '../../lib/backStack'

/** Offene Sheets (Reihenfolge des Öffnens): Escape schließt nur das oberste. */
const openSheets: number[] = []
let sheetSeq = 0

/** Ab hier gilt ein Ziehen am Kopf als „wegwischen“. */
const DISMISS_PX = 90
/** Dauer der Schließ-Bewegung (ms). */
const CLOSE_MS = 200

/**
 * Höhe der Bildschirmtastatur, falls sie das Fenster nur überdeckt (Browser) statt es zu verkleinern
 * (App mit „adjustResize“ – dann 0). So bleibt die Hauptaktion über der Tastatur.
 */
function useKeyboardInset(): number {
  const [inset, setInset] = useState(0)
  useEffect(() => {
    const vv = window.visualViewport
    if (!vv) return
    const update = () => {
      const h = Math.round(window.innerHeight - vv.height - vv.offsetTop)
      // kleine Änderungen (Adressleiste) ignorieren
      setInset(h > 80 ? h : 0)
    }
    update()
    vv.addEventListener('resize', update)
    vv.addEventListener('scroll', update)
    return () => {
      vv.removeEventListener('resize', update)
      vv.removeEventListener('scroll', update)
    }
  }, [])
  return inset
}

/** Platz für `SheetActions`: Inhalte tief im Sheet können ihre Hauptaktion unten in die feste Fußzeile setzen. */
const ActionsSlot = createContext<{ el: HTMLElement | null; claim: () => () => void } | null>(null)

const reducedMotion = () =>
  typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

/**
 * Bottom-Sheet (F2): grauer Grund, Griff, Titelzeile mit Unterzeile und rundem Schließen-Knopf,
 * Inhalte in weißen Karten (`SheetSection` / `bg-cream`), unten fest genau eine Kapsel als Hauptaktion
 * (`footer`, bleibt über Tastatur und Safe-Area). Der Inhalt scrollt für sich.
 * Per Portal in <body>; Escape, Tipp außerhalb, Wischen am Kopf nach unten und Android-Zurück schließen –
 * mit weicher Bewegung.
 */
export function PremiumSheet({
  title,
  subtitle,
  leading,
  hero,
  onClose,
  onBack,
  footer,
  children,
  busy = false,
  full = false,
  z = 'z-50',
  bodyClassName = 'space-y-4',
}: {
  title: string
  subtitle?: ReactNode
  /** Icon/Avatar links neben dem Titel. */
  leading?: ReactNode
  /** Großer Kopfbereich statt Titelzeile (Titel dient dann nur als Beschriftung). */
  hero?: ReactNode
  onClose: () => void
  /** Zeigt links einen Zurück-Pfeil (z. B. zurück ins Hinzufügen-Menü). */
  onBack?: () => void
  /** Feste Fußzeile (Primäraktion). */
  footer?: ReactNode
  children?: ReactNode
  /** Während gespeichert wird: nicht per Escape/außen schließen. */
  busy?: boolean
  /** Volle Höhe (z. B. Chat). */
  full?: boolean
  z?: 'z-40' | 'z-50' | 'z-[70]'
  bodyClassName?: string
}) {
  const titleId = useId()
  const closeRef = useRef(onClose)
  closeRef.current = onClose
  const busyRef = useRef(busy)
  busyRef.current = busy
  const [closing, setClosing] = useState(false)
  const closingRef = useRef(false)
  const [drag, setDrag] = useState(0)
  const dragRef = useRef<{ y0: number; dy: number } | null>(null)
  const keyboard = useKeyboardInset()
  // Fußzeile über `SheetActions` (aus dem Inhalt heraus)
  const [slot, setSlot] = useState<HTMLDivElement | null>(null)
  const [claims, setClaims] = useState(0)
  const claim = useCallback(() => {
    setClaims((c) => c + 1)
    return () => setClaims((c) => c - 1)
  }, [])
  const actions = useMemo(() => ({ el: slot, claim }), [slot, claim])
  const hasFooter = !!footer || claims > 0

  const mounted = useRef(true)
  useEffect(
    () => () => {
      mounted.current = false
    },
    [],
  )

  /** Weich nach unten ausblenden, dann wirklich schließen. */
  const requestClose = () => {
    if (busyRef.current || closingRef.current) return
    if (reducedMotion()) return closeRef.current()
    closingRef.current = true
    setClosing(true)
    window.setTimeout(() => {
      closeRef.current()
      // Hat der Aufrufer das Sheet doch offen gelassen (z. B. Rückfrage), wieder zeigen
      window.setTimeout(() => {
        if (!mounted.current) return
        closingRef.current = false
        setClosing(false)
        setDrag(0)
      }, 80)
    }, CLOSE_MS)
  }
  const requestRef = useRef(requestClose)
  requestRef.current = requestClose

  // Android-Zurück-Taste schließt das Sheet statt die Seite darunter zu wechseln
  useBackClose(() => requestRef.current())

  useEffect(() => {
    const id = ++sheetSeq
    openSheets.push(id)
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && openSheets[openSheets.length - 1] === id) requestRef.current()
    }
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('keydown', onKey)
      const i = openSheets.indexOf(id)
      if (i >= 0) openSheets.splice(i, 1)
    }
  }, [])

  // Am Kopf nach unten ziehen schließt (Knöpfe darin bleiben normal tippbar)
  const onDown = (e: PointerEvent<HTMLDivElement>) => {
    if (busy || (e.target as HTMLElement).closest('button, a, input, textarea, select, label')) return
    dragRef.current = { y0: e.clientY, dy: 0 }
    e.currentTarget.setPointerCapture?.(e.pointerId)
  }
  const onMove = (e: PointerEvent<HTMLDivElement>) => {
    const d = dragRef.current
    if (!d) return
    d.dy = Math.max(0, e.clientY - d.y0)
    setDrag(d.dy)
  }
  const onUp = () => {
    const d = dragRef.current
    if (!d) return
    dragRef.current = null
    if (d.dy > DISMISS_PX) requestClose()
    else setDrag(0)
  }

  // Beim Ziehen folgt das Sheet dem Finger, beim Loslassen gleitet es zurück bzw. nach unten weg
  const panelStyle: CSSProperties = closing
    ? { transform: 'translateY(105%)', transition: `transform ${CLOSE_MS}ms cubic-bezier(.4,0,1,1)` }
    : {
        transform: drag > 0 ? `translateY(${drag}px)` : undefined,
        transition: dragRef.current ? 'none' : 'transform .2s ease-out',
      }
  const height = full ? 94 : 92
  if (keyboard) panelStyle[full ? 'height' : 'maxHeight'] = `calc(${height}dvh - ${keyboard}px)`

  return createPortal(
    <div
      className={`anim-fade fixed inset-0 ${z} flex items-end justify-center bg-black/50 pt-[env(safe-area-inset-top)] transition-opacity duration-200 ${
        closing ? 'opacity-0' : ''
      }`}
      style={keyboard ? { paddingBottom: keyboard } : undefined}
      onClick={() => requestClose()}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={hero ? undefined : titleId}
        aria-label={hero ? title : undefined}
        className={`anim-sheet flex w-full max-w-md flex-col overflow-hidden rounded-t-[30px] bg-bg shadow-2xl ${
          full ? 'h-[94dvh] max-h-[94dvh]' : 'max-h-[92dvh]'
        }`}
        style={panelStyle}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Kopfzeile: Griff, Titel, Schließen – hier lässt sich das Sheet nach unten wegziehen */}
        <div
          className={`relative shrink-0 touch-none select-none px-5 pt-2 ${hero ? 'pb-0' : 'pb-3'}`}
          onPointerDown={onDown}
          onPointerMove={onMove}
          onPointerUp={onUp}
          onPointerCancel={onUp}
        >
          <div className="mx-auto h-1 w-10 rounded-full bg-sand-dark" aria-hidden />
          {hero ? (
            <CloseButton onClick={requestClose} disabled={busy} className="absolute right-4 top-3 z-10" />
          ) : (
            <div className="mt-2 flex min-h-11 items-center gap-3">
              {onBack && (
                <button
                  className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-cream text-cocoa transition active:scale-90 disabled:opacity-40"
                  onClick={onBack}
                  disabled={busy}
                  aria-label="Zurück"
                >
                  <ChevronLeft size={20} strokeWidth={2.5} />
                </button>
              )}
              {leading && <div className="shrink-0">{leading}</div>}
              <div className="min-w-0 flex-1">
                <h2 id={titleId} className="truncate text-[20px] font-bold leading-tight tracking-[-0.02em] text-cocoa">
                  {title}
                </h2>
                {subtitle && <p className="tabular mt-0.5 truncate text-[13px] text-cocoa-light">{subtitle}</p>}
              </div>
              <CloseButton onClick={requestClose} disabled={busy} />
            </div>
          )}
        </div>

        <div
          className={`min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pt-1 ${
            hasFooter ? 'pb-4' : 'pb-[calc(1.5rem+env(safe-area-inset-bottom))]'
          } ${bodyClassName}`}
        >
          {hero}
          <ActionsSlot.Provider value={actions}>{children}</ActionsSlot.Provider>
        </div>

        {footer ? (
          <SheetFooter keyboard={keyboard > 0}>{footer}</SheetFooter>
        ) : (
          <div ref={setSlot} className={claims > 0 ? footerClass(keyboard > 0) : 'hidden'} />
        )}
      </div>
    </div>,
    document.body,
  )
}

function CloseButton({
  onClick,
  disabled,
  className = '',
}: {
  onClick: () => void
  disabled?: boolean
  className?: string
}) {
  return (
    <button
      className={`grid h-11 w-11 shrink-0 place-items-center rounded-full bg-cream text-cocoa transition active:scale-90 disabled:opacity-40 ${className}`}
      onClick={onClick}
      disabled={disabled}
      aria-label="Schließen"
    >
      <X size={18} strokeWidth={2.5} />
    </button>
  )
}

const footerClass = (keyboard: boolean) =>
  `relative shrink-0 space-y-2 bg-bg px-5 pt-3 before:pointer-events-none before:absolute before:inset-x-0 before:-top-4 before:h-4 before:bg-gradient-to-t before:from-bg before:to-transparent ${
    keyboard ? 'pb-3' : 'pb-[calc(1rem+env(safe-area-inset-bottom))]'
  }`

/**
 * Feste Fußzeile mit Safe-Area-Abstand: die Hauptaktion als Kapsel, Nebenaktionen darunter.
 * Weiche Kante nach oben, damit scrollender Inhalt sauber darunter verschwindet.
 */
export function SheetFooter({ children, keyboard = false }: { children: ReactNode; keyboard?: boolean }) {
  return <div className={footerClass(keyboard)}>{children}</div>
}

/**
 * Hauptaktion aus dem Inhalt heraus in die feste Fußzeile des umgebenden `PremiumSheet` setzen
 * (für Inhalte mit eigenem Zustand, z. B. „Zum Tagebuch hinzufügen“ der Mahlzeit-Analyse).
 */
export function SheetActions({ children }: { children: ReactNode }) {
  const ctx = useContext(ActionsSlot)
  const claim = ctx?.claim
  useEffect(() => claim?.(), [claim])
  return ctx?.el ? createPortal(children, ctx.el) : null
}

/** Großer Kopf (Buddy o. ä.) statt Titelzeile: Typografie direkt auf dem grauen Grund. */
export function SheetHero({ art, title, subtitle }: { art: ReactNode; title: ReactNode; subtitle?: ReactNode }) {
  return (
    <div className="relative flex flex-col items-center px-1 pb-1 pt-2 text-center">
      {art}
      <h2 className="mt-2 text-[26px] font-bold leading-tight tracking-[-0.03em] text-cocoa">{title}</h2>
      {subtitle && <p className="tabular mt-1 text-sm text-cocoa-light">{subtitle}</p>}
    </div>
  )
}

/**
 * Abschnitt im Sheet: kleine Beschriftung (optional mit Element rechts) und darunter eine weiße Karte.
 * `bare` = ohne Karte (z. B. für Listen, die selbst eine Karte sind, oder Reihen aus Kacheln).
 */
export function SheetSection({
  title,
  right,
  children,
  bare = false,
  className = '',
}: {
  title?: ReactNode
  right?: ReactNode
  children: ReactNode
  bare?: boolean
  className?: string
}) {
  return (
    <section className={className}>
      {(title || right) && (
        <div className="mb-1.5 flex min-h-[20px] items-baseline justify-between gap-2 px-1">
          {title && <h3 className="text-[12px] font-semibold uppercase tracking-[0.06em] text-cocoa-muted">{title}</h3>}
          {right && <div className="tabular text-xs text-cocoa-muted">{right}</div>}
        </div>
      )}
      {bare ? children : <div className="card space-y-3">{children}</div>}
    </section>
  )
}
