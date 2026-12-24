import { useMemo, type ReactNode } from 'react'
import { Dumbbell, History, Plus } from 'lucide-react'
import { PremiumSheet } from '../ui/PremiumSheet'
import { Label } from '../ui/f2'
import { useExercises } from '../../hooks/useExercises'
import { useAllSets, useWorkouts } from '../../hooks/useWorkouts'
import { usePlans } from '../../hooks/usePlans'
import { PLAN_PRESETS, exerciseOrder, suggestPlanName } from '../../lib/planBuilder'
import type { DraftDay } from '../../lib/newPlan'
import { trainingDay } from '../../lib/day'
import { agoLong } from '../exercises/muscle'
import type { Exercise } from '../../types'

/**
 * Fertigen Trainingstag übernehmen: Vorlage, einer der eigenen oder ein vergangenes Training. Angelegt wird hier
 * noch nichts – die Übungen landen im Tag-Editor (`DraftDaySheet`).
 */
export function DayPickSheet({
  exclude = [],
  onPick,
  onClose,
}: {
  /** schon im Plan (IDs) */
  exclude?: readonly string[]
  onPick: (day: DraftDay) => void
  onClose: () => void
}) {
  const { data: exercises } = useExercises()
  const { data: workouts } = useWorkouts()
  const { data: sets } = useAllSets()
  const { data: plans } = usePlans()
  const today = trainingDay()
  const exById = useMemo(() => new Map((exercises ?? []).map((e) => [e.id, e])), [exercises])
  const own = (plans ?? []).filter((p) => !exclude.includes(p.id))

  // Letzte Trainings mit mindestens zwei Übungen – ohne solche, die schon genau so als Trainingstag existieren
  const recent = useMemo(() => {
    if (!workouts || !sets) return []
    const byWorkout = new Map<string, typeof sets>()
    for (const s of sets) {
      const l = byWorkout.get(s.workout_id)
      if (l) l.push(s)
      else byWorkout.set(s.workout_id, [s])
    }
    const seen = new Set((plans ?? []).map((p) => [...p.exercise_ids].sort().join(',')))
    const out: { id: string; date: string; ids: string[]; name: string }[] = []
    for (const w of workouts) {
      const ids = exerciseOrder(byWorkout.get(w.id) ?? []).filter((id) => exById.has(id))
      const key = [...ids].sort().join(',')
      if (ids.length < 2 || seen.has(key)) continue
      seen.add(key)
      const exs = ids.map((id) => exById.get(id)).filter((e): e is Exercise => !!e)
      out.push({ id: w.id, date: w.date, ids, name: suggestPlanName(exs.map((e) => e.muscle_group)) })
      if (out.length >= 3) break
    }
    return out
  }, [workouts, sets, plans, exById])

  return (
    <PremiumSheet title="Fertig übernehmen" subtitle="Danach kannst du alles ändern" onClose={onClose}>
      <section className="space-y-2.5">
        <Label className="px-1">Vorlage mit Übungen</Label>
        <div className="grid grid-cols-2 gap-2.5">
          {PLAN_PRESETS.map((p, i) => (
            <button
              key={p.id}
              type="button"
              onClick={() =>
                onPick({
                  key: `tpl-${p.id}-${Date.now()}`,
                  name: p.name,
                  from: { kind: 'template', exercises: p.template.plans[0].exercises },
                })
              }
              className="press anim-rise min-h-[76px] rounded-[22px] bg-cream p-3.5 text-left"
              style={{ animationDelay: `${i * 35}ms` }}
            >
              <span className="block text-[17px] font-bold tracking-[-0.01em]">{p.name}</span>
              <span className="mt-0.5 block text-xs leading-snug text-cocoa-light">{p.hint}</span>
            </button>
          ))}
        </div>
      </section>

      {own.length > 0 && (
        <section className="space-y-2.5">
          <Label className="px-1">Deine Trainingstage</Label>
          <div className="divide-y divide-sand-dark/40 overflow-hidden rounded-[24px] bg-cream">
            {own.map((p) => (
              <Row
                key={p.id}
                icon={<Dumbbell size={17} />}
                name={p.name}
                sub={exerciseNames(p.exercise_ids, exById)}
                onClick={() => onPick({ key: `own-${p.id}`, name: p.name, from: { kind: 'own', id: p.id } })}
              />
            ))}
          </div>
        </section>
      )}

      {recent.length > 0 && (
        <section className="space-y-2.5">
          <Label className="px-1">Aus einem Training</Label>
          <div className="divide-y divide-sand-dark/40 overflow-hidden rounded-[24px] bg-cream">
            {recent.map((r) => (
              <Row
                key={r.id}
                icon={<History size={17} />}
                name={`${r.name} · ${agoLong(r.date, today)}`}
                sub={exerciseNames(r.ids, exById)}
                onClick={() => onPick({ key: `w-${r.id}`, name: r.name, from: { kind: 'list', ids: r.ids } })}
              />
            ))}
          </div>
        </section>
      )}
    </PremiumSheet>
  )
}

/** Übungsnamen in einer Zeile. */
export function exerciseNames(ids: readonly string[], exById: ReadonlyMap<string, Exercise>): string {
  const names = ids.map((id) => exById.get(id)?.name).filter(Boolean)
  return names.length ? names.join(', ') : 'Noch keine Übungen'
}

function Row({ icon, name, sub, onClick }: { icon: ReactNode; name: string; sub: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex w-full items-center gap-3 px-4 py-3 text-left transition active:bg-sand-light"
    >
      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-sand text-cocoa">{icon}</span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[15px] font-semibold">{name}</span>
        <span className="block truncate text-xs text-cocoa-light">{sub}</span>
      </span>
      <Plus size={17} className="shrink-0 text-cocoa-muted" />
    </button>
  )
}
