import { useUserPrefs } from './usePrefsSync'
import { isDisliked, toggleDislike } from '../lib/swap'

/** „Mag ich nicht“ – geräteübergreifend in den Einstellungen. */
export function useDislikes() {
  const { prefs, save } = useUserPrefs()
  return {
    dislikes: prefs.dislikes,
    has: (name: string) => isDisliked(prefs.dislikes, name),
    toggle: (name: string) => save((cur) => ({ dislikes: toggleDislike(cur.dislikes, name) })),
  }
}
