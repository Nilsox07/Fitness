import { useUserPrefs } from './usePrefsSync'
import { toggleFavorite } from '../lib/favorites'

/** Lieblingsrezepte (geräteübergreifend über profiles.prefs). */
export function useFavoriteRecipes() {
  const { prefs, save } = useUserPrefs()
  const ids = prefs.favoriteRecipes
  return {
    ids,
    isFav: (id: string) => ids.includes(id),
    toggle: (id: string) => void save({ favoriteRecipes: toggleFavorite(ids, id) }),
  }
}
