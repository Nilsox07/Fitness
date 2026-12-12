import { useMemo, useState } from 'react'
import { ChevronRight, History, Loader2, PenLine, Sparkles, Wand2 } from 'lucide-react'
import { PremiumSheet } from '../ui/PremiumSheet'
import { Label } from '../ui/f2'
import { PlusBadge } from '../premium/PlusBadge'
import { useLibrary } from '../library/useLibrary'
import { useExercises } from '../../hooks/useExercises'
import { useAllSets, useWorkouts } from '../../hooks/useWorkouts'
import { usePlans } from '../../hooks/usePlans'
import { usePlanBuilder, type Built } from '../../hooks/usePlanBuilder'
import { useAiGate } from '../../hooks/usePremium'
import { PLAN_PRESETS, exerciseOrder, suggestPlanName } from '../../lib/planBuilder'
import { estimateMinutes } from '../../lib/home'
import { trainingDay } from '../../lib/day'
import { agoLong } from '../exercises/muscle'
import { errText } from '../../lib/errorText'
import type { Exercise } from '../../types'

/**
 * „Neuer Trainingstag“ in einem Schritt: Vorlage antippen = fertiger Trainingstag, ein vergangenes
 * Training übernehmen oder selbst zusammenstellen (Name → direkt Übungen wählen).
 */
