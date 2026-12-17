import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { useSearchParams } from 'react-router-dom'
import {
  Bookmark,
  Check,
  Camera,
  ChefHat,
  ClipboardList,
  ChevronRight,
  Loader2,
  MessageSquare,
  Mic,
  PenLine,
  Plus,
  Refrigerator,
  Save,
  ScanBarcode,
  Search,
  Share2,
  Sparkles,
  Store,
  Target,
  Trash2,
  X,
  Minus,
  RotateCcw,
  type LucideIcon,
  ChevronDown,
} from 'lucide-react'
import { InfoTip } from '../components/ui/InfoTip'
import { PremiumSheet, SheetSection } from '../components/ui/PremiumSheet'
import { BIG_INPUT, ErrorNote, GroupLabel, GroupList, GroupRow } from '../components/ui/GroupList'
import { useAuth } from '../lib/auth'
import { useAddRecipe } from '../hooks/useRecipes'
import { BarcodeScanner } from '../components/BarcodeScanner'
import { FoodCamera } from '../components/camera/FoodCamera'
import { BodyWeightCard } from '../components/BodyWeightCard'
import { MicButton, speechSupported } from '../components/MicButton'
import { VoiceSheet } from '../components/VoiceSheet'
import {
  AddTile,
  AmountPicker,
  FoodSearchField,
  MealSwitch,
  MoreTile,
  NutritionPreview,
} from '../components/food/AddFlow'
import { useAllSets } from '../hooks/useWorkouts'
import { MealAnalysisSheet, type AnalysisStatus } from '../components/food/MealAnalysisSheet'
import { Label } from '../components/ui/f2'
import { defaultPortion, lastAmount, portionPresets, stepAmount } from '../components/food/portion'
import { haptic } from '../lib/native'
import { MEALS, MEAL_LABEL, type Meal, type PlanMeal } from '../types'

/** Standard-Mahlzeit nach Uhrzeit. */
function currentMeal(): Meal {
  const h = new Date().getHours()
  if (h < 11) return 'breakfast'
  if (h < 15) return 'lunch'
  if (h < 21) return 'dinner'
  return 'snack'
}

/** Mikronährwerte (Ballaststoffe/Zucker/gesätt. Fett/Salz) mit Fallback 0. */
const micro = (x: { fiber?: number; sugar?: number; sat_fat?: number; salt?: number }) => ({
  fiber: x.fiber ?? 0,
  sugar: x.sugar ?? 0,
  sat_fat: x.sat_fat ?? 0,
  salt: x.salt ?? 0,
})
import {
  useAddFoodEntries,
  useAddFoodEntry,
  useAllFoodEntries,
  useDeleteFoodEntry,
  useUpdateFoodEntry,
  useFoodEntries,
  useNutritionSettings,
  useDietStyle,
} from '../hooks/useNutrition'
import { useKcalTarget } from '../hooks/useKcalTarget'
import { GOAL_LABEL, fiberTarget, scalePer100, sumEntries } from '../lib/nutrition'
import { trainedOn } from '../lib/dayTarget'
import { fetchProductByBarcode, searchProducts, type FoodProduct } from '../lib/openfoodfacts'
import {
  analyzeMeal,
  estimateFoodFromText,
  mealPlanForDay,
  recipeFromFridge,
  recipeFromText,
  suggestOrder,
  menuFromPhoto,
  type MenuPick,
  type FoodEstimate,
  type MealAnalysis,
  type MealPlanItem,
  type Recipe,
} from '../lib/ai'
import { useAiGate } from '../hooks/usePremium'
import { PlusBadge } from '../components/premium/PlusBadge'
import { mealVerdictText } from '../lib/freeTexts'
import { GoalEditor } from '../components/GoalEditor'
import { WeekStrip } from '../components/nutrition-home/WeekStrip'
import { HeroCard } from '../components/nutrition-home/HeroCard'
import { QuickAddBar } from '../components/nutrition-home/QuickAddBar'
import { RecentFoods } from '../components/nutrition-home/RecentFoods'
import { lastMealCopy, quickPicks, repeatEntry, searchHistory } from '../lib/recentFoods'
import { microDay, scaleMicros } from '../lib/micros'
import { MealCard } from '../components/nutrition-home/MealCard'
import { FavoritesHint, FavoritesStrip } from '../components/nutrition-home/FavoritesStrip'
import { recipeLogEntry } from '../components/recipes/recipeUtils'
import { SaveMealSheet, SavedMealChips } from '../components/nutrition-home/SavedMeals'
import { type SavedMeal } from '../lib/savedMeals'
import { useActivePlan } from '../hooks/useActivePlan'
import { plannedOpen } from '../lib/activePlan'
import {
  combineParts,
  editParts,
  entriesFromSavedMeal,
  partAmounts,
  partsOf,
  scaleParts,
  toPart,
  type FoodPart,
} from '../lib/foodParts'
import { WaterRow } from '../components/nutrition-home/WaterRow'
import { SupplementCard } from '../components/nutrition-home/SupplementCard'
import { useSupplements, useToggleDose } from '../hooks/useSupplements'
import { useSetWater, useWater } from '../hooks/useWater'
import { FastingCard } from '../components/nutrition-home/FastingCard'
import { dietShortLabel } from '../lib/dietStyle'
import { stagger } from '../components/nutrition-home/motion'
import { kcalByDate, mealRecommendation } from '../lib/nutritionHome'
import { dayLabel, shiftDate } from '../lib/day'
import type { FoodEntry, SavedRecipe } from '../types'
import { useNutrientPins, useNutritionPrefs } from '../hooks/usePrefsSync'
import { TabHeader } from '../components/ui/TabHeader'
import { ViewSwitch } from '../components/ui/ViewSwitch'
import { FoodStats } from '../components/stats/FoodStats'
import { useProgressPeriod } from '../lib/progressPeriod'

/** Ernährungs-Tab: Tag (Tagebuch), Woche (Auswertung) und Planen (Wochenplan, Einkauf, Rezepte). */
const NUTRITION_VIEWS = [
  { id: 'tag', label: 'Tagebuch' },
  { id: 'woche', label: 'Auswertung' },
  { id: 'planen', label: 'Planen' },
]
import { CustomizeHome } from '../components/home/CustomizeHome'
import { useHomeCards } from '../lib/homeCards'
import { fluidOf, rememberFluid } from '../lib/fluid'
import { ChainMenu } from '../components/food/ChainMenu'
import {
  CHAIN_BADGE,
  findChain,
  loadChains,
  matchChains,
  menuItemToEstimate,
  suggestCombo,
  suggestCombos,
  type Chain,
  type Combo,
} from '../lib/fastfood'
import { PREP_DAYS, PrepSheet } from '../components/nutrition-home/PrepSheet'
import { errText } from '../lib/errorText'
import { PlanHub } from '../components/nutrition-home/PlanHub'

/** Überzeile der Auswertung passend zum gewählten Zeitraum (Woche/Monat/Jahr). */
function PeriodOverline() {
  const [period] = useProgressPeriod()
  return <>{period === 'week' ? 'Diese Woche' : period === 'year' ? 'Dieses Jahr' : 'Dieser Monat'}</>
}

/** Datei zu (verkleinerter) Data-URL — spart Tokens/Upload. */
function fileToDataUrl(file: File, maxDim = 1024): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onerror = () => reject(new Error('Bild konnte nicht gelesen werden'))
    reader.onload = () => {
      const img = new Image()
      img.onload = () => {
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height))
        const canvas = document.createElement('canvas')
        canvas.width = Math.round(img.width * scale)
        canvas.height = Math.round(img.height * scale)
        const ctx = canvas.getContext('2d')
        if (!ctx) return resolve(reader.result as string)
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
        resolve(canvas.toDataURL('image/jpeg', 0.8))
      }
      img.onerror = () => resolve(reader.result as string)
      img.src = reader.result as string
    }
    reader.readAsDataURL(file)
  })
}

function todayLocal(): string {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

/** Fehlermeldung — wird im jeweils offenen Sheet gezeigt, damit sie nicht hinter dem Overlay verschwindet. */
function ErrorLine({ error }: { error: string | null }) {
  if (!error) return null
  return <p className="text-sm text-gold">{error}</p>
}

/** Fehlertext für fehlgeschlagene Speichervorgänge. */
function saveError(e: unknown, what = 'Speichern'): string {
  const t = errText(e, '')
  return t.startsWith('Keine Verbindung')
    ? `${what}: ${t}`
    : `${what} fehlgeschlagen${t ? ` (${t})` : ''}. Bitte nochmal versuchen.`
}

/** „Anderes Restaurant“ (ohne Kette): Speisekarte fotografieren oder beschreiben. */
const OTHER_PLACE = 'Restaurant'
/** Hinzufügen-Modi, die nur mit KI (Buddy Plus) gehen. Restaurant bleibt offen (Ketten-Karten ohne KI). */
const AI_MODES = ['photo', 'aitext', 'recipe', 'plan'] as const
const RECENT_PLACES_KEY = 'recent_places'

/** Zuletzt genutzte Ketten zuerst (schneller unterwegs). */
function recentFirst(ids: string[]): string[] {
  let recent: string[] = []
  try {
    recent = JSON.parse(localStorage.getItem(RECENT_PLACES_KEY) || '[]')
  } catch {
    recent = []
  }
  return [...ids].sort((a, b) => {
    const ia = recent.indexOf(a)
    const ib = recent.indexOf(b)
    return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib)
  })
}

/** Felder der manuellen Eingabe (die ersten sechs sind die Hauptwerte, inkl. Ballaststoffe). */
const MANUAL_FIELDS = [
  ['kcal', 'kcal'],
  ['amount_g', 'Menge (g)'],
  ['protein', 'Eiweiß (g)'],
  ['carbs', 'Kohlenhydrate (g)'],
  ['fat', 'Fett (g)'],
  ['fiber', 'Ballaststoffe (g)'],
  ['sugar', 'Zucker (g)'],
  ['sat_fat', 'ges. Fett (g)'],
  ['salt', 'Salz (g)'],
] as const
const MANUAL_MAIN = 6
/** Kurze Beschriftung und Einheit je Feld im Formular. */
const MANUAL_UI: Record<(typeof MANUAL_FIELDS)[number][0], [string, string]> = {
  kcal: ['Kalorien', 'kcal'],
  amount_g: ['Menge', 'g'],
  protein: ['Eiweiß', 'g'],
  carbs: ['Kohlenhydrate', 'g'],
  fat: ['Fett', 'g'],
  fiber: ['Ballaststoffe', 'g'],
  sugar: ['Zucker', 'g'],
  sat_fat: ['ges. Fett', 'g'],
  salt: ['Salz', 'g'],
}

const fmtNum = (n: number) => n.toLocaleString('de-DE', { maximumFractionDigits: 1 })

/** Sheet der Hinzufügen-Abläufe (Griff, Titel, runder Schließen-Knopf, feste Primäraktion unten). */
function FlowSheet({
  title,
  subtitle,
  icon: Icon,
  onClose,
  onBack,
  busy = false,
  full = false,
  footer,
  children,
}: {
  title: string
  subtitle?: ReactNode
  icon?: LucideIcon
  onClose: () => void
  onBack?: () => void
  busy?: boolean
  /** Feste Höhe (springt beim Tippen/Suchen nicht) */
  full?: boolean
  footer?: ReactNode
  children: ReactNode
}) {
  return (
    <PremiumSheet
      title={title}
      subtitle={subtitle}
      // Mit Zurück-Pfeil kein Symbol – so bleibt Platz für Titel und Unterzeile
      leading={Icon && !onBack ? <IconTile icon={Icon} /> : undefined}
      onClose={onClose}
      onBack={onBack}
      busy={busy}
      full={full}
      footer={footer}
    >
      {children}
    </PremiumSheet>
  )
}

/** Symbol neben dem Sheet-Titel: weiße Kachel auf grauem Grund. */
function IconTile({ icon: Icon }: { icon: LucideIcon }) {
  return (
    <span className="grid h-11 w-11 place-items-center rounded-[14px] bg-cream text-cocoa">
      <Icon size={19} />
    </span>
  )
}

/** Große Primäraktion für die feste Fußzeile. */
function PrimaryButton({
  onClick,
  disabled,
  busy,
  children,
}: {
  onClick: () => void
  disabled?: boolean
  busy?: boolean
  children: ReactNode
}) {
  return (
    <button
      className="btn-primary w-full gap-2 py-3.5 text-base disabled:shadow-none"
      onClick={onClick}
      disabled={disabled}
    >
      {busy && <Loader2 size={18} className="animate-spin" />}
      {children}
    </button>
  )
}

function KcalBadge({ kcal }: { kcal: number }) {
  return (
    <span className="tabular shrink-0 text-right text-sm font-semibold text-cocoa">
      {Math.round(kcal)}
      <span className="ml-0.5 text-xs font-normal text-cocoa-light">kcal</span>
    </span>
  )
}

