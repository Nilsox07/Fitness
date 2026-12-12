import { useEffect, useId, useMemo, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import {
  CalendarCheck,
  CalendarPlus,
  Check,
  ChefHat,
  Ellipsis,
  Loader2,
  Minus,
  Plus,
  Share2,
  ShoppingBasket,
  Trash2,
  TriangleAlert,
  X,
  Heart,
} from 'lucide-react'
import { scoreMeal } from '../../lib/mealScore'
import { MEALS, MEAL_LABEL, type Meal, type NutritionGoal, type PlanMeal, type SavedRecipe } from '../../types'
import { useActivePlan } from '../../hooks/useActivePlan'
import { addToPlan, nextDays } from '../../lib/activePlan'
import { addToShoppingList } from '../../lib/shoppingExtras'
import { localDate } from '../../lib/day'
import { haptic } from '../../lib/native'
import { ScoreRing, TONE_TEXT } from '../food/ScoreRing'
import { FiberBar, MacroBar } from '../food/MacroBar'
import { DEFAULT_FIBER_TARGET } from '../../lib/nutrition'
import { NutrientList } from '../food/NutrientList'
import { useCountUp } from '../food/useCountUp'
import { FriendChip, RecipeCover } from './RecipeCards'
import { fmtPortions, recipeTotals } from './recipeUtils'
import { useBackClose } from '../../lib/backStack'
import { CookMode } from './CookMode'
import { BigNum, Label } from '../ui/f2'
import { askConfirm } from '../ui/ConfirmHost'

/** Tageskontext für Score und Nährwert-Prozente. */
export interface RecipeDayContext {
  goal: NutritionGoal | null
  /** Noch offene kcal heute (null = kein Ziel) */
  remainingKcal: number | null
  proteinTarget: number
  carbsTarget: number
  fatTarget: number
}

const MIN_P = 0.5
const MAX_P = 10

/** Rezept-Detail als Bottom-Sheet: Hero, Portionen, Score, Makros, Zutaten, Schritte, Loggen. */
export function RecipeDetailSheet({
  recipe,
  mine,
  day,
  defaultMeal,
  onLog,
  onToggleShared,
  onDelete,
  onClose,
  badges = [],
  extra,
  heroImage,
  footerAction,
  onSaveRecipe,
  fav,
  onFav,
}: {
  recipe: SavedRecipe
  mine: boolean
  day: RecipeDayContext
  defaultMeal: Meal
  /** Loggt `portions` Portionen; wirft bei Fehler. */
  onLog: (portions: number, meal: Meal) => Promise<unknown>
  onToggleShared: () => void
  onDelete: () => void
  onClose: () => void
  /** Zusätzliche Chips im Kopf (z. B. „15 Min", „Vegan") */
  badges?: string[]
  /** Zusätzlicher Inhalt oben im Sheet (z. B. Empfehlungsgrund, Speichern) */
  extra?: ReactNode
  /** Foto statt Farbverlauf im Kopf (z. B. Vorschaubild eines TikTok-Videos) */
  heroImage?: string | null
  /** Zusätzlicher Knopf im Fuß neben „Hinzufügen" (z. B. „Speichern") */
  footerAction?: ReactNode
  /** Beim Nachkochen anbieten: Rezept in „Meine Rezepte“ speichern (nur wenn noch nicht gespeichert) */
  onSaveRecipe?: () => Promise<unknown>
  /** Lieblingsrezept-Herz im Kopf (nur für gespeicherte Rezepte) */
  fav?: boolean
  onFav?: () => void
}) {
  const titleId = useId()
  const [portions, setPortions] = useState(1)
  const [meal, setMeal] = useState<Meal>(defaultMeal)
  const [menu, setMenu] = useState(false)
  const [saving, setSaving] = useState(false)
  const [done, setDone] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [cooking, setCooking] = useState(false)
  // Verbindung zu Wochenplan und Einkauf
  const active = useActivePlan()
  const [planOpen, setPlanOpen] = useState(false)
  const [note, setNote] = useState<string | null>(null)
  const [listed, setListed] = useState(false)
  const today = localDate()

  function planFor(date: string, label: string) {
    const item: PlanMeal = {
      meal,
      name: recipe.title,
      kcal: Math.round(totals.kcal),
      protein: Math.round(totals.protein),
      carbs: Math.round(totals.carbs),
      fat: Math.round(totals.fat),
    }
    void active.setPlan(addToPlan(active.plan, date, item, today))
    setPlanOpen(false)
    setNote(`${label === 'Heute' || label === 'Morgen' ? label : `Am ${label}`} eingeplant · ${MEAL_LABEL[meal]}`)
    void haptic('success')
  }

  function toShopping() {
    for (const it of recipe.ingredients) addToShoppingList(it)
    setListed(true)
    void haptic('success')
  }

  const totals = useMemo(() => recipeTotals(recipe, portions), [recipe, portions])
  const score = useMemo(
    () => scoreMeal(totals, { goal: day.goal, remainingKcal: day.remainingKcal }),
    [totals, day.goal, day.remainingKcal],
  )
  const bigKcal = Math.round(useCountUp(totals.kcal))

  const closeRef = useRef(onClose)
  closeRef.current = onClose
  const busyRef = useRef(saving)
  busyRef.current = saving
  const cookingRef = useRef(cooking)
  cookingRef.current = cooking
  useBackClose(() => !busyRef.current && closeRef.current())

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || busyRef.current || cookingRef.current) return
      closeRef.current()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  // Nach dem Loggen kurz den Haken zeigen, dann schließen
  useEffect(() => {
    if (!done) return
    const t = setTimeout(() => closeRef.current(), 700)
    return () => clearTimeout(t)
  }, [done])

  async function log() {
    if (saving || done) return
    setError(null)
    setSaving(true)
    try {
      await onLog(portions, meal)
      try {
        navigator.vibrate?.(10)
      } catch {
        /* ignore */
      }
      setDone(true)
    } catch (e) {
      const detail = e instanceof Error && e.message ? ` (${e.message})` : ''
      setError(`Hinzufügen fehlgeschlagen${detail}. Bitte nochmal versuchen.`)
    } finally {
      setSaving(false)
    }
  }

  const step = (d: number) => setPortions((p) => Math.min(MAX_P, Math.max(MIN_P, p + d)))
  const overlayBtn = 'grid h-10 w-10 place-items-center rounded-full bg-black/35 text-white transition active:scale-90'

  return createPortal(
    <div
      className="anim-fade fixed inset-0 z-50 flex items-end justify-center bg-black/50"
      onClick={() => !saving && onClose()}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="anim-sheet flex max-h-[92vh] w-full max-w-md flex-col overflow-hidden rounded-t-3xl bg-bg shadow-2xl"
        onClick={(e) => {
          e.stopPropagation()
          if (menu) setMenu(false)
        }}
      >
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
          {/* Hero */}
          <RecipeCover recipe={recipe} iconSize={52} iconClassName="-translate-y-12" className="h-60 w-full">
            {heroImage && <img src={heroImage} alt="" className="absolute inset-0 h-full w-full object-cover" />}
            <div className="absolute inset-x-0 top-0 flex items-start justify-between px-4 pt-2.5">
              <div className="absolute left-1/2 top-2.5 h-1 w-10 -translate-x-1/2 rounded-full bg-white/60" />
              <button className={`${overlayBtn} mt-2`} onClick={onClose} disabled={saving} aria-label="Schließen">
                <X size={18} strokeWidth={2.5} />
              </button>
              <div className="mt-2 flex gap-2">
                {onFav && (
                  <button
                    className={overlayBtn}
                    onClick={onFav}
                    aria-pressed={!!fav}
                    aria-label={fav ? 'Aus Favoriten entfernen' : 'Als Favorit merken'}
                  >
                    <Heart size={17} strokeWidth={2.5} fill={fav ? 'currentColor' : 'none'} />
                  </button>
                )}
                {mine && (
                  <div className="relative">
                    <button
                      className={overlayBtn}
                      onClick={(e) => {
                        e.stopPropagation()
                        setMenu((m) => !m)
                      }}
                      aria-label="Rezept-Aktionen"
                      aria-haspopup="menu"
                      aria-expanded={menu}
                    >
                      <Ellipsis size={18} strokeWidth={2.5} />
                    </button>
                    {menu && (
                      <div
                        role="menu"
                        className="anim-fade absolute right-0 top-12 z-10 w-56 overflow-hidden rounded-2xl bg-cream py-1 text-sm text-cocoa shadow-xl ring-1 ring-sand-dark/50"
                      >
                        <button
                          role="menuitem"
                          className="flex w-full items-center gap-2.5 px-4 py-2.5 text-left hover:bg-sand-light"
                          onClick={() => {
                            onToggleShared()
                            setMenu(false)
                          }}
                        >
                          {recipe.shared ? (
                            <Check size={16} className="text-cocoa" />
                          ) : (
                            <Share2 size={16} className="text-cocoa-light" />
                          )}
                          {recipe.shared ? 'Nicht mehr teilen' : 'Mit Freunden teilen'}
                        </button>
                        <button
                          role="menuitem"
                          className="flex w-full items-center gap-2.5 px-4 py-2.5 text-left text-red-500 hover:bg-sand-light dark:text-red-400"
                          onClick={() => {
                            setMenu(false)
                            void askConfirm({
                              title: `„${recipe.title}“ löschen?`,
                              confirm: 'Löschen',
                              danger: true,
                            }).then((ok) => ok && onDelete())
                          }}
                        >
                          <Trash2 size={16} />
                          Löschen
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
            <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/60 via-black/25 to-transparent px-5 pb-4 pt-16">
              <h2 id={titleId} className="line-clamp-2 text-2xl font-bold leading-tight text-white drop-shadow-sm">
                {recipe.title}
              </h2>
              <div className="-mx-5 mt-2 flex items-center gap-2 overflow-x-auto px-5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden [&>span]:shrink-0">
                <span className="tabular rounded-[8px] bg-black/30 px-3 py-1 text-xs font-semibold text-white">
                  {bigKcal} kcal
                </span>
                {mine && recipe.shared && (
                  <span className="rounded-[8px] bg-black/30 px-3 py-1 text-xs font-semibold text-white">geteilt</span>
                )}
                {badges.map((b) => (
                  <span key={b} className="rounded-[8px] bg-black/30 px-3 py-1 text-xs font-semibold text-white">
                    {b}
                  </span>
                ))}
              </div>
            </div>
          </RecipeCover>

          <div className="space-y-3 px-4 pb-6 pt-4">
            {extra}
            {(recipe.steps.length > 0 || recipe.ingredients.length > 0) && (
              <button
                className="btn w-full gap-2 bg-cream py-3.5 text-cocoa"
                onClick={() => setCooking(true)}
                disabled={saving || done}
              >
                <ChefHat size={18} /> Nachkochen
              </button>
            )}
            {!mine && recipe.author_name && (
              <div className="flex items-center gap-1.5 px-1 text-xs text-cocoa-light">
                Geteilt von <FriendChip name={recipe.author_name} className="text-xs font-semibold text-cocoa" />
              </div>
            )}

            {/* Portionen */}
            <div className="card flex items-center justify-between gap-3">
              <div>
                <div className="text-sm font-semibold text-cocoa">Portionen</div>
                <div className="text-xs text-cocoa-muted">
                  Rezept ergibt {fmtPortions(Math.max(1, recipe.servings || 1))}
                </div>
              </div>
              <div className="flex items-center gap-1 rounded-[14px] bg-sand p-1">
                <button
                  className="grid h-9 w-9 place-items-center rounded-[14px] bg-cream text-cocoa transition active:scale-90 disabled:opacity-40"
                  onClick={() => step(-0.5)}
                  disabled={portions <= MIN_P}
                  aria-label="Weniger Portionen"
                >
                  <Minus size={16} strokeWidth={2.5} />
                </button>
                <span className="tabular min-w-[2.5rem] text-center text-base font-bold text-cocoa" aria-live="polite">
                  {fmtPortions(portions)}
                </span>
                <button
                  className="grid h-9 w-9 place-items-center rounded-[14px] bg-cream text-cocoa transition active:scale-90 disabled:opacity-40"
                  onClick={() => step(0.5)}
                  disabled={portions >= MAX_P}
                  aria-label="Mehr Portionen"
                >
                  <Plus size={16} strokeWidth={2.5} />
                </button>
              </div>
            </div>

            {/* Score */}
            <div className="card space-y-4">
              <div className="flex items-center gap-4">
                <ScoreRing score={score.score} tone={score.tone} />
                <div className="min-w-0 flex-1">
                  <div className={`text-lg font-bold ${TONE_TEXT[score.tone]}`}>{score.label}</div>
                  <p className="mt-0.5 text-sm leading-snug text-cocoa-light">
                    Mahlzeit-Score für {fmtPortions(portions)} {portions === 1 ? 'Portion' : 'Portionen'}
                  </p>
                </div>
              </div>
              {score.highlights.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {score.highlights.map((h) => (
                    <span
                      key={h.text}
                      className="anim-fade inline-flex items-center gap-1 rounded-[8px] bg-sand px-2.5 py-1 text-xs font-medium text-cocoa"
                    >
                      {h.kind === 'good' ? (
                        <Check size={13} strokeWidth={2.75} className="text-good" />
                      ) : (
                        <TriangleAlert size={13} className="text-gold" />
                      )}
                      {h.text}
                    </span>
                  ))}
                </div>
              )}
            </div>

            {/* Kennzahl als dunkle Kachel (Abwechslung zwischen den weißen Karten) */}
            <section className="ink space-y-3 rounded-[24px] bg-cocoa p-4 text-bg dark:text-cocoa">
              <p className="text-[12px] font-semibold uppercase tracking-[0.06em] text-bg/60 dark:text-cocoa-light">
                Kalorien & Makros
              </p>
              <BigNum value={bigKcal} unit="kcal" size="lg" />
              <MacroBar dark protein={totals.protein} carbs={totals.carbs} fat={totals.fat} />
              <FiberBar dark fiber={totals.fiber} target={DEFAULT_FIBER_TARGET} />
            </section>

            {recipe.ingredients.length > 0 && (
              <Section
                title="Zutaten"
                right={
                  <span className="text-xs text-cocoa-muted">
                    für {fmtPortions(Math.max(1, recipe.servings || 1))}{' '}
                    {(recipe.servings || 1) === 1 ? 'Portion' : 'Portionen'}
                  </span>
                }
              >
                <ul className="divide-y divide-sand-dark/40 rounded-[24px] bg-cream px-4">
                  {recipe.ingredients.map((it, i) => (
                    <li key={i} className="flex items-start gap-3 py-3 text-sm text-cocoa">
                      <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-cocoa-muted" />
                      <span className="min-w-0 flex-1">{it}</span>
                    </li>
                  ))}
                </ul>
                <button
                  className="mt-2 flex h-11 items-center gap-2 rounded-full bg-cream px-4 text-sm font-semibold text-cocoa transition active:scale-[0.97] disabled:opacity-60"
                  onClick={toShopping}
                  disabled={listed}
                >
                  {listed ? <Check size={16} strokeWidth={2.8} /> : <ShoppingBasket size={16} />}
                  {listed ? 'Auf der Einkaufsliste' : 'Alles auf die Einkaufsliste'}
                </button>
              </Section>
            )}

            {recipe.steps.length > 0 && (
              <Section title="Zubereitung" card>
                <ol className="space-y-4">
                  {recipe.steps.map((st, i) => (
                    <li key={i} className="flex gap-3">
                      <span className="tabular grid h-7 w-7 shrink-0 place-items-center rounded-full bg-sand text-sm font-bold text-cocoa">
                        {i + 1}
                      </span>
                      <p className="min-w-0 flex-1 pt-0.5 text-sm leading-relaxed text-cocoa">{st}</p>
                    </li>
                  ))}
                </ol>
              </Section>
            )}

            {/* Alle Nährwerte im Detail – selten gebraucht, daher am Ende */}
            <Section title="Nährwerte">
              <NutrientList
                totals={totals}
                targets={{ protein: day.proteinTarget, carbs: day.carbsTarget, fat: day.fatTarget }}
              />
            </Section>
          </div>
        </div>

        {/* Footer */}
        <div className="shrink-0 space-y-3 border-t border-sand-dark/50 bg-bg/95 px-5 pb-[calc(1rem+env(safe-area-inset-bottom))] pt-3 backdrop-blur">
          <div className="-mx-5 flex gap-2 overflow-x-auto px-5" role="radiogroup" aria-label="Mahlzeit">
            {MEALS.map((m) => (
              <button
                key={m}
                role="radio"
                aria-checked={meal === m}
                onClick={() => setMeal(m)}
                className={`h-9 shrink-0 rounded-[10px] px-3.5 text-sm font-semibold transition-colors duration-200 ${
                  meal === m ? 'bg-cocoa text-bg' : 'bg-cream text-cocoa-light'
                }`}
              >
                {MEAL_LABEL[m]}
              </button>
            ))}
          </div>
          {planOpen && (
            <div className="anim-fade -mx-5 flex gap-2 overflow-x-auto px-5" aria-label="Tag wählen">
              {nextDays(today).map((d) => (
                <button
                  key={d.date}
                  className="h-10 shrink-0 rounded-[10px] bg-cocoa px-4 text-sm font-semibold text-bg transition active:scale-95"
                  onClick={() => planFor(d.date, d.label)}
                >
                  {d.label}
                </button>
              ))}
            </div>
          )}
          {note && !planOpen && (
            <p className="anim-fade flex items-center gap-1.5 text-sm font-medium text-cocoa">
              <CalendarCheck size={15} className="text-cocoa-light" /> {note}
            </p>
          )}
          {error && (
            <p className="text-sm text-red-500 dark:text-red-400" role="alert">
              {error}
            </p>
          )}
          <div className="flex gap-2">
            <button
              className={`grid h-12 w-12 shrink-0 place-items-center rounded-full transition active:scale-90 ${
                planOpen ? 'bg-cocoa text-bg' : 'bg-cream text-cocoa'
              }`}
              onClick={() => setPlanOpen((v) => !v)}
              aria-label="In den Wochenplan"
              aria-expanded={planOpen}
              title="Einplanen"
            >
              <CalendarPlus size={19} />
            </button>
            {footerAction}
            <button
              className="btn-primary min-w-0 flex-1 gap-2 whitespace-nowrap py-3 disabled:opacity-60"
              onClick={log}
              disabled={saving || done}
            >
              {done ? (
                <>
                  <Check size={18} strokeWidth={3} className="anim-check" />
                  Hinzugefügt
                </>
              ) : saving ? (
                <>
                  <Loader2 size={18} className="animate-spin" />
                  Speichert…
                </>
              ) : (
                <>
                  {footerAction ? 'Eintragen' : 'Zum Tagebuch hinzufügen'}
                  <span className="tabular font-normal opacity-80">· {totals.kcal} kcal</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
      {cooking && (
        <div onClick={(e) => e.stopPropagation()}>
          <CookMode
            recipe={recipe}
            defaultMeal={meal}
            onLog={onLog}
            onSaveRecipe={onSaveRecipe}
            onClose={() => setCooking(false)}
            onDone={() => {
              setCooking(false)
              setDone(true)
            }}
          />
        </div>
      )}
    </div>,
    document.body,
  )
}

function Section({
  title,
  children,
  right,
  card = false,
}: {
  title: string
  children: ReactNode
  right?: ReactNode
  /** Inhalt in einer weißen Karte (Beschriftung innen) */
  card?: boolean
}) {
  const head = (
    <div className="flex items-baseline justify-between gap-2">
      <Label>{title}</Label>
      {right}
    </div>
  )
  if (card)
    return (
      <section className="card space-y-3">
        {head}
        {children}
      </section>
    )
  return (
    <section className="space-y-2 pt-2">
      <div className="px-1">{head}</div>
      {children}
    </section>
  )
}
