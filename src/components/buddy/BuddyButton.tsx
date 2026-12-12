import { MyBuddy } from './MyBuddy'
import { openBuddySheet } from './BuddySheet'
import { haptic } from '../../lib/native'
import { useBuddy } from './useBuddy'

/**
 * Buddy als runder Knopf rechts neben der Menüleiste: öffnet Aktionen und Fragen passend zur Seite.
 * Er schwebt nicht mehr über dem Inhalt. `className` = Fläche (gleich wie die Menüleiste).
 */
export function BuddyButton({ className = 'bg-cream', dot = false }: { className?: string; dot?: boolean }) {
  const buddy = useBuddy()
  return (
    <button
      type="button"
      aria-label={dot ? 'Buddy – ein Hinweis wartet' : 'Buddy – schnelle Aktionen und Fragen'}
      onClick={() => {
        void haptic()
        openBuddySheet()
      }}
      className={`relative grid h-14 w-14 shrink-0 place-items-center rounded-full transition active:scale-90 ${className}`}
    >
      <MyBuddy size={42} mood={buddy.mood} className="-mb-1" />
      {/* Hinweis wartet im Buddy-Sheet */}
      {dot && (
        <span
          aria-hidden
          className="absolute right-0.5 top-0.5 h-3.5 w-3.5 rounded-full bg-brand ring-[3px] ring-cream dark:ring-[rgb(var(--c-raised))]"
        />
      )}
    </button>
  )
}