function ManualField({
  label,
  unit,
  value,
  onChange,
  big = false,
}: {
  label: string
  unit: string
  value: number
  onChange: (v: number) => void
  big?: boolean
}) {
  return (
    <label className="block min-w-0">
      <span className="mb-1 block px-1 text-xs font-medium text-cocoa-light">{label}</span>
      <span className="relative block">
        <input
          type="number"
          inputMode="decimal"
          className={`input tabular rounded-[16px] py-3 pr-12 ${big ? 'text-[20px] font-bold' : 'text-base'}`}
          placeholder="0"
          value={value || ''}
          onFocus={(e) => e.currentTarget.select()}
          onChange={(e) => onChange(Number(e.target.value))}
        />
        <span className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-xs font-semibold text-cocoa-muted">
          {unit}
        </span>
      </span>
    </label>
  )
}

export default function Nutrition() {
  const { mealSplit } = useNutritionPrefs()
  const { targetOn, bonusOn, mode: targetMode } = useKcalTarget()
  const nutrientPins = useNutrientPins()
  const { user } = useAuth()
  const addRecipe = useAddRecipe()
  // Ausgewählter Tag (?date=YYYY-MM-DD) — so lassen sich vergangene Tage nachtragen/korrigieren.
  const [params, setParams] = useSearchParams()
  const realToday = todayLocal()
  const paramDate = params.get('date')

  // Schnell-Aktion aus der Trink-Erinnerung (?addwater=250): einmal eintragen, dann Parameter entfernen
  const { data: waterToday, isFetched: waterLoaded } = useWater(realToday)
  const setWater = useSetWater()
  const [waterNote, setWaterNote] = useState<string | null>(null)
  const addWaterParam = params.get('addwater')
  useEffect(() => {
    if (!addWaterParam || !waterLoaded) return
    const ml = Math.min(2000, Math.max(0, Number(addWaterParam) || 0))
    const next = new URLSearchParams(params)
    next.delete('addwater')
    setParams(next, { replace: true })
    if (!ml) return
    setWater.mutate({ date: realToday, ml: (waterToday?.ml ?? 0) + ml })
    setWaterNote(`+${ml} ml eingetragen`)
    const t = setTimeout(() => setWaterNote(null), 3500)
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [addWaterParam, waterLoaded])

  // KI-Funktionen: sichtbar, sobald der Server KI hat; nutzbar nur mit Buddy Plus (sonst Plus-Sheet).
  const gate = useAiGate()

  // Direkteinstieg aus Suche/Widgets: ?add=photo|search|restaurant|aitext|recipe|plan|manual|menu|scan|voice
  const addParam = params.get('add')
  useEffect(() => {
    if (!addParam) return
    // KI-Modi erst nach dem KI-Status prüfen (Plus-Sperre)
    const aiMode = (AI_MODES as readonly string[]).includes(addParam) || addParam === 'voice'
    if (aiMode && !gate.ready) return
    const next = new URLSearchParams(params)
    next.delete('add')
    setParams(next, { replace: true })
    const modes = ['photo', 'search', 'restaurant', 'aitext', 'recipe', 'plan', 'manual', 'menu'] as const
    if (aiMode && !gate.requirePlus()) return
    if (addParam === 'scan') {
      setScanning(true)
      return
    }
    // Sprechen: Hinzufügen-Sheet mit offenem Sprach-Fenster (ohne Spracherkennung: „Beschreiben“)
    if (addParam === 'voice') {
      if (speechSupported) {
        setAddMode('menu')
        setVoiceOpen(true)
      } else setAddMode('aitext')
      return
    }
    if ((modes as readonly string[]).includes(addParam)) setAddMode(addParam as (typeof modes)[number])
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [addParam, gate.ready])

  // „Genommen“ aus der Supplement-Erinnerung (?supp=<id>&slot=HH:MM)
  const toggleDose = useToggleDose()
  const suppParam = params.get('supp')
  // Aus der Suche (?supps=1): Supplement-Karte zeigen (auch wenn ausgeblendet) und hinscrollen
  const suppRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!params.has('supps')) return
    const t = setTimeout(() => suppRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 400)
    return () => clearTimeout(t)
  }, [params])
  const slotParam = params.get('slot')
  useEffect(() => {
    if (!suppParam || !slotParam) return
    const next = new URLSearchParams(params)
    next.delete('supp')
    next.delete('slot')
    setParams(next, { replace: true })
    if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(slotParam)) return
    toggleDose.mutate({ supplementId: suppParam, date: realToday, slot: slotParam, taken: true })
    setWaterNote('Als genommen abgehakt')
    const t = setTimeout(() => setWaterNote(null), 3500)
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [suppParam, slotParam])
  // Vergangene Tage per ?date=… (Tagesnavigation)
  // Vergangene Tage nachtragen, kommende Tage vorab (Meal Prep, bis 13 Tage voraus)
  const maxDay = shiftDate(realToday, PREP_DAYS - 1)
  const today =
    paramDate && /^\d{4}-\d{2}-\d{2}$/.test(paramDate) && paramDate !== realToday && paramDate <= maxDay
      ? paramDate
      : realToday
  const isToday = today === realToday
  const isFuture = today > realToday
  const setDay = (d: string) => setParams(d === realToday ? {} : { date: d }, { replace: true })
  const [prepFor, setPrepFor] = useState<Meal | null>(null)
  const [prepNote, setPrepNote] = useState<string | null>(null)
  const [editEntry, setEditEntry] = useState<FoodEntry | null>(null)
  const { data: settings } = useNutritionSettings()
  const diet = useDietStyle()
  const [homeCards] = useHomeCards()
  // Buddy auf der großen Karte, Seiten-Tipp in seiner Sprechblase (wie im Training)
  const { data: supplements } = useSupplements()
  const dietLabel = dietShortLabel(diet)
  const { data: entries } = useFoodEntries(today)
  const { data: allEntries } = useAllFoodEntries({ includePlanned: true })
  const { data: allSets } = useAllSets()
  const trainedToday = trainedOn(today, allSets)

  // Schnellauswahl: Mischung aus zuletzt zu dieser Mahlzeit, oft gegessen und zuletzt überhaupt
  const recentFor = (meal: Meal) => quickPicks(allEntries ?? [], meal, today)

  /** Ein Lebensmittel mit derselben Menge nochmal eintragen (Menü bleibt offen). */
  function quickRepeat(e: FoodEntry, meal: Meal) {
    setError(null)
    addEntry.mutate(repeatEntry(e, today, meal), {
      onError: (err) => setError(saveError(err)),
      // Ein Tipp trägt sofort ein → kurz „Rückgängig“ anbieten (mit Mahlzeit, damit klar ist, wohin)
      onSuccess: (row) => {
        if (!row) return
        showUndo(`${e.name} · ${MEAL_LABEL[meal]}`, () => deleteEntry.mutate(row))
      },
    })
  }
  /** Geplantes Gericht aus dem aktiven Wochenplan mit einem Tipp eintragen. */
  function logPlanned(m: PlanMeal) {
    setError(null)
    addEntry.mutate(
      {
        date: today,
        meal: m.meal,
        name: m.name,
        amount_g: null,
        kcal: Math.round(m.kcal),
        protein: m.protein,
        carbs: m.carbs,
        fat: m.fat,
        fiber: 0,
        sugar: 0,
        sat_fat: 0,
        salt: 0,
        barcode: null,
      },
      {
        onError: (err) => setError(saveError(err)),
        onSuccess: (row) => {
          if (!row) return
          showUndo(`${m.name} · ${MEAL_LABEL[m.meal]}`, () => deleteEntry.mutate(row))
        },
      },
    )
  }
  const activePlan = useActivePlan().plan
  // Hinweis unten mit „Rückgängig“ (nach Eintragen mit einem Tipp oder nach dem Löschen)
  const [undo, setUndo] = useState<{ text: string; run: () => void; deleted?: boolean } | null>(null)
  const undoTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  function showUndo(text: string, run: () => void, deleted = false) {
    setUndo({ text, run, deleted })
    clearTimeout(undoTimer.current)
    undoTimer.current = setTimeout(() => setUndo(null), 5000)
  }

  /** „Wie gestern“: ganze Mahlzeit vom letzten Mal übernehmen. */
  function copyMeal(meal: Meal) {
    const copy = lastMealCopy(allEntries ?? [], meal, today)
    if (!copy || addEntries.isPending) return
    setError(null)
    addEntries.mutate(
      copy.items.map((e) => repeatEntry(e, today, meal)),
      {
        onSuccess: () => flashNote(`${MEAL_LABEL[meal]} wie ${copy.label} eingetragen`),
        onError: (err) => setError(saveError(err)),
      },
    )
  }
  /** Suche (neu): „Zuletzt gegessen" antippen → mit Gramm zur Mengen-Bestätigung, sonst direkt loggen. */
  function pickRecent(e: FoodEntry) {
    const g = e.amount_g ?? 0
    if (g > 0) {
      const k = 100 / g
      const r1 = (v: number | null | undefined) => Math.round((v ?? 0) * k * 10) / 10
      setPending({
        barcode: e.barcode,
        name: e.name,
        brand: null,
        isDrink: fluidOf(e) > 0,
        per100: {
          kcal: Math.round(e.kcal * k),
          protein: r1(e.protein),
          carbs: r1(e.carbs),
          fat: r1(e.fat),
          fiber: r1(e.fiber),
          sugar: r1(e.sugar),
          sat_fat: r1(e.sat_fat),
          salt: Math.round((e.salt ?? 0) * k * 100) / 100,
          ...(e.micros ? { micros: scaleMicros(e.micros, k) ?? undefined } : {}),
        },
      })
      setAmount(Math.round(g))
      return
    }
    setError(null)
    addEntry.mutate(
      {
        date: today,
        name: e.name,
        amount_g: e.amount_g,
        kcal: e.kcal,
        protein: e.protein,
        carbs: e.carbs,
        fat: e.fat,
        ...micro(e),
        barcode: e.barcode,
        meal: addMeal(),
        ...(fluidOf(e) > 0 ? { fluid_ml: fluidOf(e) } : {}),
      },
      { onSuccess: () => go(null), onError: (err) => setError(saveError(err)) },
    )
  }
  const addEntry = useAddFoodEntry()
  const addEntries = useAddFoodEntries()
  const saving = addEntry.isPending || addEntries.isPending
  const deleteEntry = useDeleteFoodEntry()
  const updateEntry = useUpdateFoodEntry()

  // Gespeicherte Mahlzeiten: speichern (Karte) und mit einem Tipp eintragen (Hinzufügen-Menü)
  const [saveMealFor, setSaveMealFor] = useState<Meal | null>(null)
  const [saveEntryAsMeal, setSaveEntryAsMeal] = useState<FoodEntry | null>(null)
  const flashNote = (m: string) => {
    setWaterNote(m)
    setTimeout(() => setWaterNote(null), 3000)
  }
  function logSavedMeal(m: SavedMeal, forMeal?: Meal) {
    if (addEntries.isPending || m.items.length === 0) return
    const meal = forMeal ?? addMeal()
    setError(null)
    addEntries.mutate(entriesFromSavedMeal(m.name, m.items, today, meal), {
      onSuccess: () => {
        go(null)
        flashNote(`„${m.name}“ zu ${MEAL_LABEL[meal]} eingetragen`)
      },
      onError: (err) => setError(saveError(err)),
    })
  }

  /** Lieblingsrezept mit einem Tipp: 1 Portion zur aktuellen (bzw. gewählten) Mahlzeit */
  function logFavRecipe(r: SavedRecipe, forMeal?: Meal) {
    if (addEntries.isPending) return
    const meal = forMeal ?? currentMeal()
    setError(null)
    addEntries.mutate([recipeLogEntry(r, 1, meal, today)], {
      onSuccess: () => {
        go(null)
        flashNote(`„${r.title}“ zu ${MEAL_LABEL[meal]} eingetragen`)
      },
      onError: (err) => setError(saveError(err)),
    })
  }

  const totals = sumEntries(entries ?? [])

  // Modal-Status
  const [setupOpen, setSetupOpen] = useState(false)
  const [addMode, setAddMode] = useState<
    null | 'menu' | 'manual' | 'search' | 'aitext' | 'recipe' | 'plan' | 'photo' | 'restaurant'
  >(null)
  const [place, setPlace] = useState('')
  const [restItem, setRestItem] = useState('')
  const [menuPicks, setMenuPicks] = useState<{ note: string; picks: MenuPick[] } | null>(null)
  const [menuPhotos, setMenuPhotos] = useState<string[]>([])
  const [chains, setChains] = useState<Chain[] | null>(null)
  const [orderQty, setOrderQty] = useState<Record<string, number>>({})
  // Neues Restaurant-Sheet: Ort eintippen, Alternativen/Karte erst auf Wunsch
  const [placeQuery, setPlaceQuery] = useState('')
  const [showAlts, setShowAlts] = useState(false)
  const [showChainMenu, setShowChainMenu] = useState(false)
  useEffect(() => {
    if (addMode !== 'restaurant' || chains) return
    loadChains()
      .then(setChains)
      .catch(() => setChains([]))
  }, [addMode, chains])
  const activeChain = chains && place ? findChain(chains, place) : undefined
  const orderItems = activeChain
    ? activeChain.items.filter((i) => (orderQty[i.name] ?? 0) > 0).map((i) => menuItemToEstimate(i, orderQty[i.name]))
    : []
  const orderKcal = orderItems.reduce((s, i) => s + i.kcal, 0)
  const [scanning, setScanning] = useState(false)

  // gewähltes Produkt → Mengen-Bestätigung
  const [pending, setPending] = useState<FoodProduct | null>(null)
  const [amount, setAmount] = useState(100)

  // Suche
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<FoodProduct[]>([])
  const [searching, setSearching] = useState(false)
  // Begriff der letzten fertigen Suche (für „Nichts gefunden“)
  const [searchedFor, setSearchedFor] = useState('')

  // manuelle Eingabe
  const [manual, setManual] = useState({
    name: '',
    amount_g: 0,
    kcal: 0,
    protein: 0,
    carbs: 0,
    fat: 0,
    fiber: 0,
    sugar: 0,
    sat_fat: 0,
    salt: 0,
  })

  const [error, setError] = useState<string | null>(null)
  // Über das „+" einer Mahlzeiten-Karte vorgewählte Mahlzeit für die nächsten
  // Einträge; null = nach Uhrzeit (wie bisher).
  const [mealOverride, setMealOverride] = useState<Meal | null>(null)
  const addMeal = (): Meal => mealOverride ?? currentMeal()
  /** Sheet wechseln und alte Fehlermeldung verwerfen. */
  const go = (mode: typeof addMode) => {
    if (mode && (AI_MODES as readonly string[]).includes(mode) && !gate.requirePlus()) return
    setError(null)
    // Geschlossen: nächstes Öffnen startet mit leerer Suche
    if (!mode) {
      setQuery('')
      setResults([])
      setSearchedFor('')
    }
    setAddMode(mode)
  }

  // KI-Erfassung (Foto/Text)
  const aiOn = gate.enabled
  const lock = gate.locked ? <PlusBadge /> : undefined
  const [aiResults, setAiResults] = useState<FoodEstimate[] | null>(null)
  const [aiBusy, setAiBusy] = useState(false)
  const [aiText, setAiText] = useState('')
  // Sprechen: eigenes Sprach-Fenster, das Gesagte schätzt Buddy (wie „Beschreiben“)
  const [voiceOpen, setVoiceOpen] = useState(false)
  function startVoice() {
    if (!gate.requirePlus()) return
    setError(null)
    setVoiceOpen(true)
  }

  // „Mahlzeit-Analyse"-Sheet (öffnet sofort, lädt im Sheet)
  type AnalysisSource = { image: string; hint?: string } | { text: string }
  const [analysis, setAnalysis] = useState<{
    id: number
    photo: string | null
    source: AnalysisSource | null
    status: AnalysisStatus
    result: MealAnalysis | null
    error: string | null
  } | null>(null)
  const analysisReq = useRef(0)

  /** KI-Analyse starten; Ergebnisse eines inzwischen geschlossenen Sheets werden verworfen. */
  async function runAnalysis(source: AnalysisSource) {
    const id = ++analysisReq.current
    const photo = 'image' in source ? source.image : null
    setAnalysis({ id, photo, source, status: 'loading', result: null, error: null })
    const finish = (patch: { status: AnalysisStatus; result?: MealAnalysis; error?: string }) =>
      setAnalysis((a) => (a && a.id === id ? { ...a, result: null, error: null, ...patch } : a))
    try {
      const goal = settings?.goal ? GOAL_LABEL[settings.goal] : undefined
      const res = await analyzeMeal({ ...source, goal })
      if (analysisReq.current !== id) return
      if (res.items.length === 0)
        finish({
          status: 'error',
          error: photo ? 'Kein Essen erkannt. Versuch ein klareres Foto.' : 'Nichts erkannt. Formulier es anders.',
        })
      else finish({ status: 'ready', result: res })
    } catch (e) {
      if (analysisReq.current !== id) return
      finish({ status: 'error', error: errText(e, 'KI-Fehler bei der Analyse') })
    }
  }

  /** Fertige Schätzungen (z. B. Restaurant) direkt im Analyse-Sheet zeigen. */
  function showAnalysis(items: FoodEstimate[], title: string, verdict = '') {
    const id = ++analysisReq.current
    setAnalysis({ id, photo: null, source: null, status: 'ready', result: { title, verdict, items }, error: null })
  }

  function closeAnalysis() {
    analysisReq.current++
    setAnalysis(null)
  }

  /** KI-Mahlzeit: ab zwei Bestandteilen EIN Eintrag („Mischbrot mit Mettwurst“), aufklappbar. */
  async function saveAnalysis(items: FoodEstimate[], meal: Meal, title?: string) {
    if (items.length >= 2 && title) {
      await addEntries.mutateAsync([{ date: today, meal, ...combineParts(title, items.map(toPart)) }])
      return
    }
    await addEntries.mutateAsync(items.map((it) => ({ ...estimateToEntry(it), meal })))
  }

  async function handleAiText() {
    if (!aiText.trim() || !gate.requirePlus()) return
    setError(null)
    setAddMode(null)
    setAiText('')
    void runAnalysis({ text: aiText.trim() })
  }

  const [craving, setCraving] = useState('')
  const [recipe, setRecipe] = useState<Recipe | null>(null)
  const [recipeText, setRecipeText] = useState('')
  const [planWish, setPlanWish] = useState('')
  const [planItems, setPlanItems] = useState<MealPlanItem[] | null>(null)
  const [planNote, setPlanNote] = useState('')

  async function genPlan() {
    if (!gate.requirePlus()) return
    setAiBusy(true)
    setError(null)
    try {
      const res = await mealPlanForDay(
        { kcal: settings?.kcal_target || 2000, protein: settings?.protein_target || 130 },
        planWish,
      )
      setPlanItems(res.items)
      setPlanNote(res.note)
      setAddMode(null)
    } catch (e) {
      setError(errText(e, 'KI-Fehler'))
    } finally {
      setAiBusy(false)
    }
  }

  async function logPlan(items: MealPlanItem[]) {
    if (saving) return
    setError(null)
    try {
      // ein Insert für alle Einträge — keine halb geloggten Pläne
      await addEntries.mutateAsync(
        items.map((it) => ({
          date: today,
          name: it.name,
          amount_g: null,
          kcal: it.kcal,
          protein: it.protein,
          carbs: it.carbs,
          fat: it.fat,
          ...micro(it),
          barcode: null,
          meal: it.meal,
        })),
      )
      setPlanItems(null)
    } catch (e) {
      setError(saveError(e, 'Loggen'))
    }
  }

  async function estimateOrder() {
    // Von der Karte gewählt → exakte Werte, keine KI nötig.
    if (activeChain && orderItems.length > 0) {
      const title =
        orderItems.length <= 2
          ? orderItems.map((i) => i.name).join(' + ')
          : `${activeChain.name} · ${orderItems.length} Artikel`
      showAnalysis(
        orderItems,
        title,
        mealVerdictText(
          orderItems.reduce(
            (a, i) => ({
              kcal: a.kcal + i.kcal,
              protein: a.protein + i.protein,
              carbs: a.carbs + i.carbs,
              fat: a.fat + i.fat,
              fiber: a.fiber + i.fiber,
            }),
            { kcal: 0, protein: 0, carbs: 0, fat: 0, fiber: 0 },
          ),
          { goal: settings?.goal, kcalLeft: hasTarget ? kcalTarget - totals.kcal : null },
        ),
      )
      setOrderQty({})
      setAddMode(null)
      return
    }
    if (!place && !restItem.trim()) return
    if (!gate.requirePlus()) return
    setAiBusy(true)
    setError(null)
    try {
      const items = await estimateFoodFromText(`${place ? place + ': ' : ''}${restItem.trim()}`)
      if (items.length === 0) setError('Nichts erkannt.')
      else {
        showAnalysis(items, restItem.trim() || place || 'Bestellung')
        setAddMode(null)
      }
    } catch (e) {
      setError(errText(e, 'KI-Fehler'))
    } finally {
      setAiBusy(false)
    }
  }

  /** Speisekarte fotografieren → 3 passende Gerichte zum Rest-Budget. */
  /** Ort wählen (Kette merken, damit sie beim nächsten Mal vorne steht). */
  function pickPlace(name: string, chainId?: string) {
    setPlace(name)
    setOrderQty({})
    setRestItem('')
    setPlaceQuery('')
    setShowAlts(false)
    setShowChainMenu(false)
    setMenuPicks(null)
    setMenuPhotos([])
    if (!chainId) return
    try {
      const recent: string[] = JSON.parse(localStorage.getItem(RECENT_PLACES_KEY) || '[]')
      localStorage.setItem(
        RECENT_PLACES_KEY,
        JSON.stringify([chainId, ...recent.filter((r) => r !== chainId)].slice(0, 12)),
      )
    } catch {
      /* ignore */
    }
  }

  /** Eingetippten Ort übernehmen: bekannte Kette → exakte Karte, sonst freier Ort (KI). */
  function pickTypedPlace() {
    const q = placeQuery.trim()
    if (!q) return
    const [id] = matchChains(q)
    if (id) pickPlace(CHAIN_BADGE[id].name, id)
    else pickPlace(q)
  }

  /** Eine Kombi von der Kettenkarte eintragen (exakte Werte, keine KI). */
  function logCombo(c: Combo) {
    const items = c.items.map((it) => menuItemToEstimate(it))
    showAnalysis(
      items,
      c.items
        .filter((it) => it.kcal > 10)
        .map((it) => it.name)
        .join(' + '),
      c.fits
        ? `Passt in dein Rest-Budget – ${c.protein} g Eiweiß.`
        : 'Dein Budget ist fast aufgebraucht – das ist die kleinste Option.',
    )
    setAddMode(null)
  }

  /** Foto einer Kartenseite hinzufügen (bis zu 4 Seiten). */
  async function addMenuPhoto(files: FileList | null | undefined) {
    if (!files?.length) return
    setError(null)
    setMenuPicks(null)
    const imgs = await Promise.all([...files].slice(0, 4).map((f) => fileToDataUrl(f, 1400)))
    setMenuPhotos((p) => [...p, ...imgs].slice(0, 4))
  }

  /** Alle Kartenfotos zusammen auswerten → 3 passende Optionen fürs Rest-Budget. */
  async function evaluateMenu() {
    if (!menuPhotos.length || !gate.requirePlus()) return
    setAiBusy(true)
    setError(null)
    setMenuPicks(null)
    try {
      const res = await menuFromPhoto(menuPhotos, {
        kcal: hasTarget ? Math.max(0, kcalTarget - totals.kcal) : 800,
        protein: Math.max(0, (settings?.protein_target ?? 0) - totals.protein),
      })
      if (res.picks.length === 0) setError(res.note || 'Keine Speisekarte erkannt.')
      else setMenuPicks(res)
    } catch (e) {
      setError(errText(e, 'KI-Fehler'))
    } finally {
      setAiBusy(false)
    }
  }

  async function suggestForBudget() {
    if (!place) {
      setError('Wähl zuerst einen Anbieter.')
      return
    }
    if (activeChain) {
      const remaining = {
        kcal: Math.max(0, kcalTarget - totals.kcal),
        protein: Math.max(0, (settings?.protein_target ?? 0) - totals.protein),
      }
      const combo = suggestCombo(activeChain.items, hasTarget ? remaining : { kcal: 800, protein: 40 })
      if (combo.length === 0) {
        setError('Kein Vorschlag möglich.')
        return
      }
      const items = combo.map((i) => menuItemToEstimate(i))
      const kcal = items.reduce((s, i) => s + i.kcal, 0)
      const note = hasTarget
        ? kcal > remaining.kcal
          ? 'Dein Budget ist fast aufgebraucht – das ist die kleinste sinnvolle Option.'
          : `Passt in deine restlichen ${remaining.kcal} kcal, mit möglichst viel Eiweiß.`
        : 'Viel Eiweiß für ca. 800 kcal.'
      showAnalysis(items, `Vorschlag: ${activeChain.name}`, note)
      setAddMode(null)
      return
    }
    if (!gate.requirePlus()) return
    setAiBusy(true)
    setError(null)
    try {
      const remaining = {
        kcal: Math.max(0, kcalTarget - totals.kcal),
        protein: Math.max(0, (settings?.protein_target ?? 0) - totals.protein),
      }
      const res = await suggestOrder(place, remaining, restItem.trim())
      if (res.items.length === 0) setError('Kein Vorschlag möglich.')
      else {
        showAnalysis(res.items, `Vorschlag: ${place}`, res.note)
        setAddMode(null)
      }
    } catch (e) {
      setError(errText(e, 'KI-Fehler'))
    } finally {
      setAiBusy(false)
    }
  }

  async function genRecipeText() {
    if (!recipeText.trim() || !gate.requirePlus()) return
    setAiBusy(true)
    setError(null)
    try {
      setRecipe(await recipeFromText(recipeText.trim()))
      setRecipeText('')
      setAddMode(null)
    } catch (e) {
      setError(errText(e, 'KI-Fehler'))
    } finally {
      setAiBusy(false)
    }
  }

  async function handleFridge(file: File | undefined) {
    if (!file || !gate.requirePlus()) return
    setAiBusy(true)
    setError(null)
    try {
      const dataUrl = await fileToDataUrl(file)
      const r = await recipeFromFridge(dataUrl, craving)
      setRecipe(r)
      setAddMode(null)
    } catch (e) {
      setError(errText(e, 'KI-Fehler beim Rezept'))
    } finally {
      setAiBusy(false)
    }
  }

  async function saveRecipe(r: Recipe, shared: boolean) {
    if (addRecipe.isPending) return
    setError(null)
    try {
      await addRecipe.mutateAsync({
        title: r.title,
        servings: r.servings,
        ingredients: r.ingredients,
        steps: r.steps,
        kcal: r.nutrition.kcal,
        protein: r.nutrition.protein,
        carbs: r.nutrition.carbs,
        fat: r.nutrition.fat,
        ...micro(r.nutrition),
        shared,
        author_name: user?.email?.split('@')[0] ?? null,
      })
      setRecipe(null)
      setCraving('')
    } catch (e) {
      setError(saveError(e))
    }
  }

  async function logRecipe(r: Recipe) {
    if (saving) return
    setError(null)
    try {
      await addEntry.mutateAsync({
        date: today,
        name: `🍳 ${r.title}`,
        amount_g: null,
        kcal: r.nutrition.kcal,
        protein: r.nutrition.protein,
        carbs: r.nutrition.carbs,
        fat: r.nutrition.fat,
        ...micro(r.nutrition),
        barcode: null,
        meal: addMeal(),
      })
      setRecipe(null)
      setCraving('')
    } catch (e) {
      setError(saveError(e, 'Loggen'))
    }
  }

  const estimateToEntry = (it: FoodEstimate) => ({
    date: today,
    name: it.name,
    amount_g: it.amount_g,
    kcal: it.kcal,
    protein: it.protein,
    carbs: it.carbs,
    fat: it.fat,
    ...micro(it),
    barcode: null,
    meal: addMeal(),
    ...(it.fluid_ml ? { fluid_ml: it.fluid_ml } : {}),
    ...(it.micros ? { micros: it.micros } : {}),
  })

  /** Alle Schätzungen in einem Insert übernehmen. */
  async function addEstimates(items: FoodEstimate[]) {
    if (saving) return
    setError(null)
    try {
      await addEntries.mutateAsync(items.map(estimateToEntry))
      setAiResults(null)
    } catch (e) {
      setError(saveError(e, 'Übernehmen'))
    }
  }

  /** Eine Schätzung übernehmen — nur diese verschwindet aus der Liste. */
  async function addEstimate(it: FoodEstimate) {
    if (saving) return
    setError(null)
    try {
      await addEntry.mutateAsync(estimateToEntry(it))
      setAiResults((prev) => {
        const rest = (prev ?? []).filter((x) => x !== it)
        return rest.length ? rest : null
      })
    } catch (e) {
      setError(saveError(e, 'Übernehmen'))
    }
  }

  function openSetup() {
    setSetupOpen(true)
  }
  // Von „Heute“ ohne Ziel (?setup=1): Einrichtung direkt öffnen
  const setupParam = params.has('setup')
  useEffect(() => {
    if (!setupParam) return
    setSetupOpen(true)
    const next = new URLSearchParams(params)
    next.delete('setup')
    setParams(next, { replace: true })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [setupParam])

  async function handleBarcode(code: string) {
    setScanning(false)
    setError(null)
    try {
      const product = await fetchProductByBarcode(code)
      if (!product) {
        setError(`Kein Produkt zu Barcode ${code} gefunden. Versuch die Suche oder manuelle Eingabe.`)
        setAddMode('menu')
        return
      }
      setPending(product)
      setAmount(defaultPortion(product, allEntries ?? []))
    } catch (e) {
      setError(errText(e, 'Fehler beim Abruf'))
    }
  }

  async function runSearch() {
    if (!query.trim()) return
    setSearching(true)
    setError(null)
    setQuickAdded({})
    try {
      setResults(await searchProducts(query.trim()))
      setSearchedFor(query.trim())
    } catch (e) {
      setError(errText(e, 'Fehler bei der Suche'))
    } finally {
      setSearching(false)
    }
  }

  /** Eintrag aus einem Produkt (Suche/Barcode) mit Menge in g bzw. ml. */
  function productEntry(p: FoodProduct, grams: number) {
    const m = scalePer100(p.per100, grams)
    return {
      date: today,
      name: p.name,
      amount_g: grams,
      kcal: m.kcal,
      protein: m.protein,
      carbs: m.carbs,
      fat: m.fat,
      ...micro(m),
      barcode: p.barcode,
      meal: addMeal(),
      ...(p.isDrink && grams > 0 ? { fluid_ml: Math.round(grams) } : {}),
      ...(p.per100.micros ? { micros: scaleMicros(p.per100.micros, grams / 100) } : {}),
    }
  }

  /** Suchtreffer mit einem Tipp eintragen (Standardmenge); Sheet bleibt offen für weitere. */
  const [quickAdded, setQuickAdded] = useState<Record<string, number>>({})
  function quickAddProduct(p: FoodProduct, key: string) {
    if (saving) return
    setError(null)
    void haptic('success')
    addEntry.mutate(productEntry(p, defaultPortion(p, allEntries ?? [])), {
      onSuccess: () => setQuickAdded((q) => ({ ...q, [key]: (q[key] ?? 0) + 1 })),
      onError: (err) => setError(saveError(err)),
    })
  }

  async function confirmPending() {
    if (!pending || saving) return
    setError(null)
    try {
      await addEntry.mutateAsync(productEntry(pending, amount))
      setPending(null)
      setAddMode(null)
      setQuery('')
      setResults([])
    } catch (e) {
      setError(saveError(e))
    }
  }

  async function addManual() {
    if (saving) return
    if (!manual.name.trim()) {
      setError('Bitte einen Namen eingeben.')
      return
    }
    // Negative Werte nicht still zu 0 machen, sondern sagen, was nicht stimmt
    const neg = MANUAL_FIELDS.filter(([key]) => Number(manual[key]) < 0).map(([, lbl]) => lbl)
    if (neg.length) {
      setError(`Bitte keine Minuswerte: ${neg.join(', ')}.`)
      return
    }
    if (Number(manual.kcal) > 5000) {
      setError('Über 5000 kcal für einen Eintrag? Bitte prüfen.')
      return
    }
    setError(null)
    // leere Felder als 0 speichern (DB: NOT NULL, ≥ 0)
    const v = (x: number) => (Number.isFinite(x) && x > 0 ? x : 0)
    try {
      await addEntry.mutateAsync({
        date: today,
        name: manual.name.trim(),
        amount_g: v(manual.amount_g) || null,
        kcal: v(manual.kcal),
        protein: v(manual.protein),
        carbs: v(manual.carbs),
        fat: v(manual.fat),
        fiber: v(manual.fiber),
        sugar: v(manual.sugar),
        sat_fat: v(manual.sat_fat),
        salt: v(manual.salt),
        barcode: null,
        meal: addMeal(),
      })
      setManual({
        name: '',
        amount_g: 0,
        kcal: 0,
        protein: 0,
        carbs: 0,
        fat: 0,
        fiber: 0,
        sugar: 0,
        sat_fat: 0,
        salt: 0,
      })
      setAddMode(null)
    } catch (e) {
      setError(saveError(e))
    }
  }

  const hasTarget = settings && settings.kcal_target > 0
  // Gleiches Tagesziel wie Tagesüberblick/Auswertung (Trainingstag + eigener Bonus, Standard 250).
  const kcalTarget = targetOn(today)
  const dayKcal = useMemo(() => kcalByDate(allEntries), [allEntries])
  const sheetOpen = addMode !== null || !!pending || !!aiResults || !!recipe || !!planItems || !!analysis

  // Woche: Auswertung direkt im Tab (früher Fortschritt › Ernährung)
  if (params.get('view') === 'woche') {
    return (
      <div className="space-y-4">
        <TabHeader style={stagger(0)} overline={<PeriodOverline />} title="Ernährung" />
        <ViewSwitch options={NUTRITION_VIEWS} />
        <FoodStats embedded />
      </div>
    )
  }

  if (params.get('view') === 'planen') {
    return (
      <div className="space-y-4">
        <TabHeader style={stagger(0)} overline="Essen planen" title="Ernährung" />
        <ViewSwitch options={NUTRITION_VIEWS} />
        <PlanHub />
      </div>
    )
  }

  return (
    <div className="space-y-4">
      {/* Fehler ohne offenes Sheet (sonst zeigt das Sheet ihn selbst) */}
      {!sheetOpen && <ErrorLine error={error} />}

      <>
        <TabHeader
          style={stagger(0)}
          overline={
            isToday
              ? new Date(`${today}T12:00:00`).toLocaleDateString('de-DE', {
                  weekday: 'long',
                  day: 'numeric',
                  month: 'long',
                })
              : dayLabel(today, realToday)
          }
          title="Ernährung"
          action={
            <button
              className="flex h-10 max-w-[9rem] items-center gap-1.5 rounded-[10px] bg-cream px-3.5 text-sm font-semibold text-cocoa"
              onClick={openSetup}
              aria-label={hasTarget ? 'Ziel & Ernährungsweise bearbeiten' : 'Ziel festlegen'}
            >
              <Target size={15} className="shrink-0 text-brand" />
              <span className="truncate">{dietLabel || (hasTarget ? 'Ziel' : 'Ziel festlegen')}</span>
            </button>
          }
        />
        <div className="flex items-center justify-between gap-2">
          <ViewSwitch options={NUTRITION_VIEWS} />
          <CustomizeHome area="food" />
        </div>

        {waterNote && (
          <div className="anim-fade rounded-[10px] bg-cream px-4 py-2 text-center text-sm font-semibold">
            {waterNote}
          </div>
        )}

        <WeekStrip
          date={today}
          today={realToday}
          onChange={setDay}
          kcalByDate={dayKcal}
          targetFor={(d) => targetOn(d)}
          maxDate={maxDay}
        />

        {!isToday && (
          <div className="anim-fade flex items-center justify-between gap-2 rounded-[10px] bg-sand px-3 py-1.5 text-xs text-cocoa-light">
            <span className="truncate">
              {isFuture
                ? `Vorab für ${dayLabel(today, realToday)} – zählt an dem Tag`
                : 'Vergangener Tag — neue Einträge landen hier'}
            </span>
            <button className="shrink-0 font-semibold text-brand" onClick={() => setDay(realToday)}>
              Zu heute
            </button>
          </div>
        )}

        <HeroCard
          totals={totals}
          targets={{
            kcal: hasTarget ? kcalTarget : 0,
            protein: settings?.protein_target ?? 0,
            carbs: settings?.carbs_target ?? 0,
            fat: settings?.fat_target ?? 0,
            fiber: fiberTarget(settings?.kcal_target ?? 0),
          }}
          pins={nutrientPins}
          trained={trainedToday}
          bonus={targetMode === 'activity' ? 0 : bonusOn(today)}
          onSetup={openSetup}
          micros={microDay(entries ?? [], settings?.sex ?? null)}
          hasEntries={(entries ?? []).length > 0}
          targetHint={targetMode === 'activity' ? 'nach Aktivität' : undefined}
          style={stagger(1)}
        />

        {isToday && diet.fasting !== 'none' && <FastingCard entries={entries ?? []} style={stagger(2)} />}

        <QuickAddBar
          aiOn={aiOn}
          locked={gate.locked}
          onLocked={() => gate.requirePlus()}
          onPhoto={() => {
            setMealOverride(null)
            go('photo')
          }}
          onDescribe={() => {
            setMealOverride(null)
            go('aitext')
          }}
          onSuggest={() => {
            setMealOverride(null)
            go('plan')
          }}
          onScan={() => {
            setMealOverride(null)
            setError(null)
            setScanning(true)
          }}
          onSearch={() => {
            setMealOverride(null)
            go('search')
          }}
          onMore={() => {
            setMealOverride(null)
            go('menu')
          }}
          style={stagger(2)}
        />

        <FavoritesStrip
          meal={currentMeal()}
          busy={addEntries.isPending}
          onSaved={(m) => logSavedMeal(m, currentMeal())}
          onRecipe={logFavRecipe}
        />

        {homeCards.recent && isToday && (
          <div style={stagger(3)}>
            <RecentFoods
              label={`Nochmal zum ${MEAL_LABEL[currentMeal()]}?`}
              items={recentFor(currentMeal()).slice(0, 3)}
              onQuick={(e) => quickRepeat(e, currentMeal())}
              onOpen={(e) => {
                setMealOverride(currentMeal())
                pickRecent(e)
              }}
            />
          </div>
        )}

        {/* Trinken: mehrmals am Tag – daher vor den Mahlzeiten statt ganz unten */}
        {!isFuture && <WaterRow date={today} style={stagger(3)} />}

        <div className="space-y-3">
          {MEALS.map((meal, i) => (
            <MealCard
              key={`${today}-${meal}`}
              meal={meal}
              entries={(entries ?? []).filter((e) => (e.meal ?? 'snack') === meal)}
              recommended={hasTarget ? mealRecommendation(meal, kcalTarget, mealSplit) : 0}
              onAdd={() => {
                setMealOverride(meal)
                go('menu')
              }}
              onEdit={setEditEntry}
              onSaveMeal={() => setSaveMealFor(meal)}
              copy={lastMealCopy(allEntries ?? [], meal, today)}
              onCopy={() => copyMeal(meal)}
              copyBusy={addEntries.isPending}
              onPrep={() => setPrepFor(meal)}
              picks={recentFor(meal)}
              onPick={(e) => quickRepeat(e, meal)}
              planned={plannedOpen(activePlan, today, meal, entries ?? [])}
              onLogPlanned={logPlanned}
              style={stagger(4 + i)}
            />
          ))}
        </div>

        {undo && (
          <div
            className="anim-fade fixed inset-x-0 z-30 mx-auto flex max-w-md items-center gap-2 px-3"
            style={{ bottom: 'calc(92px + env(safe-area-inset-bottom))' }}
          >
            <div className="flex w-full items-center gap-2 rounded-2xl bg-cocoa px-3 py-2.5 text-sm text-bg shadow-lg dark:bg-sand-light dark:text-cocoa">
              {undo.deleted ? <Trash2 size={16} className="shrink-0" /> : <Check size={16} className="shrink-0" />}
              <span className="min-w-0 flex-1 truncate font-semibold">{undo.text}</span>
              <button
                type="button"
                className="h-8 shrink-0 rounded-[8px] bg-bg/15 px-3 text-xs font-semibold dark:bg-cocoa/10"
                onClick={() => {
                  undo.run()
                  setUndo(null)
                }}
              >
                Rückgängig
              </button>
            </div>
          </div>
        )}

        {prepNote && (
          <div className="anim-fade rounded-[10px] bg-success/15 px-4 py-2 text-center text-sm font-semibold text-success">
            {prepNote}
          </div>
        )}

        {(homeCards.supplements || (supplements?.length ?? 0) > 0 || params.has('supps')) && (
          <div ref={suppRef}>
            <SupplementCard date={today} tone="ink" />
          </div>
        )}
        {isToday && (homeCards.weight || params.has('weigh')) && <BodyWeightCard />}
        <FavoritesHint />
      </>

      {saveEntryAsMeal && (
        <SaveMealSheet
          meal={(saveEntryAsMeal.meal ?? 'snack') as Meal}
          entries={[saveEntryAsMeal]}
          initialName={saveEntryAsMeal.name.slice(0, 60)}
          onClose={() => setSaveEntryAsMeal(null)}
          onSaved={(n) => flashNote(`„${n}“ gespeichert – beim Hinzufügen mit einem Tipp`)}
        />
      )}

      {saveMealFor && (
        <SaveMealSheet
          meal={saveMealFor}
          entries={(entries ?? []).filter((e) => (e.meal ?? 'snack') === saveMealFor)}
          onClose={() => setSaveMealFor(null)}
          onSaved={(n) => flashNote(`„${n}“ gespeichert – beim Hinzufügen mit einem Tipp`)}
        />
      )}

      {prepFor && (
        <PrepSheet
          entries={(entries ?? []).filter((e) => (e.meal ?? 'snack') === prepFor)}
          meal={prepFor}
          fromDate={today}
          onClose={() => setPrepFor(null)}
          onDone={(n) => {
            setPrepNote(`Für ${n} ${n === 1 ? 'weiteren Tag' : 'weitere Tage'} eingetragen`)
            setTimeout(() => setPrepNote(null), 3500)
          }}
        />
      )}

      {editEntry && (
        <EditEntrySheet
          entry={editEntry}
          onClose={() => setEditEntry(null)}
          onSave={(patch) => {
            updateEntry.mutate({ id: editEntry.id, ...patch }, { onError: (err) => setError(saveError(err)) })
            setEditEntry(null)
          }}
          onDelete={() => {
            const gone = editEntry
            deleteEntry.mutate(gone, {
              onError: (err) => setError(saveError(err, 'Löschen')),
              // Versehentlich gelöscht? Gleicher Eintrag (Menge, Mahlzeit, Bestandteile) kommt zurück.
              onSuccess: () =>
                showUndo(
                  `„${gone.name}“ gelöscht`,
                  () =>
                    addEntry.mutate(
                      {
                        ...repeatEntry(gone, gone.date, (gone.meal ?? 'snack') as Meal),
                        ...(gone.parts ? { parts: gone.parts } : {}),
                      },
                      { onError: (err) => setError(saveError(err)) },
                    ),
                  true,
                ),
            })
            setEditEntry(null)
          }}
          onSaveAsMeal={() => {
            setSaveEntryAsMeal(editEntry)
            setEditEntry(null)
          }}
        />
      )}

      {/* ----- Ziel-Setup ----- */}
      {setupOpen && (
        <PremiumSheet
          title="Ziel & Körperdaten"
          subtitle="Nährwerte automatisch berechnet"
          leading={<IconTile icon={Target} />}
          onClose={() => setSetupOpen(false)}
        >
          <GoalEditor onSaved={() => setSetupOpen(false)} onCancel={() => setSetupOpen(false)} />
        </PremiumSheet>
      )}

      {/* ----- Hinzufügen: Suche, große Wege, Zuletzt & oft, seltenere Wege ----- */}
      {(addMode === 'menu' || addMode === 'search') &&
        !pending &&
        !scanning &&
        (() => {
          const meal = addMeal()
          const q = query.trim()
          const typing = q.length > 0
          const matches = typing ? searchHistory(allEntries ?? [], q, today) : []
          const openScanner = () => {
            setError(null)
            setScanning(true)
          }
          // Große Wege: mit KI Foto (dunkel) · Barcode · Sprechen · Beschreiben, ohne KI Barcode · Manuell · Restaurant
          const tiles = aiOn
            ? [
                { id: 'photo', icon: <Camera size={20} />, label: 'Foto', locked: gate.locked, run: () => go('photo') },
                { id: 'scan', icon: <ScanBarcode size={20} />, label: 'Barcode', run: openScanner },
                ...(speechSupported
                  ? [{ id: 'voice', icon: <Mic size={20} />, label: 'Sprechen', locked: gate.locked, run: startVoice }]
                  : []),
                {
                  id: 'text',
                  icon: <MessageSquare size={19} />,
                  label: 'Text',
                  locked: gate.locked,
                  run: () => go('aitext'),
                },
              ]
            : [
                { id: 'scan', icon: <ScanBarcode size={20} />, label: 'Barcode', run: openScanner },
                { id: 'manual', icon: <PenLine size={19} />, label: 'Manuell', run: () => go('manual') },
                { id: 'restaurant', icon: <Store size={19} />, label: 'Restaurant', run: () => go('restaurant') },
              ]
          return (
            <FlowSheet
              title="Hinzufügen"
              full
              subtitle={
                isToday ? undefined : `${isFuture ? 'Vorab für' : 'Nachtragen für'} ${dayLabel(today, realToday)}`
              }
              onClose={() => go(null)}
            >
              <MealSwitch value={meal} onChange={setMealOverride} />
              <FoodSearchField
                value={query}
                onChange={(v) => {
                  setQuery(v)
                  if (!v.trim()) {
                    setResults([])
                    setSearchedFor('')
                  }
                }}
                onSubmit={() => void runSearch()}
                busy={searching}
                autoFocus={addMode === 'search'}
              />
              <ErrorNote error={error} />

              {typing ? (
                <>
                  <RecentFoods
                    label="Aus deinem Verlauf"
                    items={matches}
                    limit={4}
                    disabled={saving}
                    onQuick={(e) => quickRepeat(e, meal)}
                    onOpen={pickRecent}
                  />
                  {searching && results.length === 0 && (
                    <GroupList>
                      {[0, 1, 2].map((i) => (
                        <div key={i} className="flex items-center gap-3 px-4 py-3.5">
                          <div className="flex-1 space-y-2">
                            <div className="h-3 w-2/3 animate-pulse rounded-full bg-sand" />
                            <div className="h-2.5 w-1/3 animate-pulse rounded-full bg-sand" />
                          </div>
                          <div className="h-10 w-10 animate-pulse rounded-full bg-sand" />
                        </div>
                      ))}
                    </GroupList>
                  )}
                  {results.length > 0 && (
                    <div>
                      <GroupLabel right="+ trägt direkt ein">Lebensmittel-Datenbank</GroupLabel>
                      <GroupList>
                        {results.map((p, i) => {
                          const def = defaultPortion(p, allEntries ?? [])
                          const key = `${i}:${p.name}`
                          const n = quickAdded[key] ?? 0
                          const unit = p.isDrink ? 'ml' : 'g'
                          return (
                            <div
                              key={key}
                              className="anim-rise flex items-center gap-2 pr-2"
                              style={{ animationDelay: `${Math.min(i, 8) * 30}ms` }}
                            >
                              <button
                                type="button"
                                className="flex min-h-[3.5rem] min-w-0 flex-1 flex-col justify-center px-4 py-2 text-left transition-colors active:bg-sand-light"
                                onClick={() => {
                                  setPending(p)
                                  setAmount(def)
                                }}
                              >
                                <span className="truncate text-[15px] font-medium text-cocoa">{p.name}</span>
                                <span className="tabular truncate text-xs text-cocoa-muted">
                                  {p.brand ? `${p.brand} · ` : ''}
                                  {def} {unit} · {Math.round((p.per100.kcal * def) / 100)} kcal ·{' '}
                                  {fmtNum(Math.round((p.per100.protein * def) / 10) / 10)} g Eiweiß
                                </span>
                              </button>
                              <button
                                type="button"
                                aria-label={`${p.name} eintragen (${def} ${unit})`}
                                disabled={saving}
                                onClick={() => quickAddProduct(p, key)}
                                className={`relative grid h-10 w-10 shrink-0 place-items-center rounded-full transition active:scale-90 disabled:opacity-50 ${
                                  n > 0 ? 'bg-success text-on-brand' : 'bg-sand text-cocoa'
                                }`}
                              >
                                {n > 0 ? (
                                  <Check key={n} size={19} strokeWidth={3} className="anim-check" />
                                ) : (
                                  <Plus size={20} strokeWidth={2.5} />
                                )}
                                {n > 1 && (
                                  <span className="tabular absolute -right-1 -top-1 grid h-5 min-w-5 place-items-center rounded-[8px] bg-cocoa px-1 text-[10px] font-bold text-bg">
                                    {n}×
                                  </span>
                                )}
                              </button>
                            </div>
                          )
                        })}
                      </GroupList>
                    </div>
                  )}
                  {!searching && results.length === 0 && searchedFor !== q && (
                    <button
                      type="button"
                      className="press flex min-h-[3.5rem] w-full items-center gap-3 rounded-[24px] bg-cream px-4 py-2.5 text-left"
                      onClick={() => void runSearch()}
                    >
                      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-[12px] bg-sand text-cocoa">
                        <Search size={17} />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[15px] font-semibold text-cocoa">„{q}“ suchen</span>
                        <span className="block truncate text-xs text-cocoa-light">In der Lebensmittel-Datenbank</span>
                      </span>
                      <ChevronRight size={16} className="shrink-0 text-cocoa-muted" />
                    </button>
                  )}
                  {!searching && results.length === 0 && searchedFor === q && (
                    <div className="anim-fade flex items-center gap-3 rounded-[24px] bg-cream p-3.5 pl-4">
                      <span className="min-w-0 flex-1 text-sm text-cocoa-light">
                        Nichts gefunden – anders schreiben?
                      </span>
                      <button
                        type="button"
                        className="h-10 shrink-0 rounded-[12px] bg-sand px-3.5 text-sm font-semibold"
                        onClick={() => {
                          setManual((m) => ({ ...m, name: q }))
                          go('manual')
                        }}
                      >
                        Selbst eingeben
                      </button>
                    </div>
                  )}
                </>
              ) : (
                <>
                  <div className="flex gap-2">
                    {tiles.map((t, i) => (
                      <AddTile
                        key={t.id}
                        icon={t.icon}
                        label={t.label}
                        dark={i === 0}
                        locked={'locked' in t && !!t.locked}
                        onClick={t.run}
                      />
                    ))}
                  </div>
                  <RecentFoods
                    label={`Zuletzt & oft · ${MEAL_LABEL[meal]}`}
                    items={recentFor(meal)}
                    limit={4}
                    disabled={saving}
                    onQuick={(e) => quickRepeat(e, meal)}
                    onOpen={pickRecent}
                  />
                  <SavedMealChips
                    meal={meal}
                    busy={saving}
                    label="Meine Mahlzeiten"
                    scroll
                    onPick={logSavedMeal}
                    onRecipe={(r) => logFavRecipe(r, meal)}
                  />
                  {aiOn && (
                    <SheetSection title="Mehr Wege" bare>
                      <div className="grid grid-cols-2 gap-2">
                        <MoreTile icon={<Store size={18} />} label="Restaurant" onClick={() => go('restaurant')} />
                        <MoreTile icon={<PenLine size={18} />} label="Manuell" onClick={() => go('manual')} />
                        <MoreTile
                          icon={<ChefHat size={18} />}
                          label="Rezept"
                          locked={gate.locked}
                          onClick={() => go('recipe')}
                        />
                        <MoreTile
                          icon={<ClipboardList size={18} />}
                          label="Tagesplan"
                          locked={gate.locked}
                          onClick={() => go('plan')}
                        />
                      </div>
                    </SheetSection>
                  )}
                </>
              )}
            </FlowSheet>
          )
        })()}

      {/* ----- Sprechen: Gesagtes schätzt Buddy wie „Beschreiben“ ----- */}
      {voiceOpen && (
        <VoiceSheet
          prompt="Was hast du gegessen"
          onClose={() => setVoiceOpen(false)}
          onResult={(t) => {
            const text = t.trim()
            if (!text || !gate.requirePlus()) return
            setError(null)
            setAddMode(null)
            void runAnalysis({ text })
          }}
        />
      )}

      {/* ----- Menge wählen (Barcode/Suche/Zuletzt) ----- */}
      {pending &&
        (() => {
          const m = scalePer100(pending.per100, amount)
          const unit = pending.isDrink ? 'ml' : 'g'
          return (
            <PremiumSheet
              title={pending.name}
              subtitle={[pending.brand, `100 ${unit} = ${pending.per100.kcal} kcal`].filter(Boolean).join(' · ')}
              onBack={() => {
                setError(null)
                setPending(null)
              }}
              onClose={() => {
                setPending(null)
                go(null)
              }}
              busy={saving}
              footer={
                <PrimaryButton onClick={confirmPending} disabled={saving || amount <= 0} busy={addEntry.isPending}>
                  Zu {MEAL_LABEL[addMeal()]} hinzufügen
                </PrimaryButton>
              }
            >
              <NutritionPreview
                values={m}
                day={hasTarget ? { target: kcalTarget, eaten: Math.round(totals.kcal) } : null}
              />
              <AmountPicker
                value={amount}
                onChange={setAmount}
                unit={unit}
                isDrink={pending.isDrink}
                presets={portionPresets(defaultPortion(pending, allEntries ?? []), pending.isDrink)}
                last={lastAmount(pending.name, allEntries ?? [])}
              />
              <ErrorNote error={error} />
            </PremiumSheet>
          )
        })()}

      {/* ----- Manuelle Eingabe ----- */}
      {addMode === 'manual' && !pending && (
        <FlowSheet
          title="Manuell eingeben"
          icon={PenLine}
          subtitle={`${MEAL_LABEL[addMeal()]} · ${dayLabel(today, realToday)}`}
          onClose={() => go(null)}
          onBack={() => go('menu')}
          busy={saving}
          footer={
            <PrimaryButton onClick={addManual} disabled={saving || !manual.name.trim()} busy={addEntry.isPending}>
              Zu {MEAL_LABEL[addMeal()]} hinzufügen
            </PrimaryButton>
          }
        >
          <input
            id="manual-name"
            aria-label="Name"
            className="h-[54px] w-full rounded-full bg-cream px-5 text-[16px] text-cocoa outline-none ring-0 transition placeholder:text-cocoa-muted focus:ring-2 focus:ring-brand"
            autoFocus
            placeholder="Was war's? z. B. Proteinriegel"
            value={manual.name}
            onChange={(e) => setManual({ ...manual, name: e.target.value })}
          />
          <SheetSection title="Nährwerte" right="für die gegessene Menge">
            <div className="grid grid-cols-2 gap-2.5">
              {MANUAL_FIELDS.slice(0, MANUAL_MAIN).map(([key]) => (
                <ManualField
                  key={key}
                  label={MANUAL_UI[key][0]}
                  unit={MANUAL_UI[key][1]}
                  big={key === 'kcal'}
                  value={manual[key]}
                  onChange={(v) => setManual({ ...manual, [key]: v })}
                />
              ))}
            </div>
          </SheetSection>
          <details className="card group">
            <summary className="-my-1 flex min-h-[36px] cursor-pointer list-none items-center justify-between gap-2 [&::-webkit-details-marker]:hidden">
              <Label>Zucker, ges. Fett, Salz</Label>
              <ChevronDown size={16} className="text-cocoa-muted transition-transform group-open:rotate-180" />
            </summary>
            <div className="mt-3 grid grid-cols-2 gap-2.5">
              {MANUAL_FIELDS.slice(MANUAL_MAIN).map(([key]) => (
                <ManualField
                  key={key}
                  label={MANUAL_UI[key][0]}
                  unit={MANUAL_UI[key][1]}
                  value={manual[key]}
                  onChange={(v) => setManual({ ...manual, [key]: v })}
                />
              ))}
            </div>
          </details>
          <ErrorNote error={error} />
        </FlowSheet>
      )}

      {/* ----- KI: Restaurant / unterwegs ----- */}
      {addMode === 'restaurant' && (
        <FlowSheet
          title="Restaurant"
          icon={Store}
          subtitle={
            hasTarget
              ? `Noch offen: ${Math.max(0, kcalTarget - totals.kcal)} kcal · ${Math.max(
                  0,
                  (settings?.protein_target ?? 0) - totals.protein,
                )} g Eiweiß`
              : undefined
          }
          onClose={() => go(null)}
          onBack={() => go('menu')}
          busy={aiBusy}
          footer={
            !place ? undefined : orderItems.length > 0 || restItem.trim() ? (
              <PrimaryButton onClick={estimateOrder} disabled={aiBusy} busy={aiBusy}>
                {orderItems.length > 0
                  ? `${orderItems.length} Artikel eintragen · ${orderKcal} kcal`
                  : activeChain
                    ? 'Nicht dabei? Mit KI schätzen'
                    : 'Eintragen (KI schätzt)'}
              </PrimaryButton>
            ) : !activeChain && menuPhotos.length === 0 ? (
              <PrimaryButton onClick={suggestForBudget} disabled={aiBusy} busy={aiBusy}>
                Was soll ich hier nehmen?
              </PrimaryButton>
            ) : undefined
          }
        >
          {!place && (
            <div className="space-y-3">
              <div className="flex gap-2">
                <input
                  className={BIG_INPUT}
                  placeholder="Wo isst du? z. B. McDonald's, Italiener"
                  value={placeQuery}
                  enterKeyHint="go"
                  onChange={(e) => setPlaceQuery(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && pickTypedPlace()}
                />
                <MicButton onResult={(t) => setPlaceQuery(t)} />
              </div>
              {placeQuery.trim() ? (
                <div className="anim-fade divide-y divide-sand-dark/40 overflow-hidden rounded-2xl bg-cream">
                  {matchChains(placeQuery).map((id) => (
                    <button
                      key={id}
                      className="flex w-full items-center gap-3 px-3.5 py-3 text-left active:bg-sand/60"
                      onClick={() => pickPlace(CHAIN_BADGE[id].name, id)}
                    >
                      <Store size={17} className="shrink-0 text-cocoa-light" />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-semibold">{CHAIN_BADGE[id].name}</span>
                        <span className="block text-xs text-cocoa-light">Exakte Nährwerte von der Karte</span>
                      </span>
                    </button>
                  ))}
                  <button
                    className="flex w-full items-center gap-3 px-3.5 py-3 text-left active:bg-sand/60"
                    onClick={() => pickPlace(placeQuery.trim())}
                  >
                    <Sparkles size={17} className="shrink-0 text-cocoa-light" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-semibold">„{placeQuery.trim()}“</span>
                      <span className="block text-xs text-cocoa-light">KI kennt die typischen Gerichte</span>
                    </span>
                  </button>
                </div>
              ) : (
                <div className="flex flex-wrap gap-1.5">
                  {recentFirst(Object.keys(CHAIN_BADGE)).map((id) => (
                    <button
                      key={id}
                      onClick={() => pickPlace(CHAIN_BADGE[id].name, id)}
                      className="press h-10 rounded-[10px] bg-cream px-3.5 text-sm font-semibold"
                    >
                      {CHAIN_BADGE[id].name}
                    </button>
                  ))}
                </div>
              )}
              {aiOn && (
                <label
                  className="flex cursor-pointer items-center gap-3 rounded-2xl bg-cream p-3.5 transition active:scale-[0.99]"
                  onClick={gate.guard}
                >
                  <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-sand text-cocoa">
                    <Camera size={19} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-semibold">Speisekarte fotografieren</span>
                    <span className="block text-xs text-cocoa-light">
                      Jedes Restaurant – die KI sucht das Beste raus
                    </span>
                  </span>
                  {lock}
                  <input
                    type="file"
                    accept="image/*"
                    capture="environment"
                    className="hidden"
                    onChange={(e) => {
                      const files = e.target.files
                      pickPlace(placeQuery.trim() || OTHER_PLACE)
                      void addMenuPhoto(files)
                      e.target.value = ''
                    }}
                  />
                </label>
              )}
            </div>
          )}
          {place && (
            <button
              className="flex w-full items-center gap-3 rounded-2xl bg-cream p-3 text-left"
              onClick={() => pickPlace('')}
            >
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-sand text-cocoa">
                <Store size={17} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-semibold">{place}</span>
                <span className="block text-xs text-cocoa-light">
                  {activeChain ? 'Exakte Werte von der Karte' : 'Werte schätzt die KI'}
                </span>
              </span>
              <span className="text-xs font-semibold text-brand">Ändern</span>
            </button>
          )}
          {aiOn && place && !activeChain && (
            <div className="space-y-2">
              <div className="space-y-2.5 rounded-2xl bg-cream p-3.5">
                <div className="flex items-center gap-3">
                  <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-sand text-cocoa">
                    <Camera size={19} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-semibold">Speisekarte fotografieren</span>
                    <span className="block text-xs text-cocoa-light">
                      Alle Seiten fotografieren – die KI sucht die 3 besten Optionen für dein Rest-Budget
                    </span>
                  </span>
                </div>
                <div className="flex flex-wrap gap-2">
                  {menuPhotos.map((src, i) => (
                    <span key={i} className="relative">
                      <img src={src} alt={`Seite ${i + 1}`} className="h-16 w-12 rounded-lg object-cover" />
                      <button
                        aria-label={`Seite ${i + 1} entfernen`}
                        className="absolute -right-1.5 -top-1.5 grid h-5 w-5 place-items-center rounded-full bg-cocoa text-bg"
                        onClick={() => setMenuPhotos((p) => p.filter((_, j) => j !== i))}
                      >
                        <X size={12} />
                      </button>
                    </span>
                  ))}
                  {menuPhotos.length < 4 && (
                    <label
                      className={`grid h-16 w-12 cursor-pointer place-items-center rounded-lg border-2 border-dashed border-sand-dark text-cocoa-light ${
                        aiBusy ? 'pointer-events-none opacity-60' : ''
                      }`}
                      aria-label="Seite hinzufügen"
                    >
                      <Plus size={18} />
                      <input
                        type="file"
                        accept="image/*"
                        multiple
                        className="hidden"
                        onChange={(e) => {
                          void addMenuPhoto(e.target.files)
                          e.target.value = ''
                        }}
                      />
                    </label>
                  )}
                </div>
                {menuPhotos.length > 0 && (
                  <button className="btn-primary w-full gap-2" onClick={evaluateMenu} disabled={aiBusy}>
                    {aiBusy ? <Loader2 size={17} className="animate-spin" /> : <Sparkles size={17} />}
                    {aiBusy
                      ? 'Karte wird gelesen…'
                      : `${menuPhotos.length} ${menuPhotos.length === 1 ? 'Seite' : 'Seiten'} auswerten`}
                  </button>
                )}
              </div>
              {menuPicks && (
                <div className="anim-fade space-y-2">
                  {menuPicks.note && <p className="px-1 text-xs text-cocoa-light">{menuPicks.note}</p>}
                  {menuPicks.picks.map((p, i) => (
                    <button
                      key={p.name + i}
                      className="flex w-full items-center gap-3 rounded-2xl bg-cream p-3 text-left ring-1 ring-transparent transition active:scale-[0.99]"
                      onClick={() => {
                        const { why: _why, ...item } = p
                        showAnalysis([item], p.name)
                        setMenuPicks(null)
                        setAddMode(null)
                      }}
                    >
                      <span className="tabular grid h-8 w-8 shrink-0 place-items-center rounded-full bg-cocoa text-sm font-bold text-bg">
                        {i + 1}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-semibold">{p.name}</span>
                        <span className="block text-xs text-cocoa-light">{p.why}</span>
                        <span className="tabular block text-[11px] text-cocoa-muted">
                          {p.kcal} kcal · {p.protein} g Eiweiß
                        </span>
                      </span>
                      <Plus size={18} className="shrink-0 text-brand" />
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
          {place && (!activeChain || showChainMenu) && (
            <div>
              <GroupLabel>{activeChain ? 'Auf der Karte suchen' : 'Oder beschreiben, was du bestellst'}</GroupLabel>
              <div className="flex gap-2">
                <input
                  className={BIG_INPUT}
                  placeholder={activeChain ? 'Auf der Karte suchen, z. B. Big Mac' : 'Gericht, z. B. Pasta Carbonara'}
                  value={restItem}
                  onChange={(e) => setRestItem(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && estimateOrder()}
                />
                <MicButton onResult={(t) => setRestItem((v) => (v ? v + ' ' + t : t))} />
              </div>
            </div>
          )}
          {activeChain &&
            !restItem.trim() &&
            (() => {
              const remaining = hasTarget
                ? {
                    kcal: Math.max(0, kcalTarget - totals.kcal),
                    protein: Math.max(0, (settings?.protein_target ?? 0) - totals.protein),
                  }
                : { kcal: 800, protein: 40 }
              const [best, ...alts] = suggestCombos(activeChain.items, remaining, 3)
              if (!best) return null
              return (
                <div className="space-y-2">
                  <section className="anim-fade ink relative overflow-hidden rounded-[24px] bg-cocoa p-4 text-bg dark:text-cocoa">
                    <span className="relative flex items-center gap-1.5 text-[12px] font-semibold uppercase tracking-[0.06em] text-bg/60 dark:text-cocoa-light">
                      {best.fits ? 'Beste Wahl für dein Budget' : 'Kleinste sinnvolle Option'}
                    </span>
                    <ul className="relative mt-2 space-y-0.5">
                      {best.items.map((it, i) => (
                        <li key={it.name + i} className="text-[15px] font-semibold leading-snug">
                          {it.name}
                        </li>
                      ))}
                    </ul>
                    <div className="relative mt-3 flex items-end justify-between gap-3">
                      <div className="flex gap-4">
                        <span>
                          <span className="tabular block text-2xl font-bold leading-none tracking-[-0.03em]">
                            {best.kcal}
                          </span>
                          <span className="text-[11px] text-bg/60 dark:text-cocoa-light">kcal</span>
                        </span>
                        <span>
                          <span className="tabular block text-2xl font-bold leading-none tracking-[-0.03em]">
                            {best.protein} g
                          </span>
                          <span className="text-[11px] text-bg/60 dark:text-cocoa-light">Eiweiß</span>
                        </span>
                      </div>
                      <button className="btn-primary gap-1.5 px-4 py-2.5" onClick={() => logCombo(best)}>
                        <Plus size={17} /> Eintragen
                      </button>
                    </div>
                    {hasTarget && (
                      <p className="relative mt-2.5 text-xs text-bg/60 dark:text-cocoa-light">
                        {best.fits
                          ? `Danach noch ${Math.max(0, remaining.kcal - best.kcal)} kcal übrig`
                          : `${best.kcal - remaining.kcal} kcal über deinem Rest-Budget`}
                      </p>
                    )}
                  </section>
                  {alts.length > 0 && (
                    <button
                      className="flex h-11 w-full items-center justify-between rounded-2xl px-1 text-sm font-semibold text-brand"
                      onClick={() => setShowAlts((v) => !v)}
                      aria-expanded={showAlts}
                    >
                      {showAlts ? 'Alternativen ausblenden' : `${alts.length} Alternativen`}
                      <ChevronDown size={16} className={`transition-transform ${showAlts ? 'rotate-180' : ''}`} />
                    </button>
                  )}
                  {showAlts &&
                    alts.map((c, i) => (
                      <button
                        key={i}
                        className="anim-fade flex w-full items-center gap-3 rounded-2xl bg-cream p-3 text-left transition active:scale-[0.99]"
                        onClick={() => logCombo(c)}
                      >
                        <span className="min-w-0 flex-1">
                          {c.tag && (
                            <span className="mb-0.5 inline-block text-[11px] font-semibold uppercase tracking-wide text-cocoa-muted">
                              {c.tag}
                            </span>
                          )}
                          <span className="block text-sm font-semibold leading-snug">
                            {c.items.map((it) => it.name).join(' + ')}
                          </span>
                          <span className="tabular block text-xs text-cocoa-light">
                            {c.kcal} kcal · {c.protein} g Eiweiß{!c.fits && ' · über Budget'}
                          </span>
                        </span>
                        <Plus size={18} className="shrink-0 text-brand" />
                      </button>
                    ))}
                  {!showChainMenu && (
                    <button
                      className="flex h-11 w-full items-center justify-between rounded-2xl px-1 text-sm font-semibold text-cocoa-light"
                      onClick={() => setShowChainMenu(true)}
                    >
                      Selbst von der Karte wählen
                      <ChevronDown size={16} />
                    </button>
                  )}
                </div>
              )
            })()}
          {activeChain && (showChainMenu || !!restItem.trim()) && (
            <ChainMenu
              chain={activeChain}
              query={restItem}
              qty={orderQty}
              onQty={(name, n) => setOrderQty((q) => ({ ...q, [name]: Math.max(0, n) }))}
            />
          )}
          <ErrorNote error={error} />
        </FlowSheet>
      )}

      {/* ----- KI: Foto + optionale Notiz ----- */}
      {addMode === 'photo' && (
        <FoodCamera
          onClose={() => go(null)}
          onCapture={(image, hint) => {
            go(null)
            if (!gate.requirePlus()) return
            setError(null)
            void runAnalysis({ image, hint })
          }}
        />
      )}

      {/* ----- KI: Text beschreiben ----- */}
      {addMode === 'aitext' && (
        <FlowSheet
          title="Beschreiben"
          icon={MessageSquare}
          subtitle={`${MEAL_LABEL[addMeal()]} · Buddy schätzt die Nährwerte`}
          onClose={() => go(null)}
          onBack={() => go('menu')}
          busy={aiBusy}
          footer={
            <PrimaryButton onClick={handleAiText} disabled={aiBusy || !aiText.trim()} busy={aiBusy}>
              <Sparkles size={18} /> Schätzen
            </PrimaryButton>
          }
        >
          <section className="card space-y-3">
            <textarea
              className="input min-h-[112px] resize-none rounded-[16px] text-base leading-snug"
              autoFocus
              rows={3}
              enterKeyHint="done"
              aria-label="Was hast du gegessen?"
              placeholder="Was hast du gegessen? z. B. 2 Eier, 80 g Haferflocken, 1 Banane"
              value={aiText}
              onChange={(e) => setAiText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault()
                  void handleAiText()
                }
              }}
            />
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs text-cocoa-muted">Mengen helfen beim Schätzen</span>
              <MicButton prompt="Was hast du gegessen" onResult={(t) => setAiText((v) => (v ? v + ' ' + t : t))} />
            </div>
          </section>
          <ErrorNote error={error} />
        </FlowSheet>
      )}

      {/* ----- KI: Ergebnis prüfen & übernehmen ----- */}
      {aiResults && (
        <FlowSheet
          title="KI-Schätzung"
          icon={Sparkles}
          onClose={() => {
            setError(null)
            setAiResults(null)
          }}
          busy={saving}
          footer={
            <PrimaryButton onClick={() => addEstimates(aiResults)} disabled={saving} busy={addEntries.isPending}>
              Alle übernehmen
            </PrimaryButton>
          }
        >
          <InfoTip
            className="text-xs text-cocoa-light"
            info="Zum Feinjustieren einzeln übernehmen (+) und danach in der Mahlzeit antippen und bearbeiten."
          >
            Schätzwerte – kurz prüfen
          </InfoTip>
          <GroupList>
            {aiResults.map((it, i) => (
              <GroupRow
                key={i}
                title={it.name}
                subtitle={`${it.amount_g ? `${it.amount_g} g · ` : ''}${it.kcal} kcal · E ${it.protein} / K ${it.carbs} / F ${it.fat}`}
                right={
                  <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-sand text-cocoa">
                    <Plus size={18} strokeWidth={2.5} />
                  </span>
                }
                disabled={saving}
                onClick={() => addEstimate(it)}
              />
            ))}
          </GroupList>
          <ErrorNote error={error} />
        </FlowSheet>
      )}

      {/* ----- KI: Mahlzeit-Analyse ----- */}
      {analysis && (
        <MealAnalysisSheet
          photo={analysis.photo}
          status={analysis.status}
          result={analysis.result}
          resultId={String(analysis.id)}
          error={analysis.error}
          onRetry={() => analysis.source && void runAnalysis(analysis.source)}
          onClose={closeAnalysis}
          onSave={saveAnalysis}
          defaultMeal={addMeal()}
          day={{
            kcalTarget,
            proteinTarget: settings?.protein_target ?? 0,
            carbsTarget: settings?.carbs_target ?? 0,
            fatTarget: settings?.fat_target ?? 0,
            fiberTarget: fiberTarget(settings?.kcal_target ?? 0),
            goal: settings?.goal ?? null,
            eaten: { kcal: totals.kcal, protein: totals.protein },
          }}
        />
      )}

      {/* ----- KI: Kühlschrank-Rezept ----- */}
      {addMode === 'recipe' && (
        <FlowSheet
          title="Rezept"
          icon={ChefHat}
          subtitle="Buddy macht dir ein passendes Rezept"
          onClose={() => go(null)}
          onBack={() => go('menu')}
          busy={aiBusy}
        >
          <SheetSection title="Aus dem Kühlschrank">
            <input
              className={BIG_INPUT}
              placeholder="Worauf hast du Lust? (optional)"
              value={craving}
              onChange={(e) => setCraving(e.target.value)}
            />
            <label
              className={`btn-primary flex w-full cursor-pointer items-center justify-center gap-2 py-3.5 text-base ${
                aiBusy ? 'pointer-events-none opacity-60' : ''
              }`}
            >
              {aiBusy ? <Loader2 size={18} className="animate-spin" /> : <Refrigerator size={18} />}
              {aiBusy ? 'Buddy kocht…' : 'Kühlschrank fotografieren'}
              <input
                type="file"
                accept="image/*"
                capture="environment"
                className="hidden"
                onChange={(e) => handleFridge(e.target.files?.[0])}
              />
            </label>
          </SheetSection>
          <ErrorNote error={error} />
          <SheetSection title="Oder nach Wunsch">
            <div className="flex gap-2">
              <input
                className={BIG_INPUT}
                placeholder="z. B. veganes Frühstück, 40 g Eiweiß"
                value={recipeText}
                onChange={(e) => setRecipeText(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && genRecipeText()}
              />
              <MicButton onResult={(t) => setRecipeText((v) => (v ? v + ' ' + t : t))} />
            </div>
            <button
              className="btn-ghost w-full gap-1.5 py-3 disabled:opacity-50"
              onClick={genRecipeText}
              disabled={aiBusy || !recipeText.trim()}
            >
              <Sparkles size={16} />
              Rezept erstellen
            </button>
          </SheetSection>
        </FlowSheet>
      )}

      {/* ----- Rezept-Ergebnis ----- */}
      {recipe && (
        <FlowSheet
          title={recipe.title}
          icon={ChefHat}
          subtitle={`${recipe.servings} Portion(en)`}
          onClose={() => {
            setError(null)
            setRecipe(null)
          }}
          busy={addRecipe.isPending || saving}
          footer={
            <>
              <PrimaryButton
                onClick={() => logRecipe(recipe)}
                disabled={addRecipe.isPending || saving}
                busy={addEntry.isPending}
              >
                {mealOverride ? `Zu ${MEAL_LABEL[mealOverride]} loggen` : 'Loggen'}
              </PrimaryButton>
              <div className="grid grid-cols-2 gap-2">
                <button
                  className="btn gap-1.5 bg-cream text-cocoa"
                  onClick={() => saveRecipe(recipe, false)}
                  disabled={addRecipe.isPending || saving}
                >
                  <Save size={16} className="text-cocoa-light" />
                  Speichern
                </button>
                <button
                  className="btn gap-1.5 bg-cream text-cocoa"
                  onClick={() => saveRecipe(recipe, true)}
                  disabled={addRecipe.isPending || saving}
                >
                  <Share2 size={16} className="text-cocoa-light" />
                  Teilen
                </button>
              </div>
            </>
          }
        >
          <>
            <NutritionPreview
              title="Pro Portion"
              values={{ ...recipe.nutrition, ...micro(recipe.nutrition) }}
              day={hasTarget ? { target: kcalTarget, eaten: Math.round(totals.kcal) } : null}
            />
            <div>
              <GroupLabel right={recipe.ingredients.length}>Zutaten</GroupLabel>
              <GroupList>
                {recipe.ingredients.map((it, i) => (
                  <div key={i} className="px-4 py-2.5 text-[15px] text-cocoa">
                    {it}
                  </div>
                ))}
              </GroupList>
            </div>
            <div>
              <GroupLabel>Zubereitung</GroupLabel>
              <ol className="space-y-3">
                {recipe.steps.map((st, i) => (
                  <li key={i} className="flex gap-3 text-[15px] leading-relaxed text-cocoa">
                    <span className="tabular mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full bg-cocoa text-xs font-bold text-bg">
                      {i + 1}
                    </span>
                    <span className="min-w-0">{st}</span>
                  </li>
                ))}
              </ol>
            </div>
            <ErrorNote error={error} />
          </>
        </FlowSheet>
      )}

      {/* ----- KI: Essensplan Eingabe ----- */}
      {addMode === 'plan' && (
        <FlowSheet
          title="Tagesplan für heute"
          icon={ClipboardList}
          subtitle={`Ziel: ~${settings?.kcal_target || 2000} kcal · ${settings?.protein_target || 130} g Eiweiß`}
          onClose={() => go(null)}
          onBack={() => go('menu')}
          busy={aiBusy}
          footer={
            <PrimaryButton onClick={genPlan} disabled={aiBusy} busy={aiBusy}>
              {aiBusy ? 'Erstelle…' : 'Plan erstellen'}
            </PrimaryButton>
          }
        >
          <SheetSection title="Wünsche (optional)">
            <div className="flex gap-2">
              <input
                className={BIG_INPUT}
                placeholder="z. B. high protein, kein Schwein, schnell"
                value={planWish}
                onChange={(e) => setPlanWish(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && genPlan()}
              />
              <MicButton onResult={(t) => setPlanWish((v) => (v ? v + ' ' + t : t))} />
            </div>
            <p className="px-1 text-xs text-cocoa-muted">Buddy plant Frühstück bis Snack passend zu deinem Ziel.</p>
          </SheetSection>
          <ErrorNote error={error} />
        </FlowSheet>
      )}

      {/* ----- Essensplan Ergebnis ----- */}
      {planItems && (
        <FlowSheet
          title="Essensplan"
          icon={ClipboardList}
          subtitle={`${planItems.reduce((s, i) => s + i.kcal, 0)} kcal · ${planItems.reduce((s, i) => s + i.protein, 0)} g Eiweiß`}
          onClose={() => {
            setError(null)
            setPlanItems(null)
          }}
          busy={saving}
          footer={
            <PrimaryButton onClick={() => logPlan(planItems)} disabled={saving} busy={addEntries.isPending}>
              Alle loggen
            </PrimaryButton>
          }
        >
          {planNote && <p className="px-1 text-sm text-cocoa-light">{planNote}</p>}
          <GroupList>
            {planItems.map((it, i) => (
              <div key={i} className="flex min-h-[3.5rem] items-center gap-3 px-4 py-2.5">
                <span className="w-[4.5rem] shrink-0 text-[11px] font-semibold uppercase tracking-wide text-cocoa-muted">
                  {MEAL_LABEL[it.meal]}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[15px] font-semibold text-cocoa">{it.name}</span>
                  <span className="tabular block truncate text-xs text-cocoa-light">
                    E {it.protein} / K {it.carbs} / F {it.fat}
                  </span>
                </span>
                <KcalBadge kcal={it.kcal} />
              </div>
            ))}
          </GroupList>
          <ErrorNote error={error} />
        </FlowSheet>
      )}

      {/* ----- Kamera-Scanner ----- */}
      {scanning && <BarcodeScanner onDetected={handleBarcode} onClose={() => setScanning(false)} />}
    </div>
  )
}

type EntryPatch = Partial<Omit<FoodEntry, 'id' | 'user_id' | 'created_at'>>
const NUTRIENTS = ['kcal', 'protein', 'carbs', 'fat', 'fiber', 'sugar', 'sat_fat', 'salt'] as const

/** Eintrag nachträglich ändern: Menge (Nährwerte skalieren mit), Mahlzeit, Name — oder löschen. */
function EditEntrySheet({
  entry,
  onClose,
  onSave,
  onDelete,
  onSaveAsMeal,
}: {
  entry: FoodEntry
  onClose: () => void
  onSave: (patch: EntryPatch) => void
  onDelete: () => void
  /** zusammengesetzter Eintrag → als gespeicherte Mahlzeit sichern */
  onSaveAsMeal?: () => void
}) {
  const parts = partsOf(entry)
  const hasGrams = !!entry.amount_g && entry.amount_g > 0
  const isDrink = fluidOf(entry) > 0
  const unit = hasGrams ? (isDrink ? 'ml' : 'g') : 'Portion'
  const [name, setName] = useState(entry.name)
  const [amount, setAmount] = useState<number>(hasGrams ? Math.round(entry.amount_g!) : 1)
  const [meal, setMeal] = useState<Meal>((entry.meal ?? 'snack') as Meal)

  const factor = amount > 0 ? (hasGrams ? amount / entry.amount_g! : amount) : 1
  const r1 = (v: number) => Math.round(v * 10) / 10
  const kcal = Math.round(entry.kcal * factor)

  // Zusammengesetzter Eintrag: jede Zutat einzeln ändern (Menge, entfernen) – die Summen rechnen sich neu
  const startAmounts = useMemo(() => partAmounts(parts), [parts])
  const [amounts, setAmounts] = useState<(number | null)[]>(startAmounts)
  const curParts = useMemo(() => editParts(parts, amounts), [parts, amounts])
  const totals = useMemo(() => combineParts(entry.name, curParts), [entry.name, curParts])
  const partsChanged = parts.length > 0 && amounts.some((a, i) => a !== startAmounts[i])
  const setPart = (i: number, v: number | null) => setAmounts((l) => l.map((a, k) => (k === i ? v : a)))

  function save() {
    const patch: EntryPatch = { name: name.trim() || entry.name, meal }
    if (parts.length > 0) {
      if (partsChanged && curParts.length > 0) {
        for (const k of NUTRIENTS) patch[k] = totals[k]
        if (totals.amount_g != null) patch.amount_g = totals.amount_g
        patch.parts = curParts
        // Getränk/Vitamine: aus den Teilen, sonst im Verhältnis der Kalorien
        const ratio = entry.kcal > 0 ? totals.kcal / entry.kcal : 1
        const ml = fluidOf(entry)
        if (ml > 0) {
          const next = totals.fluid_ml ?? Math.round(ml * ratio)
          if (entry.fluid_ml != null) patch.fluid_ml = next
          else rememberFluid(entry.id, next)
        }
        if (totals.micros) patch.micros = totals.micros
        else if (entry.micros) patch.micros = scaleMicros(entry.micros, ratio)
      }
      onSave(patch)
      return
    }
    if (factor !== 1) {
      for (const k of NUTRIENTS) patch[k] = k === 'kcal' ? kcal : r1(entry[k] * factor)
      if (hasGrams) patch.amount_g = Math.round(amount)
      if (parts.length) patch.parts = scaleParts(parts, factor)
      // Getränke: Trinkmenge mit anpassen (DB-Spalte oder lokaler Rückfall), Vitamine ebenso
      const ml = fluidOf(entry)
      if (ml > 0) {
        if (entry.fluid_ml != null) patch.fluid_ml = Math.round(ml * factor)
        else rememberFluid(entry.id, ml * factor)
      }
      if (entry.micros) patch.micros = scaleMicros(entry.micros, factor)
    }
    onSave(patch)
  }

  return (
    <PremiumSheet
      title={entry.name}
      subtitle="Eintrag bearbeiten"
      onClose={onClose}
      footer={
        <div className="flex gap-2">
          <button
            className="grid h-[52px] w-[52px] shrink-0 place-items-center rounded-full bg-cream text-cocoa-light transition active:scale-90 active:text-brand"
            onClick={onDelete}
            aria-label="Eintrag löschen"
          >
            <Trash2 size={19} />
          </button>
          <button className="btn-primary flex-1 py-3.5 text-base" onClick={save} disabled={amount <= 0}>
            Speichern
          </button>
        </div>
      }
    >
      <NutritionPreview
        title="Dieser Eintrag"
        values={
          parts.length > 0
            ? totals
            : {
                kcal,
                protein: r1(entry.protein * factor),
                carbs: r1(entry.carbs * factor),
                fat: r1(entry.fat * factor),
                fiber: r1((entry.fiber ?? 0) * factor),
                sugar: r1((entry.sugar ?? 0) * factor),
                sat_fat: r1((entry.sat_fat ?? 0) * factor),
                salt: Math.round((entry.salt ?? 0) * factor * 100) / 100,
              }
        }
      />
      {parts.length === 0 && (
        <AmountPicker
          title={hasGrams ? 'Menge' : 'Portionen'}
          value={amount}
          onChange={setAmount}
          unit={hasGrams ? unit : amount === 1 ? 'Portion' : 'Portionen'}
          isDrink={isDrink}
          portions={!hasGrams}
          presets={hasGrams ? portionPresets(Math.round(entry.amount_g!), isDrink) : [0.5, 1, 1.5, 2]}
          last={hasGrams ? Math.round(entry.amount_g!) : 1}
          lastLabel="Wie vorher"
        />
      )}
      <SheetSection title="Mahlzeit" bare>
        <MealSwitch value={meal} onChange={setMeal} />
      </SheetSection>
      {parts.length > 0 && (
        <SheetSection
          title="Bestandteile"
          right={
            partsChanged ? (
              <button
                className="-my-2 flex h-8 items-center gap-1 text-xs font-semibold text-brand"
                onClick={() => setAmounts(startAmounts)}
              >
                <RotateCcw size={13} /> Zurücksetzen
              </button>
            ) : (
              onSaveAsMeal && (
                <button
                  className="-my-2 flex h-8 items-center gap-1 text-xs font-semibold text-brand"
                  onClick={onSaveAsMeal}
                >
                  <Bookmark size={13} /> Als Mahlzeit speichern
                </button>
              )
            )
          }
          bare
        >
          <GroupList>
            {parts.map((base, k) =>
              amounts[k] == null ? null : (
                <PartAmountRow
                  key={k}
                  part={editParts([base], [amounts[k]])[0] ?? base}
                  grams={base.amount_g != null && base.amount_g > 0}
                  value={amounts[k]!}
                  onChange={(v) => setPart(k, v)}
                  onRemove={curParts.length > 1 ? () => setPart(k, null) : undefined}
                />
              ),
            )}
          </GroupList>
          <div className="mt-2 flex items-center gap-1.5 px-1">
            <span className="mr-1 text-xs text-cocoa-muted">Alles</span>
            {[0.5, 1, 1.5, 2].map((f) => (
              <button
                key={f}
                type="button"
                className="tabular h-9 rounded-[10px] bg-cream px-3 text-[13px] font-semibold text-cocoa transition active:scale-95"
                onClick={() =>
                  setAmounts((l) =>
                    l.map((a, i) =>
                      a == null ? null : parts[i].amount_g ? Math.round(startAmounts[i] * f) : startAmounts[i] * f,
                    ),
                  )
                }
              >
                {f.toLocaleString('de-DE')} ×
              </button>
            ))}
          </div>
        </SheetSection>
      )}
      <SheetSection title="Name">
        <input className={BIG_INPUT} aria-label="Name" value={name} onChange={(e) => setName(e.target.value)} />
      </SheetSection>
    </PremiumSheet>
  )
}

/** Eine Zutat im Bearbeiten-Fenster: Menge mit −/+ oder eintippen, Nährwerte daneben, entfernen. */
function PartAmountRow({
  part,
  grams,
  value,
  onChange,
  onRemove,
}: {
  part: FoodPart
  grams: boolean
  value: number
  onChange: (v: number) => void
  onRemove?: () => void
}) {
  const [text, setText] = useState<string | null>(null)
  const step = (dir: 1 | -1) =>
    onChange(grams ? Math.max(1, stepAmount(value, dir)) : Math.max(0.25, Math.round((value + dir * 0.5) * 4) / 4))
  const shown = grams ? String(Math.round(value)) : value.toLocaleString('de-DE')
  return (
    <div className="flex min-h-[3.5rem] items-center gap-2 px-4 py-2">
      <div className="min-w-0 flex-1">
        <p className="truncate text-[15px] font-semibold">{part.name}</p>
        <p className="tabular text-xs text-cocoa-muted">
          {part.kcal} kcal · {part.protein.toLocaleString('de-DE')} g Eiweiß
        </p>
      </div>
      <div className="flex shrink-0 items-center rounded-[14px] bg-sand p-1">
        <button
          type="button"
          aria-label={`${part.name} weniger`}
          className="grid h-9 w-9 place-items-center rounded-[10px] text-cocoa transition active:bg-cream"
          onClick={() => step(-1)}
        >
          <Minus size={16} />
        </button>
        <label className="flex items-baseline gap-0.5 px-1">
          <input
            className="tabular w-11 bg-transparent text-center text-[15px] font-semibold outline-none"
            inputMode="decimal"
            aria-label={`Menge ${part.name}`}
            value={text ?? shown}
            onFocus={(e) => {
              setText(shown)
              e.currentTarget.select()
            }}
            onChange={(e) => setText(e.target.value)}
            onBlur={() => {
              const n = parseFloat((text ?? '').replace(',', '.'))
              if (Number.isFinite(n) && n > 0) onChange(grams ? Math.round(n) : n)
              setText(null)
            }}
            onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
          />
          <span className="text-xs text-cocoa-muted">{grams ? 'g' : '×'}</span>
        </label>
        <button
          type="button"
          aria-label={`${part.name} mehr`}
          className="grid h-9 w-9 place-items-center rounded-[10px] text-cocoa transition active:bg-cream"
          onClick={() => step(1)}
        >
          <Plus size={16} />
        </button>
      </div>
      {onRemove && (
        <button
          type="button"
          aria-label={`${part.name} entfernen`}
          className="grid h-9 w-9 shrink-0 place-items-center rounded-full text-cocoa-muted transition active:bg-sand active:text-brand"
          onClick={onRemove}
        >
          <X size={16} />
        </button>
      )}
    </div>
  )
}
