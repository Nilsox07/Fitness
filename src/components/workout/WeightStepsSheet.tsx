import { useState } from 'react'
import { PremiumSheet } from '../ui/PremiumSheet'
import { WeightStepsFields, cleanExerciseInput, exerciseToInput } from '../ExerciseForm'
import { useUpdateExercise } from '../../hooks/useExercises'
import { errText } from '../../lib/errorText'
import type { Exercise } from '../../types'

/**
 * Gewichtsstaffelung der Übung mitten im Training anpassen (Drei-Punkte-Menü): Schrittweite bei freien
 * Gewichten oder die festen Stufen der Maschine. Gilt sofort für die Vorschläge und das Plus/Minus der Sätze.
 */
export function WeightStepsSheet({
  exercise,
  usedWeights,
  onClose,
}: {
  exercise: Exercise
  /** bisher genutzte Gewichte – Vorschlag, falls die Stufen fehlen */
  usedWeights?: number[]
  onClose: () => void
}) {
  const update = useUpdateExercise()
  const [draft, setDraft] = useState({ increment: exercise.increment, weight_steps: exercise.weight_steps })
  const changed = draft.increment !== exercise.increment || draft.weight_steps !== exercise.weight_steps

  function save() {
    if (!changed) return onClose()
    const input = cleanExerciseInput({ ...exerciseToInput(exercise), ...draft })
    update.mutate({ id: exercise.id, ...input }, { onSuccess: onClose })
  }

  return (
    <PremiumSheet
      title="Gewichtsstaffelung"
      subtitle={exercise.name}
      onClose={onClose}
      busy={update.isPending}
      bodyClassName="space-y-3"
      footer={
        <button
          type="button"
          className="btn-primary h-[54px] w-full text-base"
          onClick={save}
          disabled={update.isPending}
        >
          {update.isPending ? 'Speichert …' : changed ? 'Speichern' : 'Fertig'}
        </button>
      }
    >
      <section className="card space-y-2">
        <WeightStepsFields
          form={draft}
          setForm={(patch) => setDraft((d) => ({ ...d, ...patch }))}
          usedWeights={usedWeights}
        />
      </section>
      <p className="px-1 text-xs text-cocoa-muted">Gilt ab sofort für Plus/Minus und die Gewichtsvorschläge.</p>
      {update.error && <p className="px-1 text-sm text-gold">{errText(update.error, 'Speichern fehlgeschlagen')}</p>}
    </PremiumSheet>
  )
}
