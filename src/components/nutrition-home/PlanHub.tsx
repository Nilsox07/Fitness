import { useNavigate } from 'react-router-dom'
import { BookOpen, CalendarDays, ChevronRight, ShoppingBasket, type LucideIcon } from 'lucide-react'
import { useActivePlan } from '../../hooks/useActivePlan'
import { useShoppingExtras } from '../../hooks/useShoppingExtras'
import { useFavoriteRecipes } from '../../hooks/useFavoriteRecipes'
import { planDayIndex } from '../../lib/activePlan'
import { RECIPE_CATALOG } from '../../lib/recipeCatalog'
import { localDate } from '../../lib/day'
import { fmtInt } from '../../lib/nutritionHome'
import { MEAL_LABEL, MEALS } from '../../types'
import { BigNum, Label } from '../ui/f2'
import { DatedCard } from '../mealplan/DatedCard'
import { stagger } from './motion'

/**
 * Ernährung › Planen: Wochenplan, Einkauf und Rezepte an einem Ort (statt verstreuter Links).
 * Oben der Plan für heute, darunter Einkauf und Rezepte als große Kacheln.
 */
export function PlanHub() {
  const navigate = useNavigate()
  const { plan } = useActivePlan()
  const extras = useShoppingExtras()
  const favs = useFavoriteRecipes()
  const today = localDate()

  const i = plan ? planDayIndex(plan, today) : -1
  const todayMeals = [
    ...(plan && i >= 0 ? plan.days[i].meals : []),
    ...(plan?.dated ?? []).filter((d) => d.date === today).map((d) => d.item),
  ].sort((a, b) => MEALS.indexOf(a.meal) - MEALS.indexOf(b.meal))
  const todayKcal = todayMeals.reduce((s, m) => s + m.kcal, 0)
  const hasWeek = !!plan && plan.days.length > 0
  const planItems = (plan?.shopping ?? []).reduce((s, c) => s + c.items.length, 0)
  const openExtras = extras.filter((x) => !x.done).length

  return (
    <div className="space-y-3">
      <button
        className="hero press relative block w-full overflow-hidden bg-cocoa p-5 text-left text-bg shadow-[0_18px_40px_-20px_rgb(0_0_0/0.5)] dark:bg-sand-light dark:text-cocoa dark:shadow-none"
        onClick={() => navigate('/shopping?view=plan')}
        style={stagger(1)}
      >
        <p className="text-[13px] font-medium text-bg/60 dark:text-cocoa-light">
          {hasWeek ? plan!.name : 'Wochenplan'}
        </p>
        {todayMeals.length > 0 ? (
          <>
            <div className="mt-1 flex items-end justify-between gap-3">
              <h2 className="text-[28px] font-bold leading-tight tracking-[-0.03em]">Heute geplant</h2>
              <BigNum value={fmtInt(todayKcal)} unit="kcal" size="md" />
            </div>
            <ul className="mt-3 space-y-1.5">
              {todayMeals.slice(0, 4).map((m, k) => (
                <li key={k} className="flex items-baseline gap-3 text-[15px]">
                  <span className="w-16 shrink-0 text-xs text-bg/55 dark:text-cocoa-light">{MEAL_LABEL[m.meal]}</span>
                  <span className="min-w-0 flex-1 truncate font-medium">{m.name}</span>
                </li>
              ))}
            </ul>
          </>
        ) : (
          <>
            <h2 className="mt-1 text-[28px] font-bold leading-tight tracking-[-0.03em]">
              {hasWeek ? 'Heute nichts geplant' : 'Woche planen'}
            </h2>
            <p className="mt-1 text-sm text-bg/60 dark:text-cocoa-light">
              {hasWeek ? 'Plan ansehen oder anpassen' : 'Passend zu deinem Ziel – mit Einkaufsliste'}
            </p>
          </>
        )}
        <span className="mt-4 flex h-12 items-center justify-center gap-1 rounded-full bg-bg/[0.12] text-[15px] font-semibold dark:bg-white/10">
          {hasWeek ? 'Wochenplan öffnen' : 'Plan erstellen'} <ChevronRight size={17} />
        </span>
      </button>

      <div className="grid grid-cols-2 gap-3" style={stagger(2)}>
        <HubTile
          Icon={ShoppingBasket}
          label="Einkauf"
          value={planItems + openExtras > 0 ? String(planItems + openExtras) : '–'}
          sub={planItems + openExtras > 0 ? 'Artikel auf der Liste' : 'Liste ist leer'}
          onClick={() => navigate('/shopping?view=shopping')}
        />
        <HubTile
          Icon={BookOpen}
          label="Rezepte"
          value={String(favs.ids.length > 0 ? favs.ids.length : RECIPE_CATALOG.length)}
          sub={favs.ids.length > 0 ? 'Lieblingsrezepte' : 'Rezepte zum Nachkochen'}
          onClick={() => navigate('/recipes')}
        />
      </div>

      <div style={stagger(3)}>
        <DatedCard />
      </div>

      <button
        className="press flex w-full items-center gap-3 rounded-[24px] bg-cream px-4 py-3.5 text-left"
        onClick={() => navigate('/recipes')}
        style={stagger(4)}
      >
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-[12px] bg-sand text-cocoa">
          <CalendarDays size={18} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-[15px] font-semibold">Rezept einplanen</span>
          <span className="block truncate text-xs text-cocoa-light">Rezept öffnen › Kalender-Knopf › Tag wählen</span>
        </span>
        <ChevronRight size={16} className="shrink-0 text-cocoa-muted" />
      </button>
    </div>
  )
}

function HubTile({
  Icon,
  label,
  value,
  sub,
  onClick,
}: {
  Icon: LucideIcon
  label: string
  value: string
  sub: string
  onClick: () => void
}) {
  return (
    <button className="card press flex min-h-[8.5rem] flex-col justify-between text-left" onClick={onClick}>
      <span className="flex w-full items-center justify-between">
        <Label>{label}</Label>
        <Icon size={17} className="text-cocoa-muted" />
      </span>
      <span>
        <BigNum value={value} size="md" />
        <span className="mt-1 block truncate text-xs text-cocoa-light">{sub}</span>
      </span>
    </button>
  )
}
