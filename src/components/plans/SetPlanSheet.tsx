import { useState, type ReactNode } from 'react'
import {
  ArrowDown,
  ChevronRight,
  Dumbbell,
  Flame,
  Link2,
  Minus,
  Plus,
  RefreshCw,
  RotateCcw,
  X,
  Zap,
} from 'lucide-react'
import { PremiumSheet } from '../ui/PremiumSheet'
import { Label } from '../ui/f2'
import { Toggle } from '../profile/ui'
import { ExerciseThumb } from '../exercises/ExerciseThumbRow'
import { usePlanContent } from '../../hooks/usePlanContent'
import { SwapSheet } from '../exercises/SwapList'
import { useSetPlans } from '../../hooks/useSetPlans'
import { MAX_DROP, MAX_WARMUP, MAX_WORKING, plannedPartner, setPlanTypes, type SetPlan } from '../../lib/setPlan'
import { repTargetLabel } from '../../lib/trainingDetail'
import type { Exercise, PlanWithExercises, SetType } from '../../types'

/** Sätze als kleine Blöcke: Aufwärmen blass, Arbeitssätze voll, Dropsätze halb hoch im Akzent. */
export function SetStrip({ types, onDark = false }: { types: readonly SetType[]; onDark?: boolean }) {
  const h = onDark
    ? { warmup: 'h-6', working: 'h-11', drop: 'h-7' }
    : { warmup: 'h-1.5', working: 'h-2.5', drop: 'h-1.5' }
  const tone = onDark
    ? { warmup: 'bg-bg/20 dark:bg-white/15', working: 'bg-bg dark:bg-cocoa', drop: 'bg-brand' }
    : { warmup: 'bg-sand-dark', working: 'bg-cocoa', drop: 'bg-brand' }
  return (
    <span className={`flex items-end ${onDark ? 'h-11 gap-1.5' : 'gap-[3px]'}`} aria-hidden>
      {types.map((t, i) => (
        <span
          key={i}
          className={`${onDark ? 'anim-grow-y w-full max-w-9 rounded-[10px]' : 'w-3.5 rounded-[4px]'} ${h[t]} ${tone[t]}`}
        />
      ))}
    </span>
  )
}

/**
 * Sätze einer Übung im Trainingstag festlegen: Arbeitssätze, Dropsätze, Aufwärmen, bis Versagen, Supersatz.
 * Beim Training stehen sie genau so da. „Automatisch“ richtet sich wieder nach dem letzten Mal.
 */
