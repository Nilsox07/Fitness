import { MyBuddy } from './MyBuddy'
import { openBuddySheet } from './BuddySheet'
import { haptic } from '../../lib/native'
import { useBuddy } from './useBuddy'

/**
 * Buddy als runder Knopf rechts neben der Menüleiste: öffnet Aktionen und Fragen passend zur Seite.
 * Er schwebt nicht mehr über dem Inhalt.
 */
export function BuddyButton() {
  const buddy = useBuddy()
  return (
    <button
      type="button"
      aria-label="Buddy – schnelle Aktionen und Fragen"
      onClick={() => {
        void haptic()
        openBuddySheet()
      }}
      className="grid h-14 w-14 shrink-0 place-items-center rounded-full bg-cream shadow-[0_10px_30px_-8px_rgb(0_0_0/0.18)] ring-1 ring-black/[0.04] transition active:scale-90 dark:shadow-none dark:ring-white/[0.06]"
    >
      <MyBuddy size={42} mood={buddy.mood} className="-mb-1" />
    </button>
  )
}
