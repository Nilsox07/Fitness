import type { CSSProperties } from 'react'
import { fluidOf } from '../../lib/fluid'
import { Bookmark, CalendarPlus, Plus, RotateCcw } from 'lucide-react'
import { useState } from 'react'
import { MEAL_LABEL, type FoodEntry, type Meal } from '../../types'
import { fmtInt } from '../../lib/nutritionHome'
import { type MealCopy, type RecentFood } from '../../lib/recentFoods'
import { haptic } from '../../lib/native'

/**
 * Eine Mahlzeit als ruhige Karte: Titel mit Summe, rundes „+“, Einträge als Liste (Tipp → bearbeiten).
 * Leere Mahlzeit: Schnellauswahl als Chips. Nebenaktionen klein unter der Liste.
 */
export function MealCard({
  meal,
  entries,
  recommended,
  onAdd,
  onEdit,
  onSaveMeal,
  copy,
  onCopy,
  copyBusy,
  onPrep,
  picks,
  onPick,
  style,
}: {
  meal: Meal
  entries: FoodEntry[]
  /** empfohlene kcal (0 = ausblenden) */
  recommended: number
  onAdd: () => void
  onEdit: (e: FoodEntry) => void
  /** „Als Mahlzeit speichern" (nur mit Einträgen sichtbar) */
  onSaveMeal?: () => void
  /** „Wie gestern“: dieselbe Mahlzeit vom letzten Tag (nur wenn heute noch leer) */
  copy?: MealCopy | null
  onCopy?: () => void
  copyBusy?: boolean
  /** Meal Prep: auf weitere Tage eintragen (nur mit Einträgen) */
  onPrep?: () => void
  /** Schnellauswahl (leere Mahlzeit): ein Tipp trägt mit derselben Menge ein */
  picks?: RecentFood[]
  onPick?: (e: FoodEntry) => void
  style?: CSSProperties
}) {
  const kcal = entries.reduce((s, e) => s + e.kcal, 0)
  const protein = entries.reduce((s, e) => s + e.protein, 0)
  const empty = entries.length === 0
  const share = recommended > 0 ? kcal / recommended : 0

  return (
    <section className="card overflow-hidden p-0" style={style}>
      <div className="flex items-center gap-3 py-3 pl-4 pr-3">
        <div className="min-w-0 flex-1">
          <h3 className="text-[17px] font-bold leading-tight tracking-[-0.01em]">{MEAL_LABEL[meal]}</h3>
          <p className="tabular mt-0.5 truncate text-xs text-cocoa-light">
            {empty ? (
              <span className="text-cocoa-muted">
                {recommended > 0 ? `~${fmtInt(recommended)} kcal empfohlen` : 'Noch nichts eingetragen'}
              </span>
            ) : (
              <>
                <span className="font-semibold text-cocoa">{fmtInt(kcal)} kcal</span>
                {` · ${Math.round(protein)} g Eiweiß`}
                {recommended > 0 && <span className="text-cocoa-muted">{` · von ~${fmtInt(recommended)}`}</span>}
              </>
            )}
          </p>
        </div>
        <button
          className="press grid h-11 w-11 shrink-0 place-items-center rounded-full bg-sand text-cocoa"
          onClick={onAdd}
          aria-label={`${MEAL_LABEL[meal]}: Lebensmittel hinzufügen`}
        >
          <Plus size={20} strokeWidth={2.4} />
        </button>
      </div>

      {!empty && recommended > 0 && (
        <div className="mx-4 mb-1 h-1 overflow-hidden rounded-full bg-sand" aria-hidden>
          <div
            className={`anim-grow-x h-full rounded-full ${share > 1.1 ? 'bg-gold' : 'bg-brand'}`}
            style={{ width: `${Math.min(100, share * 100)}%` }}
          />
        </div>
      )}

      {empty ? (
        ((picks?.length ?? 0) > 0 || (copy && onCopy)) && (
          <QuickChips picks={picks ?? []} onPick={onPick} copy={copy} onCopy={onCopy} copyBusy={copyBusy} />
        )
      ) : (
        <>
          <ul className="mt-1">
            {entries.map((e, i) => (
              <li key={e.id} className="anim-rise" style={{ animationDelay: `${Math.min(i, 6) * 35}ms` }}>
                <button
                  className="flex min-h-[48px] w-full items-center gap-3 px-4 py-2 text-left transition-colors active:bg-sand-light"
                  onClick={() => onEdit(e)}
                >
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-[15px] font-medium leading-tight">{e.name}</div>
                    <div className="tabular mt-0.5 truncate text-xs text-cocoa-muted">
                      {fluidOf(e) > 0 ? `${fmtInt(fluidOf(e))} ml · ` : e.amount_g ? `${fmtInt(e.amount_g)} g · ` : ''}E{' '}
                      {Math.round(e.protein)} · K {Math.round(e.carbs)} · F {Math.round(e.fat)}
                    </div>
                  </div>
                  <span className="tabular shrink-0 text-[15px] font-semibold">{fmtInt(e.kcal)}</span>
                </button>
              </li>
            ))}
          </ul>
          {(onSaveMeal || onPrep) && (
            <div className="flex items-center gap-1 border-t border-sand-dark/30 px-2">
              {onSaveMeal && (
                <button
                  className="flex h-11 items-center gap-1.5 rounded-full px-2 text-xs font-semibold text-cocoa-light active:text-cocoa"
                  onClick={onSaveMeal}
                >
                  <Bookmark size={13} />
                  Als Mahlzeit speichern
                </button>
              )}
              {onPrep && (
                <button
                  className="ml-auto flex h-11 items-center gap-1.5 rounded-full px-2 text-xs font-semibold text-cocoa-light active:text-cocoa"
                  onClick={onPrep}
                >
                  <CalendarPlus size={13} />
                  Für weitere Tage
                </button>
              )}
            </div>
          )}
        </>
      )}
    </section>
  )
}

