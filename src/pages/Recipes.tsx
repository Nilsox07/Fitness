import { useEffect, useMemo, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { PenLine, Plus, Search, Sparkles, X } from 'lucide-react'
import { MyBuddy } from '../components/buddy/MyBuddy'
import { useAuth } from '../lib/auth'
import { useAiStatus } from '../hooks/useAi'
import { useAiGate } from '../hooks/usePremium'
import { PlusBadge } from '../components/premium/PlusBadge'
import { useFavoriteRecipes } from '../hooks/useFavoriteRecipes'
import { useRecipes, useToggleRecipeShared, useDeleteRecipe } from '../hooks/useRecipes'
import { useAddFoodEntry, useDietStyle, useFoodEntries, useNutritionSettings } from '../hooks/useNutrition'
import { useAllSets } from '../hooks/useWorkouts'
import { localDate } from '../lib/day'
import { scoreMeal, type MealScore } from '../lib/mealScore'
import { stagger } from '../components/nutrition-home/motion'
import { RecipeCreateSheet, type CreateMode } from '../components/recipes/RecipeCreateSheet'
import { ForYouCard, RecipeGridCard } from '../components/recipes/RecipeCards'
import { RecipeDetailSheet, type RecipeDayContext } from '../components/recipes/RecipeDetailSheet'
import { RecipeDiscover } from '../components/recipes/RecipeDiscover'
import { ImportTile, MyRecipesHero, RecipeHero } from '../components/recipes/RecipeHero'
import { ImportedRecipeSheet } from '../components/recipes/ImportedRecipeSheet'
import { ShareImportOverlay } from '../components/recipes/ShareImportOverlay'
import type { ImportedRecipe } from '../lib/ai'
import type { RecommendContext } from '../lib/recipeRecommend'
import {
  currentMeal,
  isHighProtein,
  recipeLogEntry,
  recipeTotals,
  recipesForToday,
} from '../components/recipes/recipeUtils'
import type { Meal, SavedRecipe } from '../types'
import { hintFoodMethod, track } from '../lib/track'
import { useKcalTarget } from '../hooks/useKcalTarget'

// ---------------------------------------------------------------------------
// „Für dich"-Karussell, Suche, Filter-Chips, 2-Spalten-Raster,
// Detail-Sheet mit Score/Makros/Nährwerten und Loggen; Erstellen per Sheet
// ---------------------------------------------------------------------------

type Filter = 'all' | 'protein' | 'friends'

function NewRecipes() {
  const { targetOn } = useKcalTarget()
  const { user } = useAuth()
  const { data: recipes, isLoading } = useRecipes()
  const { data: ai, isPending: aiPending } = useAiStatus()
  const aiOn = !!ai?.enabled
  // Rezept-Import/-Erstellung per KI nur mit Buddy Plus (sichtbar bleibt es trotzdem).
  const gate = useAiGate()
  const { data: settings } = useNutritionSettings()
  const date = localDate()
  const { data: entries } = useFoodEntries(date)
  const { data: allSets } = useAllSets()
  const addEntry = useAddFoodEntry()
  const toggle = useToggleRecipeShared()
  const del = useDeleteRecipe()

  const [sheet, setSheet] = useState<CreateMode | null>(null)
  const [importText, setImportText] = useState('')
  const [imported, setImported] = useState<ImportedRecipe | null>(null)
  // Über das Teilen-Menü gekommen → direkt Ladebildschirm statt Formular
  const [shareText, setShareText] = useState<string | null>(null)
  const [importError, setImportError] = useState<string | null>(null)
  const [params, setParams] = useSearchParams()
  const [searchOpen, setSearchOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState<Filter>('all')
  const [openId, setOpenId] = useState<string | null>(null)
  const [tab, setTab] = useState<'discover' | 'mine'>('discover')
  const diet = useDietStyle()

  const all = useMemo(() => recipes ?? [], [recipes])
  const mineCount = all.filter((r) => r.user_id === user?.id).length

  // Über das Teilen-Menü (/share) geschickter Link → Import-Sheet öffnen.
  useEffect(() => {
    let shared = params.get('import')
    // Falls die App direkt nach dem Teilen auf eine neue Version neu lädt, ist der
    // Link aus der Adresse schon weg → aus dem Zwischenspeicher wiederholen.
    if (shared) {
      try {
        sessionStorage.setItem('pending_import', JSON.stringify({ text: shared, at: Date.now() }))
      } catch {
        /* ignore */
      }
    } else {
      try {
        const p = JSON.parse(sessionStorage.getItem('pending_import') || 'null') as { text: string; at: number } | null
        if (p && Date.now() - p.at < 60000) shared = p.text
      } catch {
        /* ignore */
      }
    }
    if (!shared || aiPending) return // erst wissen, ob die KI verfügbar ist
    if (gate.canUse) setShareText(shared)
    else {
      setImportText(shared)
      setSheet('link')
    }
    if (params.get('import')) setParams({}, { replace: true })
  }, [params, setParams, aiPending, gate.canUse])

  // Neues eigenes Rezept gespeichert → „Meine Rezepte" zeigen.
  const prevMine = useRef<number | null>(null)
  useEffect(() => {
    if (isLoading) return
    if (prevMine.current != null && mineCount > prevMine.current) setTab('mine')
    prevMine.current = mineCount
  }, [mineCount, isLoading])
  const friendsCount = all.length - mineCount
  const hasFriends = friendsCount > 0
  const activeFilter: Filter = filter === 'friends' && !hasFriends ? 'all' : filter

  // Tageskontext: Rest-kcal/-Eiweiß für „Für dich" und den Score
  const day = useMemo<RecipeDayContext & { remainingProtein: number }>(() => {
    const eaten = (entries ?? []).reduce(
      (s, e) => ({ kcal: s.kcal + (Number(e.kcal) || 0), protein: s.protein + (Number(e.protein) || 0) }),
      { kcal: 0, protein: 0 },
    )
    const target = targetOn(date)
    const proteinTarget = settings?.protein_target ?? 0
    return {
      goal: settings?.goal ?? null,
      remainingKcal: target > 0 ? Math.round(target - eaten.kcal) : null,
      remainingProtein: Math.max(0, proteinTarget - eaten.protein),
      proteinTarget,
      carbsTarget: settings?.carbs_target ?? 0,
      fatTarget: settings?.fat_target ?? 0,
    }
  }, [entries, settings, allSets, date, targetOn])

  const recCtx = useMemo<RecommendContext>(
    () => ({
      goal: day.goal,
      diet,
      meal: currentMeal(),
      remainingKcal: day.remainingKcal,
      remainingProtein: day.remainingProtein,
    }),
    [day, diet],
  )
  const savedTitles = useMemo(() => new Set(all.filter((r) => r.user_id === user?.id).map((r) => r.title)), [all, user])

  const scores = useMemo(() => {
    const m = new Map<string, MealScore>()
    for (const r of all) m.set(r.id, scoreMeal(recipeTotals(r), { goal: day.goal, remainingKcal: day.remainingKcal }))
    return m
  }, [all, day.goal, day.remainingKcal])

  const forYou = useMemo(
    () => (all.length >= 3 ? recipesForToday(all, day.remainingKcal, day.remainingProtein) : []),
    [all, day.remainingKcal, day.remainingProtein],
  )

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase()
    return all.filter((r) => {
      if (activeFilter === 'protein' && !isHighProtein(r)) return false
      if (activeFilter === 'friends' && r.user_id === user?.id) return false
      if (!q) return true
      return (
        r.title.toLowerCase().includes(q) ||
        r.ingredients.some((i) => i.toLowerCase().includes(q)) ||
        (r.author_name ?? '').toLowerCase().includes(q)
      )
    })
  }, [all, query, activeFilter, user])

  const chips: { id: Filter; label: string }[] = [
    { id: 'all', label: 'Alle' },
    { id: 'protein', label: 'Proteinreich' },
    ...(hasFriends ? [{ id: 'friends' as const, label: 'Von Freunden' }] : []),
  ]

  const openRecipe = openId ? (all.find((r) => r.id === openId) ?? null) : null
  const openRecipeId = openRecipe?.id
  useEffect(() => {
    if (openRecipeId) track('recipe_viewed')
  }, [openRecipeId])
  const searching = query.trim().length > 0
  const subtitle = [
    `${mineCount} ${mineCount === 1 ? 'eigenes' : 'eigene'}`,
    ...(hasFriends ? [`${friendsCount} von Freunden`] : []),
  ].join(' · ')

  const log = (r: SavedRecipe, portions: number, meal: Meal) => {
    hintFoodMethod('recipe')
    track('recipe_cooked')
    return addEntry.mutateAsync(recipeLogEntry(r, portions, meal, localDate()))
  }

  const favs = useFavoriteRecipes()
  const iconBtn = 'grid h-11 w-11 place-items-center rounded-full transition active:scale-90'

  return (
    <div className="space-y-4">
      <header className="flex items-end justify-between gap-2" style={stagger(0)}>
        <div className="min-w-0">
          <h1 className="text-[34px] font-bold leading-[1.1] tracking-[-0.035em]">Rezepte</h1>
          <p className="mt-0.5 truncate text-sm text-cocoa-light">
            {tab === 'discover' ? 'Zum direkt Nachkochen' : isLoading ? 'Lädt…' : subtitle}
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          {(all.length > 0 || tab === 'discover') && (
            <button
              className={`${iconBtn} ${searchOpen ? 'bg-cocoa text-bg' : 'bg-cream text-cocoa'}`}
              onClick={() => {
                if (searchOpen) setQuery('')
                setSearchOpen((o) => !o)
              }}
              aria-label={searchOpen ? 'Suche schließen' : 'Rezepte suchen'}
              aria-expanded={searchOpen}
            >
              {searchOpen ? <X size={20} /> : <Search size={20} />}
            </button>
          )}
          <button
            className={`${iconBtn} bg-brand text-on-brand`}
            onClick={() => setSheet('menu')}
            aria-label="Neues Rezept"
          >
            <Plus size={22} strokeWidth={2.5} />
          </button>
        </div>
      </header>

      <div className="relative grid grid-cols-2 rounded-[14px] bg-cream p-1" role="tablist" style={stagger(0)}>
        <span
          aria-hidden
          className="absolute inset-y-1 left-1 w-[calc(50%-4px)] rounded-[12px] bg-cocoa transition-transform duration-[400ms] ease-[cubic-bezier(0.3,1.2,0.4,1)]"
          style={{ transform: tab === 'mine' ? 'translateX(100%)' : undefined }}
        />
        {(
          [
            ['discover', 'Entdecken'],
            ['mine', 'Meine Rezepte'],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            role="tab"
            aria-selected={tab === id}
            onClick={() => setTab(id)}
            className={`relative h-10 rounded-[12px] text-[15px] font-semibold transition-colors duration-300 ${
              tab === id ? 'text-bg' : 'text-cocoa-light'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === 'discover' && searchOpen && (
        <div className="anim-fade relative">
          <Search size={18} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-cocoa-muted" />
          <input
            className="input h-12 rounded-full bg-cream pl-11 ring-0 focus:ring-2"
            type="search"
            autoFocus
            placeholder="Rezepte oder Zutaten suchen"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
      )}

      {tab === 'discover' && (
        <RecipeDiscover
          ctx={recCtx}
          day={day}
          query={query}
          savedTitles={savedTitles}
          onLog={(entry) => addEntry.mutateAsync(entry)}
        />
      )}

      {tab === 'mine' && (
        <>
          {isLoading && (
            <div className="grid grid-cols-2 gap-3" aria-hidden="true">
              {[0, 1, 2, 3].map((i) => (
                <div key={i} className="overflow-hidden rounded-[24px] bg-cream">
                  <div className="aspect-[4/3] animate-pulse bg-sand" />
                  <div className="space-y-2 p-3">
                    <div className="h-3 w-4/5 animate-pulse rounded-full bg-sand" />
                    <div className="h-3 w-1/2 animate-pulse rounded-full bg-sand" />
                  </div>
                </div>
              ))}
            </div>
          )}

          {!isLoading && all.length === 0 && (
            <EmptyState
              aiOn={aiOn}
              locked={gate.locked}
              onCreate={(m) => (m !== 'ai' || gate.requirePlus()) && setSheet(m)}
            />
          )}

          {!isLoading && all.length > 0 && (
            <>
              {searchOpen && (
                <div className="anim-fade relative">
                  <Search
                    size={18}
                    className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-cocoa-muted"
                  />
                  <input
                    className="input h-12 rounded-full bg-cream pl-11 ring-0 focus:ring-2"
                    type="search"
                    autoFocus
                    placeholder="Rezepte oder Zutaten suchen"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Escape') {
                        setQuery('')
                        setSearchOpen(false)
                      }
                    }}
                  />
                </div>
              )}

              {!searching &&
                (forYou.length > 0 ? (
                  <RecipeHero
                    recipe={forYou[0]}
                    meal={currentMeal()}
                    reason="Passt noch in deinen Tag"
                    footnote={
                      day.remainingKcal != null && day.remainingKcal > 0
                        ? `Noch ${day.remainingKcal.toLocaleString('de-DE')} kcal heute · aus deinen Rezepten`
                        : 'Aus deinen Rezepten'
                    }
                    onOpen={() => setOpenId(forYou[0].id)}
                    onQuickLog={() => log(forYou[0], 1, currentMeal())}
                    style={stagger(1)}
                  />
                ) : (
                  <MyRecipesHero
                    count={mineCount}
                    favorites={favs.ids.length}
                    friends={friendsCount}
                    onCreate={() => setSheet('menu')}
                    style={stagger(1)}
                  />
                ))}

              {forYou.length > 1 && !searching && activeFilter === 'all' && (
                <section className="space-y-2.5" style={stagger(2)}>
                  <h2 className="px-1 text-[20px] font-bold tracking-[-0.02em]">Weitere Ideen</h2>
                  <div
                    key={forYou.map((r) => r.id).join()}
                    className="-mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto scroll-px-4 px-4 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
                  >
                    {forYou.slice(1).map((r, i) => (
                      <ForYouCard key={r.id} recipe={r} onOpen={() => setOpenId(r.id)} style={stagger(i + 2, 50)} />
                    ))}
                  </div>
                </section>
              )}

              <div className="-mx-4 flex gap-2 overflow-x-auto px-4 [scrollbar-width:none]" style={stagger(3)}>
                {chips.map((c) => (
                  <button
                    key={c.id}
                    onClick={() => setFilter(c.id)}
                    aria-pressed={activeFilter === c.id}
                    className={`h-9 shrink-0 rounded-[10px] px-3.5 text-sm font-semibold transition-colors duration-200 ${
                      activeFilter === c.id ? 'bg-cocoa text-bg' : 'bg-cream text-cocoa-light'
                    }`}
                  >
                    {c.label}
                  </button>
                ))}
              </div>

              {visible.length > 0 ? (
                <ul className="grid grid-cols-2 gap-3">
                  {visible.map((r, i) => (
                    <RecipeGridCard
                      key={r.id}
                      recipe={r}
                      score={scores.get(r.id)!}
                      mine={r.user_id === user?.id}
                      onOpen={() => setOpenId(r.id)}
                      onQuickLog={() => log(r, 1, currentMeal())}
                      fav={favs.isFav(r.id)}
                      onFav={() => favs.toggle(r.id)}
                      style={stagger(Math.min(i, 8) + 3, 45)}
                    />
                  ))}
                </ul>
              ) : (
                <div className="card anim-fade flex flex-col items-center gap-2 px-5 py-8 text-center">
                  <div className="grid h-12 w-12 place-items-center rounded-full bg-sand text-cocoa-light">
                    <Search size={22} />
                  </div>
                  <p className="text-sm font-semibold text-cocoa">Keine Treffer</p>
                  <p className="text-xs text-cocoa-light">Anderen Suchbegriff oder Filter probieren.</p>
                </div>
              )}
            </>
          )}
        </>
      )}

      {/* Selten gebraucht → unten: Rezept per Link übernehmen */}
      {aiOn && !searching && (tab === 'discover' || (!isLoading && all.length > 0)) && (
        <ImportTile
          locked={gate.locked}
          onClick={() => {
            if (!gate.requirePlus()) return
            setImportText('')
            setSheet('link')
          }}
        />
      )}

      {openRecipe && (
        <RecipeDetailSheet
          key={openRecipe.id}
          recipe={openRecipe}
          mine={openRecipe.user_id === user?.id}
          day={day}
          defaultMeal={currentMeal()}
          onLog={(p, m) => log(openRecipe, p, m)}
          fav={favs.isFav(openRecipe.id)}
          onFav={() => favs.toggle(openRecipe.id)}
          onToggleShared={() => toggle.mutate({ id: openRecipe.id, shared: !openRecipe.shared })}
          onDelete={() => {
            del.mutate(openRecipe.id)
            setOpenId(null)
          }}
          onClose={() => setOpenId(null)}
        />
      )}
      {sheet && (
        <RecipeCreateSheet
          initial={sheet}
          initialText={importText}
          aiEnabled={aiOn}
          initialError={importError}
          onClose={() => {
            clearPendingImport()
            setSheet(null)
            setImportText('')
            setImportError(null)
          }}
          onImported={(r) => {
            clearPendingImport()
            setSheet(null)
            setImportText('')
            setImportError(null)
            setImported(r)
          }}
        />
      )}
      {shareText && (
        <ShareImportOverlay
          text={shareText}
          onDone={(r) => {
            clearPendingImport()
            setShareText(null)
            setImported(r)
          }}
          onError={(msg) => {
            clearPendingImport()
            setImportText(shareText)
            setImportError(msg)
            setShareText(null)
            setSheet('link')
          }}
          onCancel={() => {
            clearPendingImport()
            setShareText(null)
          }}
        />
      )}
      {imported && <ImportedRecipeSheet recipe={imported} day={day} onClose={() => setImported(null)} />}
    </div>
  )
}

/** Leerer Zustand: großes Icon + zwei Kacheln (KI / selbst). */
function EmptyState({ aiOn, locked, onCreate }: { aiOn: boolean; locked: boolean; onCreate: (m: CreateMode) => void }) {
  const tile = 'press flex flex-col items-center justify-center gap-1.5 rounded-[24px] px-3 py-5 text-sm font-semibold'
  return (
    <div className="space-y-6 pt-6" style={stagger(1)}>
      <div className="flex flex-col items-center gap-3 text-center">
        <MyBuddy size={96} mood="hungry" />
        <div>
          <p className="text-lg font-bold text-cocoa">Noch keine Rezepte</p>
          <p className="mx-auto mt-1 max-w-[16rem] text-sm text-cocoa-light">
            Leg dein erstes Rezept an — mit Nährwerten, Zutaten und Zubereitung.
          </p>
        </div>
      </div>
      <div className={`grid gap-3 ${aiOn ? 'grid-cols-2' : 'grid-cols-1'}`}>
        {aiOn && (
          <button className={`${tile} bg-brand text-on-brand`} onClick={() => onCreate('ai')}>
            <Sparkles size={24} />
            Mit KI erstellen
            {locked && <PlusBadge onDark />}
          </button>
        )}
        <button
          className={`${tile} ${aiOn ? 'bg-cream text-cocoa' : 'bg-brand text-on-brand'}`}
          onClick={() => onCreate('manual')}
        >
          <PenLine size={24} />
          Selbst eintragen
        </button>
      </div>
    </div>
  )
}

function clearPendingImport() {
  try {
    sessionStorage.removeItem('pending_import')
  } catch {
    /* ignore */
  }
}

export default function Recipes() {
  return <NewRecipes />
}