export function SetPlanSheet({
  day,
  exercise,
  exById,
  onOpenExercise,
  onClose,
}: {
  day: PlanWithExercises
  exercise: Exercise
  exById: ReadonlyMap<string, Exercise>
  onOpenExercise: () => void
  onClose: () => void
}) {
  const st = useSetPlans()
  const saved = st.planned(day.id, exercise.id)
  const [draft, setDraft] = useState<SetPlan>(() => ({
    ...(saved ?? st.usual(exercise.id)),
    superset: plannedPartner(st.plans[day.id], exercise.id, day.exercise_ids),
  }))
  const [busy, setBusy] = useState(false)
  const patch = (p: Partial<SetPlan>) => setDraft((d) => ({ ...d, ...p }))
  const others = day.exercise_ids.filter((id) => id !== exercise.id && exById.has(id))
  const content = usePlanContent()
  const [swapping, setSwapping] = useState(false)

  /** Tauschen oder herausnehmen gilt sofort */
  async function change(fn: () => Promise<unknown>) {
    setBusy(true)
    try {
      await fn()
      onClose()
    } finally {
      setBusy(false)
    }
  }

  async function store(plan: SetPlan | null) {
    if (busy) return
    setBusy(true)
    try {
      await st.set(day.id, exercise.id, plan)
      onClose()
    } finally {
      setBusy(false)
    }
  }

  if (swapping)
    return (
      <SwapSheet
        target={{ id: exercise.id, name: exercise.name, muscle: exercise.muscle_group }}
        exclude={day.exercise_ids}
        busy={busy}
        onPick={(id) => void change(() => content.swap(day, exercise.id, id))}
        onClose={() => setSwapping(false)}
      />
    )

  return (
    <PremiumSheet
      title={exercise.name}
      subtitle={`${day.name} · ${repTargetLabel(exercise)}`}
      onClose={onClose}
      busy={busy}
      footer={
        <button className="btn-primary h-[54px] w-full text-base" onClick={() => store(draft)} disabled={busy}>
          Speichern
        </button>
      }
    >
      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          className="press flex h-12 items-center justify-center gap-2 rounded-full bg-cream text-[15px] font-semibold"
          onClick={() => setSwapping(true)}
          disabled={busy}
        >
          <RefreshCw size={16} /> Tauschen
        </button>
        <button
          type="button"
          className="press flex h-12 items-center justify-center gap-2 rounded-full bg-cream text-[15px] font-semibold"
          onClick={() =>
            void change(() =>
              content.apply(
                day,
                day.exercise_ids.filter((id) => id !== exercise.id),
              ),
            )
          }
          disabled={busy}
        >
          <X size={17} /> Entfernen
        </button>
      </div>
      {/* Vorschau: so steht es gleich im Training */}
      <section className="hero bg-cocoa p-5 text-bg dark:bg-sand-light dark:text-cocoa">
        <p className="text-[13px] font-medium text-bg/60 dark:text-cocoa-light">So startet die Übung</p>
        <div className="mt-3">
          <SetStrip types={setPlanTypes(draft, 0)} onDark />
        </div>
        <p className="tabular mt-3 text-sm text-bg/60 dark:text-cocoa-light">
          {[
            draft.warmup === null ? 'Aufwärmen automatisch' : draft.warmup > 0 && `${draft.warmup}× Aufwärmen`,
            `${draft.working} ${draft.working === 1 ? 'Arbeitssatz' : 'Arbeitssätze'}`,
            draft.drop > 0 && `${draft.drop} ${draft.drop === 1 ? 'Dropsatz' : 'Dropsätze'}`,
          ]
            .filter(Boolean)
            .join(' · ')}
        </p>
      </section>

      <div className="divide-y divide-sand-dark/40 overflow-hidden rounded-[24px] bg-cream">
        <Row icon={<Dumbbell size={17} />} title="Arbeitssätze" sub="Dein volles Gewicht">
          <Step
            label="Arbeitssätze"
            value={draft.working}
            min={1}
            max={MAX_WORKING}
            onChange={(working) => patch({ working })}
          />
        </Row>
        <Row icon={<ArrowDown size={17} />} title="Dropsätze" sub="Direkt danach, jedes Mal leichter">
          <Step label="Dropsätze" value={draft.drop} min={0} max={MAX_DROP} onChange={(drop) => patch({ drop })} />
        </Row>
        <Row icon={<Flame size={17} />} title="Aufwärmsätze" sub="Auto: nur, wenn der Muskel kalt ist">
          <Step
            label="Aufwärmsätze"
            value={draft.warmup ?? -1}
            min={-1}
            max={MAX_WARMUP}
            format={(v) => (v < 0 ? 'Auto' : `${v}`)}
            onChange={(v) => patch({ warmup: v < 0 ? null : v })}
          />
        </Row>
        <Row icon={<Zap size={17} />} title="Bis zum Versagen" sub="Bis keine Wdh. mehr geht">
          <Toggle checked={draft.failure} onChange={(failure) => patch({ failure })} label="Bis zum Versagen" />
        </Row>
      </div>

      {others.length > 0 && (
        <section className="space-y-2.5">
          <Label className="px-1">Supersatz – im Wechsel mit</Label>
          <div className="-mx-4 flex gap-2 overflow-x-auto px-4 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {others.map((id) => {
              const e = exById.get(id)!
              const on = draft.superset === id
              return (
                <button
                  key={id}
                  type="button"
                  aria-pressed={on}
                  onClick={() => patch({ superset: on ? null : id })}
                  className={`press w-[112px] shrink-0 rounded-[20px] p-2.5 text-left ${
                    on ? 'bg-cocoa text-bg' : 'bg-cream text-cocoa'
                  }`}
                >
                  <span className="flex items-start justify-between">
                    <ExerciseThumb exercise={e} muscle={e.muscle_group} />
                    {on && <Link2 size={16} />}
                  </span>
                  <span className="mt-2 line-clamp-2 min-h-[2rem] text-xs font-semibold leading-4">{e.name}</span>
                </button>
              )
            })}
          </div>
        </section>
      )}

      <div className="divide-y divide-sand-dark/40 overflow-hidden rounded-[24px] bg-cream">
        <button
          type="button"
          onClick={onOpenExercise}
          className="flex w-full items-center gap-3 px-4 py-3.5 text-left text-[15px] font-semibold active:bg-sand-light"
        >
          <span className="flex-1">Ausführung, Verlauf & Wdh.-Ziel</span>
          <ChevronRight size={16} className="text-cocoa-muted" />
        </button>
        {saved && (
          <button
            type="button"
            onClick={() => store(null)}
            disabled={busy}
            className="flex w-full items-center gap-3 px-4 py-3.5 text-left text-[15px] font-semibold active:bg-sand-light"
          >
            <span className="flex-1">Wieder automatisch (wie letztes Mal)</span>
            <RotateCcw size={16} className="text-cocoa-muted" />
          </button>
        )}
      </div>
    </PremiumSheet>
  )
}

function Row({ icon, title, sub, children }: { icon: ReactNode; title: string; sub: string; children: ReactNode }) {
  return (
    <div className="flex min-h-[64px] items-center gap-3 py-2 pl-4 pr-3">
      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-[14px] bg-sand">{icon}</span>
      <span className="min-w-0 flex-1">
        <span className="block text-[15px] font-semibold">{title}</span>
        <span className="block text-xs leading-snug text-cocoa-light">{sub}</span>
      </span>
      {children}
    </div>
  )
}

/** −/+ mit großen Tippflächen. */
export function Step({
  label,
  value,
  min,
  max,
  format = String,
  onChange,
}: {
  label: string
  value: number
  min: number
  max: number
  format?: (v: number) => string
  onChange: (v: number) => void
}) {
  const btn =
    'grid h-10 w-9 place-items-center rounded-[10px] text-cocoa transition active:bg-sand-dark disabled:opacity-25'
  return (
    <span className="flex shrink-0 items-center rounded-[14px] bg-sand">
      <button
        type="button"
        className={btn}
        aria-label={`${label}: weniger`}
        disabled={value <= min}
        onClick={() => onChange(value - 1)}
      >
        <Minus size={16} strokeWidth={2.5} />
      </button>
      <span className="tabular min-w-9 text-center text-[17px] font-bold" aria-live="polite">
        {format(value)}
      </span>
      <button
        type="button"
        className={btn}
        aria-label={`${label}: mehr`}
        disabled={value >= max}
        onClick={() => onChange(value + 1)}
      >
        <Plus size={16} strokeWidth={2.5} />
      </button>
    </span>
  )
}
