import type { CSSProperties } from 'react'
import { useNavigate } from 'react-router-dom'
import { Heart, Plus } from 'lucide-react'
import { RecipeCover } from '../recipes/RecipeCards'
import { SectionHead } from '../ui/f2'
import { useSavedMeals } from '../../hooks/useSavedMeals'
import { useRecipes } from '../../hooks/useRecipes'
import { useFavoriteRecipes } from '../../hooks/useFavoriteRecipes'
import { favoriteRecipes } from '../../lib/favorites'
import { savedMealTotals, sortSavedMeals, type SavedMeal } from '../../lib/savedMeals'
import { fmtInt } from '../../lib/nutritionHome'
import type { Meal, SavedRecipe } from '../../types'

/**
 * „Favoriten“ auf Ernährung: gespeicherte Mahlzeiten und Lieblingsrezepte – ein Tipp trägt sie
 * zur aktuellen Mahlzeit ein. Ohne Favoriten nichts (der Hinweis steht als `FavoritesHint` weiter unten).
 */
export function FavoritesStrip({
  meal,
  busy,
  onSaved,
  onRecipe,
  style,
}: {
  meal: Meal
  busy?: boolean
  onSaved: (m: SavedMeal) => void
  onRecipe: (r: SavedRecipe) => void
  style?: CSSProperties
}) {
  const navigate = useNavigate()
  const { data: saved = [] } = useSavedMeals()
  const { data: recipes = [] } = useRecipes()
  const { ids } = useFavoriteRecipes()
  const favs = favoriteRecipes(recipes, ids)
  const meals = sortSavedMeals(saved, meal)

  if (meals.length === 0 && favs.length === 0) return null

  const items = [
    ...meals.map((m) => ({
      key: `m${m.id}`,
      name: m.name,
      kcal: savedMealTotals(m.items).kcal,
      sub: `${m.items.length} ${m.items.length === 1 ? 'Teil' : 'Teile'}`,
      cover: { title: m.name, ingredients: m.items.map((x) => x.name) },
      run: () => onSaved(m),
    })),
    ...favs.map((r) => ({
      key: `r${r.id}`,
      name: r.title,
      kcal: r.kcal,
      sub: '1 Portion',
      cover: r,
      run: () => onRecipe(r),
    })),
  ]

  return (
    <section style={style} aria-label="Favoriten" className="space-y-2.5">
      <SectionHead title="Favoriten" action="Rezepte" onAction={() => navigate('/recipes')} />
      <div className="-mx-4 flex gap-3 overflow-x-auto px-4 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {items.map(({ key, name, kcal, sub, cover, run }, i) => (
          <button
            key={key}
            disabled={busy}
            onClick={run}
            className="press anim-rise relative w-[150px] shrink-0 text-left disabled:opacity-60"
            style={{ animationDelay: `${i * 50}ms` }}
            aria-label={`${name} eintragen`}
          >
            <RecipeCover recipe={cover} iconSize={34} className="h-[112px] rounded-[24px]" />
            <span className="absolute right-2.5 top-[88px] grid h-10 w-10 place-items-center rounded-full border-4 border-bg bg-cocoa text-bg">
              <Plus size={16} strokeWidth={2.6} />
            </span>
            <span className="block px-1 pt-2.5">
              <span className="line-clamp-2 text-sm font-semibold leading-tight">{name}</span>
              <span className="tabular mt-0.5 block text-xs text-cocoa-light">
                {fmtInt(kcal)} kcal · {sub}
              </span>
            </span>
          </button>
        ))}
      </div>
    </section>
  )
}

/** Ohne Favoriten: kurzer Hinweis, wie man welche anlegt (selten gebraucht → unten auf der Seite). */
export function FavoritesHint({ style }: { style?: CSSProperties }) {
  const navigate = useNavigate()
  const { data: saved, isLoading: l1 } = useSavedMeals()
  const { data: recipes = [], isLoading: l2 } = useRecipes()
  const { ids } = useFavoriteRecipes()
  if (l1 || l2 || (saved?.length ?? 0) > 0 || favoriteRecipes(recipes, ids).length > 0) return null
  return (
    <button
      className="card press flex w-full items-center gap-3 text-left text-[13px] text-cocoa-light"
      onClick={() => navigate('/recipes')}
      style={style}
    >
      <Heart size={16} className="shrink-0 text-cocoa-muted" />
      <span className="min-w-0 flex-1">
        Speichere eine Mahlzeit oder merk dir Rezepte mit ♥ – dann trägst du sie oben mit einem Tipp ein.
      </span>
    </button>
  )
}
