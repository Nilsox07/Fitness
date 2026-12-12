import type { CSSProperties, ReactNode } from 'react'
import { Check, ChevronRight, Eye, EyeOff, Share2, ShoppingBasket } from 'lucide-react'
import { BigNum } from '../ui/f2'

const SUB = 'text-bg/60 dark:text-cocoa-light'
const SOFT = 'bg-bg/[0.12] dark:bg-white/10'

/**
 * Hauptkarte der Einkaufsliste: wie viel noch fehlt, Fortschritt und „Erledigte ausblenden“.
 * Ohne Artikel: kurzer Leerzustand mit einer Aktion (`action`).
 */
export function ShoppingHero({
  open,
  total,
  hideDone,
  onHideDone,
  action,
  style,
}: {
  /** offene Artikel (Plan + „Fehlt mir“) */
  open: number
  total: number
  hideDone?: boolean
  onHideDone?: (v: boolean) => void
  /** Knopf unten (z. B. „Plan erstellen“) */
  action?: ReactNode
  style?: CSSProperties
}) {
  const done = total - open
  const complete = total > 0 && open === 0
  return (
    <section
      className="hero relative overflow-hidden bg-cocoa p-5 text-bg dark:bg-sand-light dark:text-cocoa"
      style={style}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className={`text-[12px] font-semibold uppercase tracking-[0.06em] ${SUB}`}>Einkauf</p>
          {total === 0 ? (
            <h2 className="mt-1.5 text-[26px] font-bold leading-tight tracking-[-0.03em]">Noch keine Liste</h2>
          ) : complete ? (
            <h2 className="mt-1.5 flex items-center gap-2 text-[26px] font-bold leading-tight tracking-[-0.03em]">
              <Check size={24} strokeWidth={3} className="text-brand" /> Alles erledigt
            </h2>
          ) : (
            <BigNum className="mt-2" value={open} unit="offen" size="xl" />
          )}
        </div>
        {onHideDone && total > 0 && (
          <button
            className={`grid h-11 w-11 shrink-0 place-items-center rounded-full transition active:scale-90 ${
              hideDone ? 'bg-bg text-cocoa dark:bg-cocoa dark:text-bg' : SOFT
            }`}
            onClick={() => onHideDone(!hideDone)}
            aria-pressed={!!hideDone}
            aria-label="Erledigte ausblenden"
            title="Erledigte ausblenden"
          >
            {hideDone ? <EyeOff size={18} /> : <Eye size={18} />}
          </button>
        )}
      </div>

      {total > 0 ? (
        <>
          <div className="mt-4 h-2 overflow-hidden rounded-full bg-bg/[0.14] dark:bg-white/10" aria-hidden>
            <div
              className="anim-grow-x h-full rounded-full bg-brand transition-[width] duration-500 ease-out"
              style={{ width: `${(done / total) * 100}%` }}
            />
          </div>
          <p className={`tabular mt-2 text-xs ${SUB}`}>
            {done} von {total} erledigt
            {hideDone && done > 0 ? ' · Erledigte ausgeblendet' : ''}
          </p>
        </>
      ) : (
        <p className={`mt-1 text-sm ${SUB}`}>Erstell einen Plan – die Einkaufsliste dazu entsteht automatisch.</p>
      )}
      {action && <div className="mt-5">{action}</div>}
    </section>
  )
}

/** Großer Knopf auf der Hauptkarte (hell auf dunkel); `primary` = Akzent für die eine klare Aktion. */
export function HeroAction({
  children,
  onClick,
  primary = false,
}: {
  children: ReactNode
  onClick: () => void
  primary?: boolean
}) {
  return (
    <button
      className={
        primary
          ? 'btn-primary h-12 min-w-0 flex-1 gap-2'
          : `press flex h-12 min-w-0 flex-1 items-center justify-center gap-2 rounded-full text-[15px] font-semibold ${SOFT}`
      }
      onClick={onClick}
    >
      {children}
    </button>
  )
}

/** Dunkle Kachel unten: Liste teilen (selten gebraucht → ans Ende). */
export function ShareTile({ disabled, onShare }: { disabled: boolean; onShare: () => void }) {
  return (
    <button
      className="ink press flex w-full items-center gap-3 rounded-[24px] bg-cocoa p-4 text-left text-bg disabled:opacity-60 dark:text-cocoa"
      onClick={onShare}
      disabled={disabled}
    >
      <span className={`grid h-11 w-11 shrink-0 place-items-center rounded-[14px] ${SOFT}`}>
        <Share2 size={19} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[15px] font-semibold">Liste teilen</span>
        <span className="block truncate text-xs opacity-60">Offene Artikel als Text senden</span>
      </span>
      <ChevronRight size={17} className="shrink-0 opacity-60" />
    </button>
  )
}

/** Dunkle Kachel unter dem Plan: offene Einkäufe, Tipp wechselt zur Einkaufsliste. */
export function ShoppingTile({ open, total, onClick }: { open: number; total: number; onClick: () => void }) {
  return (
    <button
      className="ink press flex w-full items-center gap-3 rounded-[24px] bg-cocoa p-4 text-left text-bg dark:text-cocoa"
      onClick={onClick}
    >
      <span className={`grid h-11 w-11 shrink-0 place-items-center rounded-[14px] ${SOFT}`}>
        <ShoppingBasket size={19} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[15px] font-semibold">Einkaufsliste</span>
        <span className="tabular block truncate text-xs opacity-60">
          {open > 0 ? `${open} von ${total} Artikeln offen` : 'Alles erledigt'}
        </span>
      </span>
      <ChevronRight size={17} className="shrink-0 opacity-60" />
    </button>
  )
}
