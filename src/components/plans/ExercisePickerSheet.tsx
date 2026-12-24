import { useMemo, useRef, useState } from 'react'
import { Plus, Search } from 'lucide-react'
import { nextExercisePosition, useAddPlanExercise, useRemovePlanExercise } from '../../hooks/usePlans'
import { useCreateExercise } from '../../hooks/useExercises'
import { useLastTimes } from '../../hooks/useLastTimes'
import { errText } from '../../lib/errorText'
import { splitByHistory } from '../../lib/exerciseHistory'
import { EMPTY_EXERCISE } from '../ExerciseForm'
import { MUSCLE_GROUPS, type Exercise, type MuscleGroup, type PlanWithExercises } from '../../types'
import { Sheet } from '../workout/Sheet'
import { Label } from '../ui/f2'
import { MuscleAvatar } from '../exercises/MuscleBits'
import { ExerciseAnimation } from '../library/ExerciseAnimation'
import { figureForExercise, figureForLibraryId } from '../../lib/figure/catalog'
import { LibraryResults } from '../library/LibraryResults'
import { LibrarySheet } from '../library/LibrarySheet'
import { useLibrary, useLibraryLinks } from '../library/useLibrary'

/** Übungen eines gespeicherten Trainingstags wählen (sofort gespeichert). */
export function ExercisePickerSheet({
  plan,
  exercises,
  onClose,
}: {
  plan: PlanWithExercises
  exercises: Exercise[]
  onClose: () => void
}) {
  const addEx = useAddPlanExercise()
  const removeEx = useRemovePlanExercise()
  // Positionen fortlaufend vergeben, auch wenn mehrere Übungen schnell hintereinander kommen.
  const nextPos = useRef(nextExercisePosition(plan))
  return (
    <ExercisePicker
      selected={plan.exercise_ids}
      exercises={exercises}
      onAdd={async (id) => {
        const position = Math.max(nextPos.current, nextExercisePosition(plan))
        nextPos.current = position + 1
        await addEx.mutateAsync({ plan_id: plan.id, exercise_id: id, position })
      }}
      onRemove={(id) => removeEx.mutateAsync({ plan_id: plan.id, exercise_id: id })}
      onClose={onClose}
    />
  )
}

/**
 * Übungen auswählen: antippen = dazu, nochmal = weg; die Zahl zeigt den Platz in der Reihenfolge. Darunter Treffer
 * aus der Bibliothek, und was es nirgends gibt, legt man mit Name und Muskel gleich selbst an.
 */
