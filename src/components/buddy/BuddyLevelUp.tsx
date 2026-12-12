import { useEffect } from 'react'
import { useUserPrefs } from '../../hooks/usePrefsSync'
import { rankForSessions } from '../../lib/gamification'
import { levelCard } from '../../lib/shareCard'
import { openShareImage } from '../share/ShareHost'
import { showBuddyMoment } from './BuddyMoment'
import { useBuddyLevelUp } from './useBuddy'
import { unlocksAtLevel } from '../../lib/unlockReveal'
import { revealUnlocks } from './UnlockReveal'

/**
 * Einzige Level-up-Feier der neuen App (Buddy-Level). Rendert nichts; steht ein
 * Aufstieg an, erscheint ein großer Buddy-Moment. Der gefeierte Level wird geteilt
 * gespeichert (`seen_buddy_level`) → keine Doppel-Feier, auch wenn die Komponente
 * mehrfach gemountet ist (BuddyMomentHost, Fortschritts-Karten).
 */
export function BuddyLevelUp() {
  const { info, celebrate, dismiss } = useBuddyLevelUp()
  const { level, sessions, xp } = info
  const { playful } = useUserPrefs().prefs

  useEffect(() => {
    if (!celebrate) return
    // Spiel-Elemente aus: Level still weiterzählen, keine Feier
    if (!playful) {
      dismiss()
      return
    }
    dismiss()
    // Gibt es mit diesem Level etwas Neues? Dann die Enthüllung statt des einfachen Moments.
    // auch knapp übersprungene Level (zwei Level auf einmal) – schon Gezeigtes filtert revealUnlocks heraus
    const fresh = [level - 2, level - 1, level].filter((l) => l > 1).flatMap(unlocksAtLevel)
    if (fresh.length) {
      revealUnlocks(fresh)
      return
    }
    showBuddyMoment({
      key: `level-${level}`,
      mood: 'cheer',
      title: `Level ${level} erreicht!`,
      subtitle: 'Weiter so – beim nächsten Level wartet vielleicht ein neues Outfit.',
      chips: [
        { value: String(level), label: 'Level' },
        { value: String(sessions), label: sessions === 1 ? 'Training' : 'Trainings' },
        { value: xp.toLocaleString('de-DE'), label: 'XP' },
      ],
      action: {
        label: 'Teilen',
        onClick: () =>
          openShareImage({
            title: 'Level teilen',
            card: levelCard({ level, sessions, xp, rank: rankForSessions(sessions).title }),
            filename: `buddy-level-${level}`,
            mood: 'cheer',
            kind: 'level',
          }),
      },
    })
  }, [celebrate, dismiss, level, sessions, xp, playful])

  return null
}
