import { useEffect, useId, useRef, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { ChevronLeft, X } from 'lucide-react'
import { useBackClose } from '../../lib/backStack'

/**
 * Bottom-Sheet (F2): grauer Grund, Griff, Titelzeile mit rundem Schließen-Knopf, Inhalte in
 * weißen Karten (`bg-cream`) und unten genau eine Kapsel als Hauptaktion (`footer`).
 * Per Portal in <body>, Escape/Tipp außerhalb/Android-Zurück schließt.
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
  bodyClassName = 'space-y-5',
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
  // Android-Zurück-Taste schließt das Sheet statt die Seite darunter zu wechseln
  useBackClose(() => !busyRef.current && closeRef.current())

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !busyRef.current) closeRef.current()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  return createPortal(
    <div
      className={`anim-fade fixed inset-0 ${z} flex items-end justify-center bg-black/50 pt-[env(safe-area-inset-top)]`}
      onClick={() => !busy && onClose()}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={hero ? undefined : titleId}
        aria-label={hero ? title : undefined}
        className={`anim-sheet flex w-full max-w-md flex-col overflow-hidden rounded-t-[30px] bg-bg shadow-2xl ${
          full ? 'h-[94vh] max-h-[94vh]' : 'max-h-[92vh]'
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Kopfzeile */}
        <div className={`relative shrink-0 px-5 pt-2 ${hero ? 'pb-0' : 'pb-3'}`}>
          <div className="mx-auto h-1 w-9 rounded-full bg-sand-dark" />
          {hero ? (
            <CloseButton onClick={onClose} disabled={busy} className="absolute right-4 top-3 z-10" />
          ) : (
            <div className="mt-2 flex items-center gap-3">
              {onBack && (
                <button
                  className="-ml-1 grid h-11 w-11 shrink-0 place-items-center rounded-full bg-cream text-cocoa transition active:scale-90 disabled:opacity-40"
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
                {subtitle && <p className="tabular truncate text-[13px] text-cocoa-light">{subtitle}</p>}
              </div>
              <CloseButton onClick={onClose} disabled={busy} />
            </div>
          )}
        </div>

        <div
          className={`min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pt-1 ${
            footer ? 'pb-5' : 'pb-[calc(1.5rem+env(safe-area-inset-bottom))]'
          } ${bodyClassName}`}
        >
          {hero}
          {children}
        </div>

        {footer && <SheetFooter>{footer}</SheetFooter>}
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

/** Feste Fußzeile mit Safe-Area-Abstand: die Hauptaktion als Kapsel, Nebenaktionen als Text darunter. */
export function SheetFooter({ children }: { children: ReactNode }) {
  return (
    <div className="shrink-0 space-y-2 bg-bg px-5 pb-[calc(1rem+env(safe-area-inset-bottom))] pt-3">{children}</div>
  )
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
