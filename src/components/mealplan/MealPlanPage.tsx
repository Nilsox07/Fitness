import { useSearchParams } from 'react-router-dom'
import { useEffect, useRef, useState } from 'react'
import { CalendarDays, CircleCheck, Ellipsis, FolderOpen, ShoppingBasket, Sparkles, TriangleAlert } from 'lucide-react'
import { useAddFoodEntries, useAddFoodEntry, useNutritionSettings } from '../../hooks/useNutrition'
import {
  useAddMealPlan,
  useAddMealRoutine,
  useDeleteMealPlan,
  useDeleteMealRoutine,
  useMealPlans,
  useMealRoutines,
  useUpdateMealPlan,
} from '../../hooks/useMealPlan'
import { useAddRecipe } from '../../hooks/useRecipes'
import {
  adjustWeeklyPlan,
  estimateFoodFromText,
  generateWeeklyPlan,
  recipeFromText,
  type Recipe,
  type WeeklyPlan,
} from '../../lib/ai'
import { localDate } from '../../lib/day'
import { useActivePlan } from '../../hooks/useActivePlan'
import { planDayIndex, type ActivePlan } from '../../lib/activePlan'
import { useAiGate } from '../../hooks/usePremium'
import { fmtInt } from '../../lib/nutritionHome'
import { MEAL_LABEL, type Meal, type PlanMeal, type SavedMealPlan } from '../../types'
import { stagger } from '../nutrition-home/motion'
import { DayStrip } from './DayStrip'
import { PlanDayHero } from './PlanDayHero'
import { HeroAction, ShareTile, ShoppingHero, ShoppingTile } from './ShoppingHero'
import { useShoppingExtras } from '../../hooks/useShoppingExtras'
import { PlanHero } from './PlanHero'
import { PlanMealCard } from './PlanMealCard'
import { AdjustSheet, MealEditSheet, PlanMenuSheet, RecipeSheet, SavedPlansSheet } from './PlanSheets'
import { RoutinesCard } from './RoutinesCard'
import { ShoppingListView } from './ShoppingListView'
import { ExtraShoppingCard } from './ExtraShoppingCard'
import { DatedCard } from './DatedCard'
import {
  checkKeys,
  dayTotals,
  initialDay,
  loadChecked,
  loadTab,
  planAverages,
  saveChecked,
  saveTab,
  shoppingText,
  type PlanTab,
} from './planUtils'
import { askConfirm } from '../ui/ConfirmHost'

const HIDE_DONE_KEY = 'shopping_hide_done'

function loadHideDone(): boolean {
  try {
    return localStorage.getItem(HIDE_DONE_KEY) === '1'
  } catch {
    return false
  }
}

const errText = (e: unknown, fallback = 'KI-Fehler') => (e instanceof Error ? e.message : fallback)

