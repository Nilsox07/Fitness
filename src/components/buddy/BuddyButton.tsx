import { MyBuddy } from './MyBuddy'
import { openBuddySheet } from './BuddySheet'
import { haptic } from '../../lib/native'
import { useBuddy } from './useBuddy'

/**
 * Buddy als runder Knopf rechts neben der Menüleiste: öffnet Aktionen und Fragen passend zur Seite.
 * Er schwebt nicht mehr über dem Inhalt. `className` = Fläche (gleich wie die Menüleiste).
 */
export function BuddyButton({ className = 'bg-cream' }: { className?: string }) {
  const buddy = useBuddy()
  return (
    <button
      type="button"
      aria-label="Buddy – schnelle Aktionen und Fragen"
      onClick={() => {
        void haptic()
        openBuddySheet()
      }}
      className={`grid h-14 w-14 shrink-0 place-items-center rounded-full transition active:scale-90 ${className}`}
    >
      <MyBuddy size={42} mood={buddy.mood} className="-mb-1" />
    </button>
  )
}