/** Schnellauswahl in der leeren Mahlzeit: zuletzt/oft Gegessenes als Chips, ein Tipp trägt ein. */
function QuickChips({
  picks,
  onPick,
  copy,
  onCopy,
  copyBusy,
}: {
  picks: RecentFood[]
  onPick?: (e: FoodEntry) => void
  copy?: MealCopy | null
  onCopy?: () => void
  copyBusy?: boolean
}) {
  const [added, setAdded] = useState<string | null>(null)
  const chip =
    'press flex h-9 shrink-0 items-center gap-1.5 rounded-full bg-sand pl-3 pr-2.5 text-[13px] font-medium text-cocoa disabled:opacity-50'
  return (
    <div className="flex gap-1.5 overflow-x-auto px-4 pb-3.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
      {copy && onCopy && (
        <button type="button" className={chip} onClick={onCopy} disabled={copyBusy} aria-label={`Wie ${copy.label}`}>
          <RotateCcw size={13} className="text-cocoa-light" />
          <span className="whitespace-nowrap">Wie {copy.label}</span>
          <span className="tabular text-xs text-cocoa-muted">{fmtInt(copy.kcal)}</span>
        </button>
      )}
      {picks.slice(0, 5).map(({ entry: e }) => (
        <button
          key={e.id}
          type="button"
          className={chip}
          aria-label={`${e.name} eintragen`}
          disabled={added === e.id}
          onClick={() => {
            setAdded(e.id)
            void haptic('success')
            onPick?.(e)
          }}
        >
          <span className="max-w-[9.5rem] truncate">{e.name}</span>
          <span className="tabular text-xs text-cocoa-muted">{fmtInt(e.kcal)}</span>
          <Plus size={14} strokeWidth={2.5} className="text-cocoa-light" />
        </button>
      ))}
    </div>
  )
}