export function ExercisePicker({
  selected,
  exercises,
  onAdd,
  onRemove,
  onClose,
  single = false,
  title = 'Übungen wählen',
  subtitle = 'In der Reihenfolge antippen',
}: {
  /** gewählte Übungen in Reihenfolge */
  selected: readonly string[]
  exercises: Exercise[]
  onAdd: (id: string) => unknown
  onRemove: (id: string) => unknown
  onClose: () => void
  /** genau eine wählen (Tauschen): schon Gewähltes ist gesperrt, kein „Fertig“ */
  single?: boolean
  title?: string
  subtitle?: string
}) {
  const createEx = useCreateExercise()
  const [query, setQuery] = useState('')
  const [group, setGroup] = useState<string | null>(null)
  const [pending, setPending] = useState<Set<string>>(new Set())
  const [libOpen, setLibOpen] = useState(false)
  const [creating, setCreating] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  const { list: library } = useLibrary()
  const { byExercise } = useLibraryLinks(exercises, library)
  // Figur über die Verknüpfung, sonst über den Namen (keine Fotos mehr).
  const figOf = (ex: Exercise) => figureForLibraryId(byExercise.get(ex.id)?.id) ?? figureForExercise(ex)

  const groups = useMemo(() => MUSCLE_GROUPS.filter((g) => exercises.some((e) => e.muscle_group === g)), [exercises])

  const { last, line } = useLastTimes()
  const { done, fresh } = useMemo(() => {
    const q = query.trim().toLowerCase()
    return splitByHistory(
      exercises.filter((e) => (!group || e.muscle_group === group) && (!q || e.name.toLowerCase().includes(q))),
      last,
    )
  }, [exercises, query, group, last])
  const wanted = query.trim()
  const exists = exercises.some((e) => e.name.trim().toLowerCase() === wanted.toLowerCase())

  async function run(id: string, fn: () => unknown) {
    if (pending.has(id)) return
    setErr(null)
    setPending((p) => new Set(p).add(id))
    try {
      await fn()
    } catch (e) {
      setErr(`Hat nicht geklappt: ${errText(e, 'unbekannter Fehler')}`)
    } finally {
      setPending((p) => {
        const next = new Set(p)
        next.delete(id)
        return next
      })
    }
  }
  const addToPlan = (id: string) => !selected.includes(id) && run(id, () => onAdd(id))
  const toggle = (ex: Exercise) => run(ex.id, () => (selected.includes(ex.id) ? onRemove(ex.id) : onAdd(ex.id)))
  const createOwn = (muscle: MuscleGroup) =>
    run('new', async () => {
      const ex = await createEx.mutateAsync({ ...EMPTY_EXERCISE, name: wanted.slice(0, 60), muscle_group: muscle })
      await onAdd(ex.id)
      setCreating(false)
      setQuery('')
    })

  const chip = (active: boolean) =>
    `h-9 shrink-0 rounded-[10px] px-3.5 text-[13px] font-semibold transition-colors ${
      active ? 'bg-cocoa text-bg' : 'bg-sand text-cocoa-light'
    }`

  const inPlanCount = selected.length

  if (libOpen) {
    return (
      <LibrarySheet
        onClose={() => setLibOpen(false)}
        onAdded={(ex) => {
          setLibOpen(false)
          addToPlan(ex.id)
        }}
        existingAction={{
          label: 'Zum Plan hinzufügen',
          run: (ex) => {
            setLibOpen(false)
            addToPlan(ex.id)
          },
        }}
      />
    )
  }

  const rows = (list: Exercise[]) => (
    <ul className="divide-y divide-sand-dark/40 overflow-hidden rounded-[20px] bg-sand-light">
      {list.map((ex) => {
        const place = selected.indexOf(ex.id) + 1
        const inPlan = place > 0
        const busy = pending.has(ex.id)
        return (
          <li key={ex.id}>
            <button
              className="flex min-h-[3.25rem] w-full items-center gap-3 px-3 py-2 text-left transition-colors active:bg-sand disabled:opacity-60"
              onClick={() => toggle(ex)}
              disabled={busy || (single && inPlan)}
              aria-pressed={inPlan}
            >
              {figOf(ex) ? (
                <ExerciseAnimation figure={figOf(ex)} alt="" still className="h-9 w-9 shrink-0 rounded-xl" />
              ) : (
                <MuscleAvatar muscle={ex.muscle_group} size={36} />
              )}
              <div className="min-w-0 flex-1">
                <div className="truncate text-[15px] font-semibold">{ex.name}</div>
                <div className="tabular truncate text-xs text-cocoa-light">
                  {ex.muscle_group}
                  {last.has(ex.id) && ` · ${line(ex.id)}`}
                </div>
              </div>
              {inPlan ? (
                <span
                  key="on"
                  className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-cocoa text-sm font-bold text-bg"
                  style={{ animation: 'check-pop .28s ease-out backwards' }}
                  aria-label={`Platz ${place}`}
                >
                  {place}
                </span>
              ) : (
                <span
                  key="off"
                  className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-cream text-cocoa ring-1 ring-sand-dark"
                  aria-label="hinzufügen"
                >
                  <Plus size={15} strokeWidth={2.5} />
                </span>
              )}
            </button>
          </li>
        )
      })}
    </ul>
  )

  return (
    <Sheet
      title={title}
      subtitle={subtitle}
      onClose={onClose}
      footer={
        single ? undefined : (
          <button className="btn-primary h-[54px] w-full text-base" onClick={onClose}>
            Fertig{inPlanCount > 0 && <span className="tabular ml-1 opacity-80">· {inPlanCount} gewählt</span>}
          </button>
        )
      }
    >
      <div className="relative">
        <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-cocoa-muted" />
        <input
          className="input pl-9"
          type="search"
          placeholder="Übung suchen"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </div>
      <div className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        <button className={chip(group === null)} onClick={() => setGroup(null)}>
          Alle
        </button>
        {groups.map((g) => (
          <button key={g} className={chip(group === g)} onClick={() => setGroup(g)}>
            {g}
          </button>
        ))}
      </div>

      {done.length + fresh.length > 0 ? (
        <>
          {done.length > 0 && (
            <section className="space-y-1.5">
              <Label className="px-1">Schon gemacht</Label>
              {rows(done)}
            </section>
          )}
          {fresh.length > 0 && (
            <section className="space-y-1.5">
              <Label className="px-1">Noch nie gemacht</Label>
              {rows(fresh)}
            </section>
          )}
        </>
      ) : (
        <p className="py-3 text-center text-sm text-cocoa-muted">
          {exercises.length ? 'Keine eigene Übung gefunden.' : 'Such eine Übung oder wähle einen Muskel aus.'}
        </p>
      )}

      <LibraryResults
        query={query}
        muscle={group}
        tone="sand"
        onPicked={(ex) => addToPlan(ex.id)}
        onBrowseAll={() => setLibOpen(true)}
      />

      {/* Eigene Übung, die es nirgends gibt */}
      {wanted.length >= 2 && !exists && (
        <div className="overflow-hidden rounded-[20px] bg-sand-light">
          <button
            type="button"
            aria-expanded={creating}
            onClick={() => setCreating((v) => !v)}
            className="flex min-h-[3.25rem] w-full items-center gap-3 px-3 py-2 text-left"
          >
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-cocoa text-bg">
              <Plus size={17} strokeWidth={2.5} />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[15px] font-semibold">„{wanted}“ selbst anlegen</span>
              <span className="block text-xs text-cocoa-light">Als eigene Übung</span>
            </span>
          </button>
          {creating && (
            <div className="px-3 pb-3">
              <p className="mb-2 text-xs font-medium text-cocoa-light">Welcher Muskel?</p>
              <div className="flex flex-wrap gap-1.5">
                {MUSCLE_GROUPS.map((g) => (
                  <button
                    key={g}
                    type="button"
                    disabled={pending.has('new')}
                    onClick={() => createOwn(g)}
                    className="press h-9 rounded-[10px] bg-cream px-3 text-[13px] font-semibold disabled:opacity-50"
                  >
                    {g}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
      {err && <p className="text-sm text-gold">{err}</p>}
    </Sheet>
  )
}
