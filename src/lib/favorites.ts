// Lieblingsrezepte: nur IDs in den Nutzer-Einstellungen (profiles.prefs) – keine eigene Tabelle nötig.
import type { SavedRecipe } from '../types'

/** Fügt hinzu bzw. entfernt; Neueste zuerst, höchstens 50. */
export function toggleFavorite(ids: string[], id: string): string[] {
  return ids.includes(id) ? ids.filter((x) => x !== id) : [id, ...ids].slice(0, 50)
}

/** Lieblingsrezepte in der gemerkten Reihenfolge; gelöschte Rezepte fallen weg. */
export function favoriteRecipes(recipes: SavedRecipe[], ids: string[]): SavedRecipe[] {
  const byId = new Map(recipes.map((r) => [r.id, r]))
  return ids.map((id) => byId.get(id)).filter((r): r is SavedRecipe => !!r)
}