/** Ernährungsplan im neuen Design: Segment „Plan | Einkaufsliste", ein Tag zur Zeit. */
export function MealPlanPage() {
  // Plan, Anpassen, Rezepte und Routinen-Schätzung laufen über die KI → Buddy Plus.
  const gate = useAiGate()
  const { data: settings } = useNutritionSettings()
  const { data: routines } = useMealRoutines()
  const { data: savedPlans } = useMealPlans()
  const addRoutine = useAddMealRoutine()
  const delRoutine = useDeleteMealRoutine()
  const addPlan = useAddMealPlan()
  const updatePlan = useUpdateMealPlan()
  const delPlan = useDeleteMealPlan()
  const addRecipe = useAddRecipe()
  const addEntry = useAddFoodEntry()
  const addEntries = useAddFoodEntries()
  const extras = useShoppingExtras()

  // Kachel „Wochenplan" / „Einkauf" auf der Ernährungsseite wählt den Reiter vor.
  const [params] = useSearchParams()
  const view = params.get('view')
  const [tab, setTabState] = useState<PlanTab>(() =>
    view === 'shopping' || view === 'plan' ? (view as PlanTab) : loadTab(),
  )
  const setTab = (t: PlanTab) => {
    setTabState(t)
    saveTab(t)
  }

  // Plan erstellen
  const [days, setDays] = useState(7)
  const [wish, setWish] = useState('')
  const [busy, setBusy] = useState(false)
  const [creating, setCreating] = useState(false)

  const [err, setErr] = useState<string | null>(null)
  const [msg, setMsg] = useState<string | null>(null)

  // aktueller Plan
  const [plan, setPlan] = useState<WeeklyPlan | null>(null)
  const [currentPlanId, setCurrentPlanId] = useState<string | null>(null)
  const [dirty, setDirty] = useState(false)
  const [selDay, setSelDay] = useState(0)

  // Abhak-Liste des angezeigten Plans
  const [planKey, setPlanKey] = useState<string | null>(null)
  const [checked, setChecked] = useState<Set<string>>(new Set())
  const [hideDone, setHideDoneState] = useState(loadHideDone)

  // Sheets
  const [menuOpen, setMenuOpen] = useState(false)
  const [savedOpen, setSavedOpen] = useState(false)
  const [adjustInit, setAdjustInit] = useState<string | null>(null)
  const [adjustBusy, setAdjustBusy] = useState(false)
  const [adjustErr, setAdjustErr] = useState<string | null>(null)
  const [editing, setEditing] = useState<{ d: number; j: number } | null>(null)

  // Rezept
  const [recipe, setRecipe] = useState<Recipe | null>(null)
  const [recipeKey, setRecipeKey] = useState<string | null>(null)
  const [recipeErr, setRecipeErr] = useState<string | null>(null)

  // Aktiver Plan: beim Öffnen wiederherstellen, Änderungen geräteübergreifend merken
  // (das Tagebuch zeigt daraus „Geplant“, Rezepte lassen sich einplanen).
  const active = useActivePlan()
  const startRef = useRef(localDate())
  const restored = useRef(false)
  useEffect(() => {
    if (restored.current || !active.ready) return
    restored.current = true
    const a = active.plan
    if (!a || plan || a.days.length === 0) return
    startRef.current = a.start
    setPlan({ note: '', days: a.days, shopping: a.shopping })
    setCurrentPlanId(a.savedId)
    showPlan(a.savedId ?? `active-${a.start}`)
    setDays(a.days.length)
    const i = planDayIndex(a, localDate())
    setSelDay(i >= 0 ? i : initialDay(a.days))
    setDirty(!a.savedId)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active.ready])
  useEffect(() => {
    if (!plan || !restored.current) return
    const t = setTimeout(() => {
      const next: ActivePlan = {
        name:
          savedPlans?.find((p) => p.id === currentPlanId)?.name ??
          `Plan ${new Date(startRef.current).toLocaleDateString('de-DE')}`,
        start: startRef.current,
        days: plan.days,
        shopping: plan.shopping,
        savedId: currentPlanId,
        // einzeln eingeplante Rezepte nicht verlieren
        dated: active.plan?.dated ?? [],
      }
      if (JSON.stringify(next) !== JSON.stringify(active.plan)) void active.setPlan(next)
    }, 700)
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [plan, currentPlanId, savedPlans])

  // heute ins Tagebuch eingetragen (nur Rückmeldung in dieser Sitzung)
  const [logged, setLogged] = useState<Set<string>>(new Set())
  const [logging, setLogging] = useState<string | null>(null)

  const targets = {
    kcal: settings?.kcal_target || 2000,
    protein: settings?.protein_target || 130,
  }

  // Erfolgsmeldungen blenden sich selbst aus
  useEffect(() => {
    if (!msg) return
    const t = setTimeout(() => setMsg(null), 3000)
    return () => clearTimeout(t)
  }, [msg])

  const flash = (m: string) => {
    setErr(null)
    setMsg(m)
  }

  // ---- Routinen ----
  async function addRoutineItem(meal: Meal, text: string) {
    if (!gate.requirePlus()) throw new Error('Nährwerte schätzen gibt es mit Buddy Plus.')
    const items = await estimateFoodFromText(text)
    const sum = items.reduce(
      (a, i) => ({
        kcal: a.kcal + i.kcal,
        protein: a.protein + i.protein,
        carbs: a.carbs + i.carbs,
        fat: a.fat + i.fat,
      }),
      { kcal: 0, protein: 0, carbs: 0, fat: 0 },
    )
    await addRoutine.mutateAsync({
      meal,
      title: text,
      kcal: Math.round(sum.kcal),
      protein: Math.round(sum.protein),
      carbs: Math.round(sum.carbs),
      fat: Math.round(sum.fat),
    })
  }

  // ---- Plan anzeigen / erzeugen ----
  /** Plan anzeigen: Abhak-Liste dieses Plans laden (neuer Plan → leer). */
  function showPlan(key: string) {
    setPlanKey(key)
    setChecked(loadChecked(key))
  }

  async function generate() {
    if (!gate.requirePlus()) return
    setBusy(true)
    setErr(null)
    setMsg(null)
    try {
      const res = await generateWeeklyPlan({
        days,
        targets,
        routines: (routines ?? []).map((r) => ({
          meal: r.meal,
          title: r.title,
          kcal: r.kcal,
          protein: r.protein,
        })),
        wish,
      })
      if (res.days.length === 0) setErr('Kein Plan erzeugt. Versuch es nochmal.')
      else {
        startRef.current = localDate()
        setPlan(res)
        setCurrentPlanId(null) // neuer, ungespeicherter Plan
        showPlan(`gen-${Date.now()}`) // neue Einkaufsliste → nichts abgehakt
        setSelDay(initialDay(res.days))
        setDirty(true)
        setCreating(false)
        setLogged(new Set())
      }
    } catch (e) {
      setErr(errText(e))
    } finally {
      setBusy(false)
    }
  }

  async function adjust(instruction: string) {
    if (!plan || !gate.requirePlus()) return
    setAdjustBusy(true)
    setAdjustErr(null)
    try {
      const res = await adjustWeeklyPlan({ current: plan, instruction, targets })
      if (res.days.length) {
        setPlan(res)
        setSelDay((s) => Math.min(s, res.days.length - 1))
        setDirty(true)
        setAdjustInit(null)
        flash('Plan angepasst')
      } else setAdjustErr('Keine Änderung erhalten. Versuch es nochmal.')
    } catch (e) {
      setAdjustErr(errText(e))
    } finally {
      setAdjustBusy(false)
    }
  }

  const saving = addPlan.isPending || updatePlan.isPending

  async function save() {
    if (!plan || saving) return
    setErr(null)
    setMsg(null)
    try {
      if (currentPlanId) {
        await updatePlan.mutateAsync({ id: currentPlanId, days, plan: plan.days, shopping: plan.shopping })
        flash('Plan aktualisiert')
      } else {
        const name = `Plan ${new Date().toLocaleDateString('de-DE')}`
        const saved = await addPlan.mutateAsync({ name, days, plan: plan.days, shopping: plan.shopping })
        setCurrentPlanId(saved.id)
        // Häkchen des gerade erzeugten Plans unter seiner neuen ID weiterführen
        setPlanKey(saved.id)
        saveChecked(saved.id, checked)
        flash('Plan & Einkaufsliste gespeichert')
      }
      setDirty(false)
      setMenuOpen(false)
    } catch (e) {
      setMenuOpen(false)
      setErr(
        errText(e, 'Speichern fehlgeschlagen') +
          ' — sind die Datenbank-Updates (Migration 0026) in Supabase ausgeführt?',
      )
    }
  }

  function loadPlan(p: SavedMealPlan) {
    startRef.current = localDate()
    setPlan({ note: '', days: p.plan, shopping: p.shopping })
    setCurrentPlanId(p.id)
    showPlan(p.id)
    setDays(p.days)
    setSelDay(initialDay(p.plan))
    setDirty(false)
    setCreating(false)
    setLogged(new Set())
    setSavedOpen(false)
    flash(`„${p.name}" geladen`)
  }

  async function deletePlan(p: SavedMealPlan) {
    if (!(await askConfirm({ title: `„${p.name}“ löschen?`, confirm: 'Löschen', danger: true }))) return
    delPlan.mutate(p.id)
    // angezeigter Plan bleibt erhalten, gilt aber wieder als ungespeichert
    if (p.id === currentPlanId) {
      setCurrentPlanId(null)
      setDirty(true)
    }
  }

  // ---- Von Hand bearbeiten ----
  function editDays(mut: (d: WeeklyPlan['days']) => WeeklyPlan['days']) {
    setPlan((p) => (p ? { ...p, days: mut(p.days) } : p))
    setDirty(true)
    setMsg(null)
  }
  function removeMeal(dayIdx: number, mealIdx: number) {
    editDays((ds) => ds.map((d, i) => (i === dayIdx ? { ...d, meals: d.meals.filter((_, j) => j !== mealIdx) } : d)))
  }
  function updateMeal(dayIdx: number, mealIdx: number, m: PlanMeal) {
    editDays((ds) =>
      ds.map((d, i) => (i === dayIdx ? { ...d, meals: d.meals.map((x, j) => (j === mealIdx ? m : x)) } : d)),
    )
  }

  function editShopping(mut: (s: WeeklyPlan['shopping']) => WeeklyPlan['shopping']) {
    setPlan((p) => (p ? { ...p, shopping: mut(p.shopping) } : p))
    setDirty(true)
    setMsg(null)
  }
  function removeItem(catIdx: number, itemIdx: number) {
    editShopping((s) =>
      s
        .map((c, i) => (i === catIdx ? { ...c, items: c.items.filter((_, j) => j !== itemIdx) } : c))
        .filter((c) => c.items.length),
    )
  }
  function addItem(catIdx: number, category: string, text: string) {
    editShopping((s) =>
      catIdx < 0
        ? [...s, { category, items: [text] }]
        : s.map((c, i) => (i === catIdx ? { ...c, items: [...c.items, text] } : c)),
    )
  }

  function toggle(key: string) {
    if (!planKey) return
    setChecked((prev) => {
      const next = new Set(prev)
      if (next.has(key)) next.delete(key)
      else next.add(key)
      saveChecked(planKey, next)
      return next
    })
  }

  function setHideDone(v: boolean) {
    setHideDoneState(v)
    try {
      localStorage.setItem(HIDE_DONE_KEY, v ? '1' : '0')
    } catch {
      /* ignore */
    }
  }

  async function share() {
    if (!plan) return
    const text = shoppingText(plan.shopping, checked)
    if (typeof navigator.share === 'function') {
      try {
        await navigator.share({ title: 'Einkaufsliste', text })
        return
      } catch (e) {
        if (e instanceof DOMException && e.name === 'AbortError') return
        // sonst: auf Kopieren zurückfallen
      }
    }
    try {
      await navigator.clipboard.writeText(text)
      flash('Einkaufsliste kopiert')
    } catch {
      setErr('Teilen nicht möglich — bitte manuell kopieren.')
    }
  }

  // ---- Rezept ----
  async function makeRecipe(m: PlanMeal, key: string) {
    if (!gate.requirePlus()) return
    setRecipeKey(key)
    setErr(null)
    try {
      setRecipeErr(null)
      setRecipe(await recipeFromText(`${m.name} — ca. ${m.kcal} kcal, ${m.protein} g Eiweiß, für 1 Portion`))
    } catch (e) {
      setErr(errText(e))
    } finally {
      setRecipeKey(null)
    }
  }

  async function saveRecipe() {
    if (!recipe || addRecipe.isPending) return
    const n = recipe.nutrition
    setRecipeErr(null)
    try {
      await addRecipe.mutateAsync({
        title: recipe.title,
        servings: recipe.servings,
        ingredients: recipe.ingredients,
        steps: recipe.steps,
        kcal: n.kcal,
        protein: n.protein,
        carbs: n.carbs,
        fat: n.fat,
        fiber: n.fiber,
        sugar: n.sugar,
        sat_fat: n.sat_fat,
        salt: n.salt,
        shared: false,
      })
      setRecipe(null)
      flash('Rezept gespeichert')
    } catch (e) {
      const detail = e instanceof Error && e.message ? ` (${e.message})` : ''
      setRecipeErr(`Speichern fehlgeschlagen${detail}. Bitte nochmal versuchen.`)
    }
  }

  // ---- Ins Tagebuch (heute) ----
  const entryOf = (m: PlanMeal) => ({
    date: localDate(),
    name: m.name,
    amount_g: null,
    kcal: Math.max(0, Math.round(m.kcal)),
    protein: Math.max(0, Math.round(m.protein)),
    carbs: Math.max(0, Math.round(m.carbs)),
    fat: Math.max(0, Math.round(m.fat)),
    fiber: 0,
    sugar: 0,
    sat_fat: 0,
    salt: 0,
    barcode: null,
    meal: m.meal,
  })
  const mealKey = (d: number, j: number) => `${planKey}:${d}:${j}`

  async function logMeal(d: number, j: number, m: PlanMeal) {
    const key = mealKey(d, j)
    setLogging(key)
    setErr(null)
    try {
      await addEntry.mutateAsync(entryOf(m))
      setLogged((s) => new Set(s).add(key))
      flash(`„${m.name}" heute eingetragen`)
    } catch (e) {
      setErr(errText(e, 'Eintragen fehlgeschlagen'))
    } finally {
      setLogging(null)
    }
  }

  async function logDay(d: number) {
    const day = plan?.days[d]
    if (!day || day.meals.length === 0 || addEntries.isPending) return
    setErr(null)
    try {
      await addEntries.mutateAsync(day.meals.map(entryOf))
      setLogged((s) => {
        const next = new Set(s)
        day.meals.forEach((_, j) => next.add(mealKey(d, j)))
        return next
      })
      flash(`${day.meals.length} Mahlzeiten heute eingetragen`)
    } catch (e) {
      setErr(errText(e, 'Eintragen fehlgeschlagen'))
    }
  }

  // ---- Ableitungen ----
  const avg = plan ? planAverages(plan.days) : null
  const planKeys = plan ? plan.shopping.flatMap(checkKeys) : []
  const openItems = planKeys.filter((k) => !checked.has(k)).length
  // Hauptkarte der Einkaufsliste: Plan-Artikel + „Fehlt mir“
  const buyOpen = openItems + extras.filter((x) => !x.done).length
  const buyTotal = planKeys.length + extras.length
  // Welcher Plan-Tag ist heute? (nur wenn der angezeigte Plan der aktive ist)
  const todayIdx = plan
    ? planDayIndex(
        { name: '', start: startRef.current, days: plan.days, shopping: [], savedId: null, dated: [] },
        localDate(),
      )
    : -1
  const day = plan?.days[selDay]
  const savedCount = savedPlans?.length ?? 0
  const showCreate = !plan || creating
  const edit = editing && plan ? plan.days[editing.d]?.meals[editing.j] : undefined

  const segBase =
    'relative flex h-10 flex-1 items-center justify-center gap-1.5 rounded-[12px] text-[15px] font-semibold transition-colors duration-300'
  const segOn = 'text-bg'

  return (
    <div className="space-y-4">
      <header className="flex items-start justify-between gap-3" style={stagger(0)}>
        <div className="min-w-0">
          <h1 className="text-[34px] font-bold leading-[1.1] tracking-[-0.035em]">Ernährungsplan</h1>
          <p className="tabular mt-0.5 truncate text-sm text-cocoa-light">
            {plan && avg
              ? `${plan.days.length} ${plan.days.length === 1 ? 'Tag' : 'Tage'} · Ø ${fmtInt(avg.kcal)} kcal · ${fmtInt(avg.protein)} g E`
              : 'Planen, kochen, einkaufen'}
          </p>
        </div>
        {plan ? (
          <button
            className="grid h-11 w-11 shrink-0 place-items-center rounded-[14px] bg-cream text-cocoa transition active:scale-90"
            onClick={() => setMenuOpen(true)}
            aria-label="Plan-Menü"
          >
            <Ellipsis size={20} />
          </button>
        ) : (
          savedCount > 0 && (
            <button
              className="grid h-11 w-11 shrink-0 place-items-center rounded-[14px] bg-cream text-cocoa transition active:scale-90"
              onClick={() => setSavedOpen(true)}
              aria-label="Gespeicherte Pläne"
            >
              <FolderOpen size={19} />
            </button>
          )
        )}
      </header>

      <div className="relative flex rounded-[14px] bg-cream p-1" role="tablist" style={stagger(1)}>
        <span
          aria-hidden
          className="absolute inset-y-1 left-1 w-[calc(50%-4px)] rounded-[12px] bg-cocoa transition-transform duration-[400ms] ease-[cubic-bezier(0.3,1.2,0.4,1)]"
          style={{ transform: tab === 'shopping' ? 'translateX(100%)' : undefined }}
        />
        <button
          role="tab"
          aria-selected={tab === 'plan'}
          className={`${segBase} ${tab === 'plan' ? segOn : 'text-cocoa-light'}`}
          onClick={() => setTab('plan')}
        >
          <CalendarDays size={16} />
          Plan
        </button>
        <button
          role="tab"
          aria-selected={tab === 'shopping'}
          className={`${segBase} ${tab === 'shopping' ? segOn : 'text-cocoa-light'}`}
          onClick={() => setTab('shopping')}
        >
          <ShoppingBasket size={16} />
          Einkaufsliste
          {openItems > 0 && (
            <span className="tabular rounded-[10px] bg-brand px-1.5 text-[10px] font-bold leading-4 text-on-brand">
              {openItems}
            </span>
          )}
        </button>
      </div>

      {plan && dirty && !showCreate && (
        <div className="anim-fade flex items-center justify-between gap-2 rounded-[8px] bg-cream py-1 pl-4 pr-1.5 text-xs text-cocoa-light">
          <span className="truncate">
            {currentPlanId ? 'Ungespeicherte Änderungen' : 'Plan noch nicht gespeichert'}
          </span>
          <button
            className="h-9 shrink-0 rounded-[10px] bg-cocoa px-3.5 font-semibold text-bg disabled:opacity-50"
            onClick={save}
            disabled={saving}
          >
            {saving ? 'Speichert…' : 'Speichern'}
          </button>
        </div>
      )}

      {err && (
        <p className="anim-fade flex items-start gap-1.5 text-sm text-red-500 dark:text-red-400">
          <TriangleAlert size={16} className="mt-0.5 shrink-0" /> {err}
        </p>
      )}
      {msg && (
        <p className="anim-fade flex items-center gap-1.5 text-sm text-success">
          <CircleCheck size={16} className="shrink-0" /> {msg}
        </p>
      )}

      {tab === 'plan' ? (
        showCreate ? (
          <div key="create" className="space-y-3">
            <PlanHero
              days={days}
              onDays={setDays}
              wish={wish}
              onWish={setWish}
              targets={targets}
              routineCount={routines?.length ?? 0}
              busy={busy}
              hasPlan={!!plan}
              onGenerate={generate}
              locked={gate.locked}
              onCancel={plan ? () => setCreating(false) : undefined}
              style={stagger(2)}
            />
            <RoutinesCard
              routines={routines ?? []}
              onAdd={addRoutineItem}
              onDelete={(id) => delRoutine.mutate(id)}
              style={stagger(3)}
            />
            <DatedCard />
            {!plan && savedCount > 0 && (
              <button
                className="btn w-full gap-2 bg-cream text-sm text-cocoa"
                onClick={() => setSavedOpen(true)}
                style={stagger(4)}
              >
                <FolderOpen size={16} />
                Gespeicherten Plan laden
                <span className="tabular text-cocoa-muted">({savedCount})</span>
              </button>
            )}
          </div>
        ) : (
          <div key="plan" className="space-y-3">
            {/* Nur bei mehreren Tagen gibt es etwas zu wählen (sonst stünde ein schwarzer Balken über der Hauptkarte) */}
            {plan.days.length > 1 && (
              <DayStrip
                days={plan.days}
                selected={selDay}
                onSelect={setSelDay}
                kcalTarget={targets.kcal}
                style={stagger(2)}
              />
            )}

            {day && (
              <div key={selDay} className="space-y-3">
                <PlanDayHero
                  label={day.label}
                  overline={[selDay === todayIdx ? 'Heute' : null, `Tag ${selDay + 1} von ${plan.days.length}`]
                    .filter(Boolean)
                    .join(' · ')}
                  totals={dayTotals(day)}
                  kcalTarget={targets.kcal}
                  canLog={day.meals.length > 0}
                  logging={addEntries.isPending}
                  onLogDay={() => logDay(selDay)}
                  style={stagger(3)}
                />

                {day.meals.length === 0 && (
                  <p className="card text-center text-sm text-cocoa-light">Keine Mahlzeiten an diesem Tag.</p>
                )}

                {day.meals.map((m, j) => {
                  const key = mealKey(selDay, j)
                  return (
                    <PlanMealCard
                      key={`${key}:${m.name}`}
                      meal={m}
                      logged={logged.has(key)}
                      logging={logging === key}
                      recipeLoading={recipeKey === key}
                      recipeDisabled={recipeKey !== null}
                      onLog={() => logMeal(selDay, j, m)}
                      onRecipe={() => makeRecipe(m, key)}
                      onEdit={() => setEditing({ d: selDay, j })}
                      onAdjust={() => {
                        if (!gate.requirePlus()) return
                        setAdjustErr(null)
                        setAdjustInit(`${day.label}, ${MEAL_LABEL[m.meal]} („${m.name}"): `)
                      }}
                      style={stagger(j + 4, 50)}
                    />
                  )
                })}
              </div>
            )}

            {/* Details und Selteneres unter den Mahlzeiten */}
            <DatedCard />
            {plan.note && (
              <p className="card flex gap-2 px-4 py-3 text-sm text-cocoa-light">
                <Sparkles size={15} className="mt-0.5 shrink-0 text-cocoa-muted" />
                <span>{plan.note}</span>
              </p>
            )}
            {planKeys.length > 0 && (
              <ShoppingTile
                open={openItems}
                total={planKeys.length}
                onClick={() => {
                  setTab('shopping')
                  document.querySelector('main')?.scrollTo({ top: 0 })
                }}
              />
            )}
          </div>
        )
      ) : plan ? (
        <div key="shopping" className="space-y-3">
          <ShoppingHero
            open={buyOpen}
            total={buyTotal}
            hideDone={hideDone}
            onHideDone={setHideDone}
            style={stagger(1)}
          />
          <ExtraShoppingCard style={stagger(2)} />
          <ShoppingListView
            shopping={plan.shopping}
            checked={checked}
            hideDone={hideDone}
            onToggle={toggle}
            onRemove={removeItem}
            onAdd={addItem}
          />
          <ShareTile disabled={planKeys.length === 0} onShare={share} />
        </div>
      ) : (
        <div key="shopping-empty" className="space-y-3">
          <ShoppingHero
            open={buyOpen}
            total={buyTotal}
            action={
              <div className="flex gap-2">
                <HeroAction primary onClick={() => setTab('plan')}>
                  <Sparkles size={16} />
                  Plan erstellen
                </HeroAction>
                {savedCount > 0 && (
                  <HeroAction onClick={() => setSavedOpen(true)}>
                    <FolderOpen size={16} />
                    Plan laden
                  </HeroAction>
                )}
              </div>
            }
            style={stagger(1)}
          />
          <ExtraShoppingCard style={stagger(2)} />
        </div>
      )}

      {/* ---- Sheets ---- */}
      {menuOpen && plan && (
        <PlanMenuSheet
          saved={!!currentPlanId && !dirty}
          saving={saving}
          savedCount={savedCount}
          onSave={save}
          onLoad={() => {
            setMenuOpen(false)
            setSavedOpen(true)
          }}
          onAdjust={() => {
            setMenuOpen(false)
            if (!gate.requirePlus()) return
            setAdjustErr(null)
            setAdjustInit('')
          }}
          onNew={() => {
            setMenuOpen(false)
            setTab('plan')
            setCreating(true)
          }}
          onClose={() => setMenuOpen(false)}
        />
      )}

      {savedOpen && (
        <SavedPlansSheet
          plans={savedPlans ?? []}
          currentId={currentPlanId}
          onLoad={loadPlan}
          onDelete={deletePlan}
          onClose={() => setSavedOpen(false)}
        />
      )}

      {adjustInit !== null && (
        <AdjustSheet
          initial={adjustInit}
          busy={adjustBusy}
          error={adjustErr}
          onSubmit={adjust}
          onClose={() => !adjustBusy && setAdjustInit(null)}
        />
      )}

      {editing && edit && plan && (
        <MealEditSheet
          meal={edit}
          dayLabel={plan.days[editing.d].label}
          onSave={(m) => {
            updateMeal(editing.d, editing.j, m)
            setEditing(null)
          }}
          onRemove={() => {
            removeMeal(editing.d, editing.j)
            setEditing(null)
          }}
          onClose={() => setEditing(null)}
        />
      )}

      {recipe && (
        <RecipeSheet
          recipe={recipe}
          saving={addRecipe.isPending}
          error={recipeErr}
          onSave={saveRecipe}
          onClose={() => {
            setRecipeErr(null)
            setRecipe(null)
          }}
        />
      )}
    </div>
  )
}
