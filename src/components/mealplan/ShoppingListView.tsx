import { useState } from 'react'
import { Check, ChevronDown, Plus, X } from 'lucide-react'
import type { ShoppingCat } from '../../types'
import { CATEGORY_ICON } from './mealIcons'
import { categoryKind, checkKeys } from './planUtils'
import { stagger } from '../nutrition-home/motion'

const EXTRA_CATEGORY = 'Sonstiges'

/** Einkaufsliste: einklappbare Kategorien, große Abhak-Ziele (Fortschritt steht in der Hauptkarte darüber). */
export function ShoppingListView({
  shopping,
  checked,
  hideDone,
  onToggle,
  onRemove,
  onAdd,
}: {
  shopping: ShoppingCat[]
  checked: Set<string>
  hideDone: boolean
  onToggle: (key: string) => void
  onRemove: (catIdx: number, itemIdx: number) => void
  /** catIdx = -1 → neue Kategorie „Sonstiges" anlegen */
  onAdd: (catIdx: number, category: string, text: string) => void
}) {
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set())

  const hasExtra = shopping.some((c) => c.category === EXTRA_CATEGORY)

  const toggleCollapsed = (id: string) =>
    setCollapsed((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })

  return (
    <div className="space-y-3">
      {shopping.length === 0 && (
        <p className="px-1 text-sm text-cocoa-light">Noch keine Artikel — füge unten welche hinzu.</p>
      )}

      {shopping.map((c, ci) => {
        const id = `${c.category}#${ci}`
        const keys = checkKeys(c)
        const rows = c.items.map((name, ii) => ({ name, ii, key: keys[ii], done: checked.has(keys[ii]) }))
        // offene zuerst, erledigte (stabil) nach unten
        const sorted = [...rows.filter((r) => !r.done), ...rows.filter((r) => r.done)]
        const visible = hideDone ? sorted.filter((r) => !r.done) : sorted
        const catDone = rows.filter((r) => r.done).length
        const allDone = rows.length > 0 && catDone === rows.length
        const isCollapsed = collapsed.has(id)
        const Icon = CATEGORY_ICON[categoryKind(c.category)]

        return (
          <section key={id} className="card overflow-hidden p-0" style={stagger(ci + 1, 40)}>
            <button
              className="flex w-full items-center gap-3 p-3 pl-4 text-left"
              onClick={() => toggleCollapsed(id)}
              aria-expanded={!isCollapsed}
            >
              <span
                className={`grid h-10 w-10 shrink-0 place-items-center rounded-[14px] transition-colors duration-200 ${
                  allDone ? 'bg-success text-on-brand' : 'bg-sand text-cocoa'
                }`}
              >
                {allDone ? <Check size={20} strokeWidth={2.5} /> : <Icon size={20} />}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate font-semibold leading-tight">{c.category}</span>
                <span className="tabular mt-0.5 block text-xs text-cocoa-light">
                  {allDone ? 'Alles erledigt' : `${catDone} / ${rows.length} erledigt`}
                </span>
              </span>
              <ChevronDown
                size={18}
                className={`shrink-0 text-cocoa-muted transition-transform duration-200 ${isCollapsed ? '-rotate-90' : ''}`}
              />
            </button>

            {!isCollapsed && (
              <ul className="anim-fade divide-y divide-sand-dark/30 border-t border-sand-dark/30">
                {visible.map((r) => (
                  <li key={r.key} className="flex items-center">
                    <button
                      className="flex min-h-[3rem] min-w-0 flex-1 items-center gap-3 py-2 pl-4 pr-2 text-left"
                      onClick={() => onToggle(r.key)}
                      role="checkbox"
                      aria-checked={r.done}
                    >
                      <span
                        className={`grid h-7 w-7 shrink-0 place-items-center rounded-full transition-colors duration-200 ${
                          r.done
                            ? 'anim-check bg-success text-on-brand'
                            : 'text-transparent ring-2 ring-inset ring-sand-dark'
                        }`}
                      >
                        <Check size={15} strokeWidth={3} />
                      </span>
                      <span
                        className={`min-w-0 flex-1 text-sm transition-colors duration-200 ${
                          r.done ? 'text-cocoa-muted line-through' : 'text-cocoa'
                        }`}
                      >
                        {r.name}
                      </span>
                    </button>
                    <button
                      className="mr-2 grid h-9 w-9 shrink-0 place-items-center rounded-full text-cocoa-muted transition hover:text-red-500 active:scale-90"
                      aria-label={`${r.name} entfernen`}
                      onClick={() => onRemove(ci, r.ii)}
                    >
                      <X size={15} />
                    </button>
                  </li>
                ))}
                <li>
                  <AddRow onAdd={(t) => onAdd(ci, c.category, t)} />
                </li>
              </ul>
            )}
          </section>
        )
      })}

      {/* freie Artikel ohne passende Kategorie */}
      {!hasExtra && (
        <section className="card p-0" style={stagger(shopping.length + 1, 40)}>
          <AddRow placeholder="Weiterer Artikel…" onAdd={(t) => onAdd(-1, EXTRA_CATEGORY, t)} />
        </section>
      )}
    </div>
  )
}

function AddRow({
  onAdd,
  placeholder = 'Artikel hinzufügen…',
}: {
  onAdd: (text: string) => void
  placeholder?: string
}) {
  const [text, setText] = useState('')
  const submit = () => {
    const t = text.trim()
    if (!t) return
    onAdd(t)
    setText('')
  }
  return (
    <div className="flex min-h-[3rem] items-center gap-3 py-1.5 pl-4 pr-2">
      <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-sand text-cocoa-light">
        <Plus size={15} strokeWidth={2.5} />
      </span>
      <input
        className="min-w-0 flex-1 bg-transparent py-1.5 text-sm text-cocoa outline-none placeholder:text-cocoa-muted"
        placeholder={placeholder}
        value={text}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => e.key === 'Enter' && submit()}
        enterKeyHint="done"
        aria-label={placeholder}
      />
      {text.trim() && (
        <button
          className="anim-fade h-9 shrink-0 rounded-[10px] bg-cocoa px-3.5 text-xs font-semibold text-bg transition active:scale-95"
          onClick={submit}
        >
          Hinzufügen
        </button>
      )}
    </div>
  )
}
