import type { CSSProperties } from 'react'
import { fluidOf } from '../../lib/fluid'
import { Bookmark, CalendarCheck, CalendarPlus, Check, ChevronDown, Ellipsis, Plus, RotateCcw } from 'lucide-react'
import { useState } from 'react'
import { MEAL_LABEL, type FoodEntry, type Meal, type PlanMeal } from '../../types'
import { fmtInt } from '../../lib/nutritionHome'
import { type MealCopy, type RecentFood } from '../../lib/recentFoods'
import { haptic } from '../../lib/native'
import { partsOf } from '../../lib/foodParts'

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
  planned,
  onLogPlanned,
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
  /** Aus dem aktiven Wochenplan, noch nicht eingetragen */
  planned?: PlanMeal[]
  onLogPlanned?: (m: PlanMeal) => void
  style?: CSSProperties
}) {
  const kcal = entries.reduce((s, e) => s + e.kcal, 0)
  const protein = entries.reduce((s, e) => s + e.protein, 0)
  const empty = entries.length === 0
  const share = recommended > 0 ? kcal / recommended : 0
  // Nebenaktionen (Speichern, Meal Prep) erst auf „⋯“ – sonst steht derselbe Fuß unter jeder Mahlzeit
  const [more, setMore] = useState(false)
  const hasMore = !empty && Boolean(onSaveMeal || onPrep)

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
        {hasMore && (
          <button
            className={`grid h-11 w-9 shrink-0 place-items-center rounded-full transition ${
              more ? 'text-cocoa' : 'text-cocoa-muted'
            }`}
            onClick={() => setMore((v) => !v)}
            aria-expanded={more}
            aria-label={`${MEAL_LABEL[meal]}: weitere Aktionen`}
          >
            <Ellipsis size={19} />
          </button>
        )}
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

      {planned && planned.length > 0 && onLogPlanned && (
        <PlannedRows planned={planned} onLog={onLogPlanned} first={empty} />
      )}

      {empty ? (
        !planned?.length &&
        ((picks?.length ?? 0) > 0 || (copy && onCopy)) && (
          <QuickChips picks={picks ?? []} onPick={onPick} copy={copy} onCopy={onCopy} copyBusy={copyBusy} />
        )
      ) : (
        <>
          <ul className={`mt-1 ${more ? '' : 'pb-2'}`}>
            {entries.map((e, i) => (
              <li key={e.id} className="anim-rise" style={{ animationDelay: `${Math.min(i, 6) * 35}ms` }}>
                <EntryRow entry={e} onEdit={() => onEdit(e)} />
              </li>
            ))}
          </ul>
          {more && (onSaveMeal || onPrep) && (
            <div className="anim-fade flex items-center gap-1 border-t border-sand-dark/30 px-2">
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

/** Geplant (Wochenplan): gestrichelt, ein Tipp trägt ein. */
function PlannedRows({ planned, onLog, first }: { planned: PlanMeal[]; onLog: (m: PlanMeal) => void; first: boolean }) {
  const [done, setDone] = useState<Set<string>>(new Set())
  return (
    <ul className={`space-y-1.5 px-3 ${first ? 'pb-3' : 'pb-1 pt-1'}`}>
      {planned.map((m) => {
        const on = done.has(m.name)
        return (
          <li key={m.name}>
            <button
              className="press flex w-full items-center gap-3 rounded-[16px] border border-dashed border-sand-dark px-3 py-2 text-left disabled:opacity-50"
              disabled={on}
              onClick={() => {
                setDone((s) => new Set(s).add(m.name))
                void haptic('success')
                onLog(m)
              }}
              aria-label={`${m.name} aus dem Plan eintragen`}
            >
              <CalendarCheck size={16} className="shrink-0 text-cocoa-muted" />
              <span className="min-w-0 flex-1">
                <span className="block text-[11px] font-semibold uppercase tracking-[0.06em] text-cocoa-muted">
                  Geplant
                </span>
                <span className="block truncate text-[14px] font-medium leading-tight">{m.name}</span>
              </span>
              <span className="tabular shrink-0 text-sm text-cocoa-light">{fmtInt(m.kcal)}</span>
              <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-cocoa text-bg">
                {on ? <Check size={15} strokeWidth={3} /> : <Plus size={16} strokeWidth={2.6} />}
              </span>
            </button>
          </li>
        )
      })}
    </ul>
  )
}

/** Ein Eintrag; zusammengesetzte Einträge („Brot mit Wurst“) lassen sich aufklappen. */
function EntryRow({ entry: e, onEdit }: { entry: FoodEntry; onEdit: () => void }) {
  const parts = partsOf(e)
  const [open, setOpen] = useState(false)
  const amount = fluidOf(e) > 0 ? `${fmtInt(fluidOf(e))} ml · ` : e.amount_g ? `${fmtInt(e.amount_g)} g · ` : ''
  return (
    <>
      <div className="flex items-center">
        <button
          className="flex min-h-[48px] min-w-0 flex-1 items-center gap-3 py-2 pl-4 text-left transition-colors active:bg-sand-light"
          onClick={onEdit}
        >
          <div className="min-w-0 flex-1">
            <div className="truncate text-[15px] font-medium leading-tight">{e.name}</div>
            <div className="tabular mt-0.5 truncate text-xs text-cocoa-muted">
              {parts.length > 0 ? `${parts.length} Teile · ` : amount}E {Math.round(e.protein)} · K{' '}
              {Math.round(e.carbs)} · F {Math.round(e.fat)}
            </div>
          </div>
          <span className={`tabular shrink-0 text-[15px] font-semibold ${parts.length ? '' : 'pr-4'}`}>
            {fmtInt(e.kcal)}
          </span>
        </button>
        {parts.length > 0 && (
          <button
            className="grid h-12 w-11 shrink-0 place-items-center text-cocoa-muted"
            onClick={() => setOpen((v) => !v)}
            aria-expanded={open}
            aria-label={open ? 'Bestandteile zuklappen' : 'Bestandteile zeigen'}
          >
            <ChevronDown size={17} className={`transition-transform duration-300 ${open ? 'rotate-180' : ''}`} />
          </button>
        )}
      </div>
      {open && (
        <ul className="anim-fade mx-4 mb-2 space-y-0.5 rounded-[14px] bg-sand-light px-3 py-1.5 dark:bg-sand/40">
          {parts.map((p, k) => (
            <li key={k} className="flex items-center gap-3 py-1.5 text-[13px]">
              <span className="min-w-0 flex-1">
                <span className="block truncate font-medium">{p.name}</span>
                <span className="tabular block truncate text-[11px] text-cocoa-muted">
                  {p.amount_g ? `${fmtInt(p.amount_g)} g · ` : ''}E {Math.round(p.protein)} · K {Math.round(p.carbs)} ·
                  F {Math.round(p.fat)}
                </span>
              </span>
              <span className="tabular shrink-0 font-semibold text-cocoa-light">{fmtInt(p.kcal)}</span>
            </li>
          ))}
        </ul>
      )}
    </>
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
    'press flex h-9 shrink-0 items-center gap-1.5 rounded-[10px] bg-sand pl-3 pr-2.5 text-[13px] font-medium text-cocoa disabled:opacity-50'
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
