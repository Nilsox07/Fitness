import type { CSSProperties } from 'react'
import { useNavigate } from 'react-router-dom'
import { Bookmark, Heart, Plus } from 'lucide-react'
import { useSavedMeals } from '../../hooks/useSavedMeals'
import { useRecipes } from '../../hooks/useRecipes'
import { useFavoriteRecipes } from '../../hooks/useFavoriteRecipes'
import { favoriteRecipes } from '../../lib/favorites'
import { savedMealTotals, sortSavedMeals, type SavedMeal } from '../../lib/savedMeals'
import { fmtInt } from '../../lib/nutritionHome'
import type { Meal, SavedRecipe } from '../../types'

/**
 * „Favoriten“ auf Ernährung: gespeicherte Mahlzeiten und Lieblingsrezepte – ein Tipp trägt sie
 * zur aktuellen Mahlzeit ein. Ohne Favoriten ein kurzer Hinweis, wie man welche anlegt.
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

  if (meals.length === 0 && favs.length === 0)
    return (
      <button
        className="flex w-full items-center gap-3 px-1 py-1 text-left text-[13px] text-cocoa-light"
        onClick={() => navigate('/recipes')}
        style={style}
      >
        <Heart size={16} className="shrink-0 text-cocoa-muted" />
        <span className="min-w-0 flex-1">
          Speichere eine Mahlzeit oder merk dir Rezepte mit ♥ – dann trägst du sie hier mit einem Tipp ein.
        </span>
      </button>
    )

  const items = [
    ...meals.map((m) => ({
      key: `m${m.id}`,
      name: m.name,
      kcal: savedMealTotals(m.items).kcal,
      sub: `${m.items.length} ${m.items.length === 1 ? 'Teil' : 'Teile'}`,
      Icon: Bookmark,
      run: () => onSaved(m),
    })),
    ...favs.map((r) => ({
      key: `r${r.id}`,
      name: r.title,
      kcal: r.kcal,
      sub: '1 Portion',
      Icon: Heart,
      run: () => onRecipe(r),
    })),
  ]

  return (
    <section style={style} aria-label="Favoriten">
      <div className="mb-2 flex items-baseline justify-between px-1">
        <h2 className="text-xs font-semibold uppercase tracking-wide text-cocoa-muted">Favoriten</h2>
        <button className="text-[13px] font-semibold text-cocoa-light" onClick={() => navigate('/recipes')}>
          Rezepte
        </button>
      </div>
      <div className="-mx-4 flex snap-x gap-2 overflow-x-auto scroll-px-4 px-4 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {items.map(({ key, name, kcal, sub, Icon, run }) => (
          <button
            key={key}
            disabled={busy}
            onClick={run}
            className="flex w-40 shrink-0 snap-start flex-col gap-2 rounded-2xl border border-sand-dark/60 bg-bg p-3 text-left transition active:scale-[0.98] disabled:opacity-60"
            aria-label={`${name} eintragen`}
          >
            <span className="flex w-full items-start justify-between gap-2">
              <Icon size={14} className="mt-0.5 shrink-0 text-cocoa-muted" />
              <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-food text-white">
                <Plus size={14} strokeWidth={3} />
              </span>
            </span>
            <span className="line-clamp-2 min-h-[2.5em] text-sm font-semibold leading-tight">{name}</span>
            <span className="tabular text-xs text-cocoa-light">
              {fmtInt(kcal)} kcal · {sub}
            </span>
          </button>
        ))}
      </div>
    </section>
  )
}