export function NewPlanSheet({
  onClose,
  onCreated,
  onAi,
  onWizard,
}: {
  onClose: () => void
  /** pick = Trainingstag ist leer, Übungsauswahl gleich öffnen */
  onCreated: (planId: string, pick: boolean) => void
  onAi?: () => void
  /** Geführt: Ziel, Tage & Ausdauer abfragen und einen passenden Plan anlegen */
  onWizard?: () => void
}) {
  const { list: library, loading: libLoading, error: libError, retry } = useLibrary()
  const { data: exercises } = useExercises()
  const { data: workouts } = useWorkouts()
  const { data: sets } = useAllSets()
  const { data: plans } = usePlans()
  const builder = usePlanBuilder()
  const gate = useAiGate()
  const [name, setName] = useState('')
  const [err, setErr] = useState<string | null>(null)
  const today = trainingDay()
  const exById = useMemo(() => new Map((exercises ?? []).map((e) => [e.id, e])), [exercises])

  // Letzte Trainings mit mindestens zwei Übungen – ohne solche, die schon genau so als Plan existieren.
  const recent = useMemo(() => {
    if (!workouts || !sets) return []
    const byWorkout = new Map<string, typeof sets>()
    for (const s of sets) byWorkout.set(s.workout_id, [...(byWorkout.get(s.workout_id) ?? []), s])
    const planKeys = new Set((plans ?? []).map((p) => [...p.exercise_ids].sort().join(',')))
    const seen = new Set<string>()
    const out: { id: string; date: string; ids: string[]; name: string; names: string }[] = []
    for (const w of workouts) {
      const ids = exerciseOrder(byWorkout.get(w.id) ?? []).filter((id) => exById.has(id))
      if (ids.length < 2) continue
      const key = [...ids].sort().join(',')
      if (planKeys.has(key) || seen.has(key)) continue
      seen.add(key)
      const exs = ids.map((id) => exById.get(id)).filter((e): e is Exercise => !!e)
      out.push({
        id: w.id,
        date: w.date,
        ids,
        name: suggestPlanName(exs.map((e) => e.muscle_group)),
        names: exs.map((e) => e.name).join(', '),
      })
      if (out.length >= 3) break
    }
    return out
  }, [workouts, sets, plans, exById])

  const busy = builder.busy != null

  async function run(make: () => Promise<Built>, pick = false) {
    if (busy) return
    setErr(null)
    try {
      const { id } = await make()
      onCreated(id, pick)
    } catch (e) {
      setErr(`Hat nicht geklappt: ${errText(e, 'unbekannter Fehler')}`)
    }
  }

  const ownName = name.trim()

  return (
    <PremiumSheet title="Neuer Trainingstag" subtitle="Ein Tipp – und du kannst loslegen" onClose={onClose} busy={busy}>
      <section className="space-y-2.5">
        <Label>Vorlage</Label>
        <div className="grid grid-cols-2 gap-2.5">
          {PLAN_PRESETS.map((p, i) => {
            const n = p.template.plans[0].exercises.length
            const mine = builder.busy === p.id
            return (
              <button
                key={p.id}
                type="button"
                disabled={busy || !library || !builder.ready}
                onClick={() => library && run(() => builder.fromPreset(p, library))}
                className="press anim-rise flex min-h-[104px] flex-col justify-between rounded-[22px] bg-cream p-3.5 text-left disabled:opacity-60"
                style={{ animationDelay: `${i * 35}ms` }}
              >
                <span>
                  <span className="block text-[17px] font-bold tracking-[-0.01em]">{p.name}</span>
                  <span className="mt-0.5 block text-xs leading-snug text-cocoa-light">{p.hint}</span>
                </span>
                <span className="tabular mt-2 flex items-center gap-1.5 text-xs font-semibold text-cocoa">
                  {mine ? (
                    <>
                      <Loader2 size={13} className="animate-spin" /> Lege an…
                    </>
                  ) : (
                    `${n} Übungen · ~${estimateMinutes(n)} min`
                  )}
                </span>
              </button>
            )
          })}
        </div>
        {libLoading && <p className="text-xs text-cocoa-light">Vorlagen laden…</p>}
        {libError && (
          <button className="text-xs font-semibold text-brand" onClick={retry}>
            Vorlagen konnten nicht laden – nochmal versuchen
          </button>
        )}
      </section>

      {recent.length > 0 && (
        <section className="space-y-2.5">
          <Label>Aus einem Training</Label>
          <div className="divide-y divide-sand-dark/40 overflow-hidden rounded-[24px] bg-cream">
            {recent.map((r) => (
              <button
                key={r.id}
                type="button"
                disabled={busy}
                onClick={() => run(() => builder.fromList(r.name, r.ids, r.id))}
                className="flex w-full items-center gap-3 px-4 py-3 text-left transition active:bg-sand-light disabled:opacity-60"
              >
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-sand text-cocoa">
                  {builder.busy === r.id ? <Loader2 size={17} className="animate-spin" /> : <History size={17} />}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-baseline gap-2">
                    <span className="truncate text-[15px] font-semibold">{r.name}</span>
                    <span className="shrink-0 text-xs text-cocoa-muted">{agoLong(r.date, today)}</span>
                  </span>
                  <span className="block truncate text-xs text-cocoa-light">
                    {r.ids.length} Übungen · {r.names}
                  </span>
                </span>
                <ChevronRight size={16} className="shrink-0 text-cocoa-muted" />
              </button>
            ))}
          </div>
        </section>
      )}

      <section className="space-y-2.5">
        <Label>Selbst zusammenstellen</Label>
        <div className="card space-y-3">
          <input
            className="input"
            placeholder="Name, z. B. Brust & Rücken"
            aria-label="Name des Trainingstags"
            value={name}
            onChange={(e) => setName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && ownName) run(() => builder.fromList(ownName, [], 'own'), true)
            }}
          />
          <button
            className="btn-primary h-12 w-full gap-1.5"
            disabled={!ownName || busy}
            onClick={() => run(() => builder.fromList(ownName, [], 'own'), true)}
          >
            {builder.busy === 'own' ? <Loader2 size={16} className="animate-spin" /> : <PenLine size={16} />}
            Weiter zu den Übungen
          </button>
        </div>
      </section>

      {onWizard && (
        <button
          className="flex w-full items-center gap-3 rounded-[24px] bg-cream px-4 py-3.5 text-left transition active:bg-sand-light"
          onClick={onWizard}
          disabled={busy}
        >
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-sand text-cocoa">
            <Wand2 size={17} />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-[15px] font-semibold">Ganze Woche planen lassen</span>
            <span className="block truncate text-xs text-cocoa-light">
              Ziel und Tage wählen – der Plan kommt automatisch
            </span>
          </span>
          <ChevronRight size={16} className="shrink-0 text-cocoa-muted" />
        </button>
      )}

      {onAi && (
        <button
          className="flex w-full items-center gap-3 rounded-[24px] bg-cream px-4 py-3.5 text-left transition active:bg-sand-light"
          onClick={onAi}
          disabled={busy}
        >
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-cocoa text-bg">
            <Sparkles size={17} />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-[15px] font-semibold">Mit KI erstellen</span>
            <span className="block truncate text-xs text-cocoa-light">Wunsch eintippen, Vorschlag übernehmen</span>
          </span>
          {gate.locked && <PlusBadge />}
          <ChevronRight size={16} className="shrink-0 text-cocoa-muted" />
        </button>
      )}

      {err && <p className="text-sm text-red-600 dark:text-red-400">{err}</p>}
    </PremiumSheet>
  )
}
