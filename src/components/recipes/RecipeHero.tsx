import { useState, type CSSProperties, type ReactNode } from 'react'
import { Check, ChevronRight, Link2, Plus } from 'lucide-react'
import { BigNum } from '../ui/f2'
import { PlusBadge } from '../premium/PlusBadge'
import { MEAL_LABEL, type Meal, type SavedRecipe } from '../../types'
import { fmtInt } from '../../lib/nutritionHome'
import { recipeIcon } from './recipeUtils'

const HERO = 'hero relative overflow-hidden bg-cocoa p-5 text-bg dark:bg-sand-light dark:text-cocoa'
const SUB = 'text-bg/60 dark:text-cocoa-light'
const SOFT = 'bg-bg/[0.12] dark:bg-white/10'

/**
 * Hauptkarte auf „Rezepte“: der beste Vorschlag für jetzt (passt zu Rest-kcal, Ziel und Ernährungsweise).
 * „Ansehen“ öffnet das Rezept, „+“ trägt 1 Portion zur aktuellen Mahlzeit ein.
 */
export function RecipeHero({
  recipe,
  meal,
  reason,
  minutes,
  footnote,
  onOpen,
  onQuickLog,
  style,
}: {
  recipe: Pick<SavedRecipe, 'title' | 'ingredients' | 'kcal' | 'protein' | 'carbs'>
  meal: Meal
  /** Warum gerade dieses Rezept (eine Zeile) */
  reason?: string
  minutes?: number
  /** Kleiner Kontext unten, z. B. „Noch 950 kcal heute · Ausgewogen“ */
  footnote?: ReactNode
  onOpen: () => void
  /** 1 Portion eintragen; resolved = gespeichert */
  onQuickLog: () => Promise<unknown>
  style?: CSSProperties
}) {
  const [state, setState] = useState<'idle' | 'busy' | 'done'>('idle')
  const Icon = recipeIcon(recipe.title, recipe.ingredients)

  async function quickLog() {
    if (state !== 'idle') return
    setState('busy')
    try {
      await onQuickLog()
      setState('done')
      setTimeout(() => setState('idle'), 1500)
    } catch {
      setState('idle')
    }
  }

  return (
    <section className={HERO} style={style}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className={`text-[12px] font-semibold uppercase tracking-[0.06em] ${SUB}`}>
            Für dich jetzt · {MEAL_LABEL[meal]}
          </p>
          <h2 className="mt-1.5 line-clamp-2 text-[26px] font-bold leading-tight tracking-[-0.03em]">{recipe.title}</h2>
        </div>
        <span className={`grid h-14 w-14 shrink-0 place-items-center rounded-[18px] ${SOFT}`} aria-hidden>
          <Icon size={26} strokeWidth={1.6} />
        </span>
      </div>
      {reason && (
        <p className={`mt-2 flex items-center gap-1.5 text-sm ${SUB}`}>
          <Check size={14} strokeWidth={3} className="shrink-0 text-brand" />
          <span className="truncate">{reason}</span>
        </p>
      )}

      <div className="mt-4 grid grid-cols-3 gap-3">
        <Stat value={fmtInt(recipe.kcal)} unit="kcal" label="pro Portion" />
        <Stat value={Math.round(recipe.protein)} unit="g" label="Eiweiß" />
        {minutes ? (
          <Stat value={minutes} unit="Min" label="Zubereitung" />
        ) : (
          <Stat value={Math.round(recipe.carbs)} unit="g" label="Kohlenhydrate" />
        )}
      </div>

      <div className="mt-5 flex gap-2">
        <button
          className="press flex h-12 min-w-0 flex-1 items-center justify-center gap-1 rounded-full bg-bg text-[15px] font-semibold text-cocoa dark:bg-cocoa dark:text-bg"
          onClick={onOpen}
        >
          Rezept ansehen <ChevronRight size={17} />
        </button>
        <button
          className={`press grid h-12 w-12 shrink-0 place-items-center rounded-full transition ${
            state === 'done' ? 'bg-success text-on-brand' : SOFT
          }`}
          onClick={quickLog}
          disabled={state === 'busy'}
          aria-label={`1 Portion „${recipe.title}“ zum ${MEAL_LABEL[meal]} eintragen`}
        >
          {state === 'done' ? (
            <Check size={18} strokeWidth={3} className="anim-check" />
          ) : (
            <Plus size={19} strokeWidth={2.6} />
          )}
        </button>
      </div>
      {footnote && <p className="mt-3 truncate text-xs text-bg/50 dark:text-cocoa-muted">{footnote}</p>}
    </section>
  )
}

function Stat({ value, unit, label }: { value: ReactNode; unit: string; label: string }) {
  return (
    <div className="min-w-0">
      <BigNum value={value} unit={unit} size="sm" />
      <p className={`mt-1 truncate text-xs ${SUB}`}>{label}</p>
    </div>
  )
}

/** Hauptkarte unter „Meine Rezepte“, wenn (noch) kein Vorschlag passt: Anzahl + neues Rezept. */
export function MyRecipesHero({
  count,
  favorites,
  friends,
  onCreate,
  style,
}: {
  count: number
  favorites: number
  friends: number
  onCreate: () => void
  style?: CSSProperties
}) {
  const sub = [
    favorites > 0 && `${favorites} ${favorites === 1 ? 'Favorit' : 'Favoriten'}`,
    friends > 0 && `${friends} von Freunden`,
  ]
    .filter(Boolean)
    .join(' · ')
  return (
    <section className={HERO} style={style}>
      <p className={`text-[12px] font-semibold uppercase tracking-[0.06em] ${SUB}`}>Meine Rezepte</p>
      <BigNum className="mt-2" value={count} unit={count === 1 ? 'eigenes Rezept' : 'eigene Rezepte'} size="xl" />
      {sub && <p className={`mt-2 text-sm ${SUB}`}>{sub}</p>}
      <button
        className={`press mt-5 flex h-12 w-full items-center justify-center gap-1.5 rounded-full text-[15px] font-semibold ${SOFT}`}
        onClick={onCreate}
      >
        <Plus size={17} strokeWidth={2.6} /> Neues Rezept
      </button>
    </section>
  )
}

/** Dunkle Kachel unten: Rezept per Link von TikTok, Insta & Co. übernehmen (selten gebraucht). */
export function ImportTile({
  locked,
  onClick,
  style,
}: {
  locked: boolean
  onClick: () => void
  style?: CSSProperties
}) {
  return (
    <button
      className="ink press flex w-full items-center gap-3 rounded-[24px] bg-cocoa p-4 text-left text-bg dark:text-cocoa"
      onClick={onClick}
      style={style}
    >
      <span className={`grid h-11 w-11 shrink-0 place-items-center rounded-[14px] ${SOFT}`}>
        <Link2 size={20} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[15px] font-semibold">Rezept von TikTok, Insta & Co.</span>
        <span className="block truncate text-xs opacity-60">Link einfügen oder direkt an die App teilen</span>
      </span>
      {locked && <PlusBadge />}
      <ChevronRight size={17} className="shrink-0 opacity-60" />
    </button>
  )
}
