import type { ReactNode, RefObject } from 'react'
import { createPortal } from 'react-dom'
import { RotateCcw, X, Zap, ZapOff } from 'lucide-react'

/** Leeres Vorschaubild: sonst zeigt der Android-WebView vor dem Start ein graues Play-Symbol. */
export const NO_POSTER = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7'

/**
 * Vollbild-Kamera im App-Design: Bild randlos, oben Titel + Schließen (+ Blitz), Rahmen und
 * Bedienung als Kinder. Bei Fehlern eine ruhige Meldung mit „Nochmal“ und optionalem Ausweg.
 */
export function CameraShell({
  title,
  videoRef,
  ready,
  error,
  onRetry,
  onClose,
  torch,
  onTorch,
  fallback,
  overlay,
  bottom,
}: {
  title: string
  videoRef: RefObject<HTMLVideoElement>
  ready: boolean
  error: string | null
  onRetry: () => void
  onClose: () => void
  torch?: { available: boolean; on: boolean }
  onTorch?: () => void
  /** z. B. „Aus Galerie wählen“, wenn die Kamera nicht geht */
  fallback?: ReactNode
  /** Rahmen über dem Bild */
  overlay?: ReactNode
  /** Bedienung unten */
  bottom?: ReactNode
}) {
  const round = 'grid h-11 w-11 place-items-center rounded-full bg-black/45 text-white transition active:scale-90'
  return createPortal(
    <div
      className="anim-fade fixed inset-0 z-[70] overflow-hidden bg-black text-white"
      role="dialog"
      aria-label={title}
    >
      <video
        ref={videoRef}
        poster={NO_POSTER}
        className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-500 ${ready ? 'opacity-100' : 'opacity-0'}`}
        autoPlay
        muted
        playsInline
      />
      {!error && overlay}

      <div className="absolute inset-x-0 top-0 flex items-center justify-between gap-3 px-4 pt-[calc(0.75rem+env(safe-area-inset-top))]">
        <button className={round} onClick={onClose} aria-label="Schließen">
          <X size={20} strokeWidth={2.4} />
        </button>
        <p className="rounded-[10px] bg-black/45 px-4 py-2 text-[15px] font-semibold">{title}</p>
        {torch?.available && onTorch ? (
          <button
            className={`${round} ${torch.on ? '!bg-white !text-black' : ''}`}
            onClick={onTorch}
            aria-label={torch.on ? 'Licht aus' : 'Licht an'}
            aria-pressed={torch.on}
          >
            {torch.on ? <Zap size={19} className="fill-current" /> : <ZapOff size={19} />}
          </button>
        ) : (
          <span className="h-11 w-11" aria-hidden />
        )}
      </div>

      {error ? (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 px-8 text-center">
          <p className="text-[17px] font-semibold leading-snug">{error}</p>
          <div className="flex flex-wrap justify-center gap-2">
            <button className="btn h-12 gap-2 bg-white px-5 text-black" onClick={onRetry}>
              <RotateCcw size={16} /> Nochmal
            </button>
            {fallback}
          </div>
        </div>
      ) : (
        bottom && (
          <div className="absolute inset-x-0 bottom-0 px-5 pb-[calc(1.5rem+env(safe-area-inset-bottom))] pt-10">
            {bottom}
          </div>
        )
      )}
    </div>,
    document.body,
  )
}

/** Vier Ecken als Rahmen (Sucher), außen abgedunkelt. */
export function Viewfinder({
  className = '',
  success = false,
  children,
}: {
  className?: string
  success?: boolean
  children?: ReactNode
}) {
  const corner = `absolute h-7 w-7 border-[3px] transition-colors duration-300 ${success ? 'border-brand' : 'border-white'}`
  return (
    <div
      className={`pointer-events-none absolute left-1/2 top-[44%] -translate-x-1/2 -translate-y-1/2 rounded-[26px] shadow-[0_0_0_9999px_rgb(0_0_0/0.5)] ${className}`}
    >
      <span className={`${corner} left-0 top-0 rounded-tl-[26px] border-b-0 border-r-0`} />
      <span className={`${corner} right-0 top-0 rounded-tr-[26px] border-b-0 border-l-0`} />
      <span className={`${corner} bottom-0 left-0 rounded-bl-[26px] border-r-0 border-t-0`} />
      <span className={`${corner} bottom-0 right-0 rounded-br-[26px] border-l-0 border-t-0`} />
      {children}
    </div>
  )
}
