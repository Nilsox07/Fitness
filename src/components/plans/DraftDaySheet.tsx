import { useMemo, useState } from 'react'
import { LayoutTemplate, Plus } from 'lucide-react'
import { useExercises } from '../../hooks/useExercises'
import { usePlans } from '../../hooks/usePlans'
import { SwapSheet, type SwapTarget } from '../exercises/SwapList'
import { dayItems, itemKey, moveItem, type DraftDay, type DraftItem } from '../../lib/newPlan'
import { PremiumSheet } from '../ui/PremiumSheet'
import { Label } from '../ui/f2'
import { ExerciseThumb } from '../exercises/ExerciseThumbRow'
import { DayPickSheet } from './DayPickSheet'
import { ExercisePicker } from './ExercisePickerSheet'
import { ExerciseSortList } from './ExerciseSortList'

/**
 * Trainingstag selbst zusammenstellen: Name, Übungen, Reihenfolge. Wahlweise mit einer Vorlage, einem eigenen Tag
 * oder einem alten Training als Startpunkt. Gespeichert wird erst beim Aufrufer.
 */
export function DraftDaySheet({
  day,
  isNew = false,
  exclude,
  busy = false,
  error,
  onSave,
  onClose,
}: {
  day: DraftDay
  isNew?: boolean
  /** Trainingstage, die schon im Plan sind */
  exclude?: readonly string[]
  busy?: boolean
  error?: string | null
  onSave: (d: DraftDay) => void
  onClose: () => void
}) {
  const { data: plans } = usePlans()
  const { data: exercises } = useExercises()
  const mine = useMemo(() => exercises ?? [], [exercises])
  const exById = useMemo(() => new Map(mine.map((e) => [e.id, e])), [mine])
  /** Ausgangspunkt – unverändert wird er so übernommen (eigener Tag bleibt derselbe, keine Kopie) */
  const [base, setBase] = useState(day)
  const [name, setName] = useState(isNew ? '' : day.name)
  const [items, setItems] = useState<DraftItem[]>(() => dayItems(day, plans ?? [], mine))
  const [open, setOpen] = useState<null | 'exercises' | 'ready'>(null)
  /** Übung, die gerade getauscht wird */
  const [swap, setSwap] = useState<{ key: string; target: SwapTarget } | null>(null)

  const finalName = name.trim() || base.name
  const ids = items.flatMap((i) => ('id' in i ? [i.id] : []))
  const same =
    finalName === base.name &&
    JSON.stringify(items) === JSON.stringify(dayItems(base, plans ?? [], mine)) &&
    base.from.kind !== 'items'

  function save() {
    onSave(same ? { ...base, key: day.key } : { key: day.key, name: finalName, from: { kind: 'items', items } })
  }

  if (swap)
    return (
      <SwapSheet
        target={swap.target}
        exclude={ids}
        onPick={(id) => {
          setItems((l) => l.map((i) => (itemKey(i) === swap.key ? { id } : i)))
          setSwap(null)
        }}
        onClose={() => setSwap(null)}
      />
    )
  if (open === 'exercises')
    return (
      <ExercisePicker
        selected={ids}
        exercises={mine}
        onAdd={(id) => setItems((l) => (l.some((i) => itemKey(i) === id) ? l : [...l, { id }]))}
        onRemove={(id) => setItems((l) => l.filter((i) => itemKey(i) !== id))}
        onClose={() => setOpen(null)}
      />
    )
  if (open === 'ready')
    return (
      <DayPickSheet
        exclude={exclude}
        onPick={(d) => {
          setBase(d)
          if (!name.trim() || name === base.name) setName(d.name)
          setItems(dayItems(d, plans ?? [], mine))
          setOpen(null)
        }}
        onClose={() => setOpen(null)}
      />
    )

  return (
    <PremiumSheet
      title={isNew ? 'Neues Training' : 'Training'}
      onClose={onClose}
      busy={busy}
      footer={
        <button className="btn-primary h-[54px] w-full text-base" onClick={save} disabled={busy || items.length === 0}>
          {busy
            ? 'Speichere …'
            : items.length === 0
              ? 'Wähle deine Übungen'
              : `Übernehmen · ${items.length} ${items.length === 1 ? 'Übung' : 'Übungen'}`}
        </button>
      }
    >
      {error && <p className="px-1 text-sm text-gold">{error}</p>}
      <div className="card">
        <input
          className="input text-[17px] font-semibold"
          placeholder={isNew ? 'Name, z. B. Push' : base.name}
          aria-label="Name des Trainings"
          value={name}
          maxLength={60}
          onChange={(e) => setName(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
        />
      </div>

      <section className="space-y-2.5">
        {items.length > 0 && (
          <>
            <Label className="px-1">Reihenfolge – am Griff ziehen</Label>
            <ExerciseSortList
              rows={items.map((i) => {
                const ex = 'id' in i ? exById.get(i.id) : null
                const title = 'id' in i ? (ex?.name ?? 'Übung') : i.ex.name
                return {
                  id: itemKey(i),
                  title,
                  sub: ex?.muscle_group,
                  art: (
                    <ExerciseThumb
                      exercise={ex ?? { id: itemKey(i), name: title }}
                      muscle={ex?.muscle_group}
                      className="h-10 w-10"
                    />
                  ),
                }
              })}
              onMove={(from, to) => setItems((l) => moveItem(l, from, to))}
              onRemove={(id) => setItems((l) => l.filter((i) => itemKey(i) !== id))}
              onSwap={(key) => {
                const i = items.find((x) => itemKey(x) === key)!
                const ex = 'id' in i ? exById.get(i.id) : null
                setSwap({
                  key,
                  target:
                    'id' in i
                      ? { id: i.id, name: ex?.name ?? 'Übung', muscle: ex?.muscle_group }
                      : { name: i.ex.name, lib: i.ex.lib },
                })
              }}
            />
          </>
        )}
        <button
          type="button"
          className={`press flex w-full items-center justify-center gap-2 rounded-full font-semibold ${
            items.length ? 'h-[52px] bg-cream text-[15px]' : 'h-[60px] bg-cocoa text-base text-bg'
          }`}
          onClick={() => setOpen('exercises')}
        >
          <Plus size={18} strokeWidth={2.5} /> {items.length ? 'Weitere Übungen' : 'Übungen wählen'}
        </button>
        <button
          type="button"
          className="flex h-11 w-full items-center justify-center gap-2 text-sm font-semibold text-cocoa-light active:opacity-60"
          onClick={() => setOpen('ready')}
        >
          <LayoutTemplate size={16} /> {items.length ? 'Durch Vorlage ersetzen' : 'Oder Vorlage nehmen'}
        </button>
      </section>
      {base.from.kind === 'own' && !same && (
        <p className="px-1 text-xs text-cocoa-light">
          Wird als neues Training gespeichert – dein bisheriges „{base.name}“ bleibt, wie es ist.
        </p>
      )}
    </PremiumSheet>
  )
}
