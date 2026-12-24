import { useMemo, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { Check, ChevronLeft, ChevronRight, ListChecks, Loader2, PenLine, Plus, Sparkles, Wand2 } from 'lucide-react'
import { useExercises } from '../../hooks/useExercises'
import { useAiGate } from '../../hooks/usePremium'
import { usePlanBuilder } from '../../hooks/usePlanBuilder'
import { usePlans } from '../../hooks/usePlans'
import { usePrograms } from '../../hooks/usePrograms'
import { useBackClose } from '../../lib/backStack'
import type { BuddyMood } from '../../lib/buddyMood'
import { errText } from '../../lib/errorText'
import {
  dayItems,
  moveItem,
  nextDayName,
  planSteps,
  splitDays,
  splitsFor,
  startSchedule,
  templateItems,
  weekPattern,
  type DraftDay,
  type PlanStep,
  type SplitOption,
} from '../../lib/newPlan'
import { LEGACY_PROGRAM_NAME, newProgramId, prefillWeekdays, spreadOnWeekdays } from '../../lib/programs'
import { WEEKDAY_SHORT } from '../../lib/schedule'
import { useDislikes } from '../../hooks/useDislikes'
import { likedExercises, type StarterExercise } from '../../lib/starterSets'
import { useLibrary } from '../library/useLibrary'
import { Ask, openPlanWizard } from '../onboarding/Onboarding'
import { PlusBadge } from '../premium/PlusBadge'
import { askConfirm } from '../ui/ConfirmHost'
import { WeekTiles, shortDay } from './WeekPlan'
import { Sheet } from '../workout/Sheet'
import { AiPlanGeneratorBody } from './AiPlanGenerator'
import { DraftDaySheet } from './DraftDaySheet'
import { ExerciseSortList } from './ExerciseSortList'

/** n gut verteilte Tage in der Woche. */
const spreadDays = (n: number) => prefillWeekdays(['x'], { x: n }, n).map(Boolean)

type Start = 'ready' | 'own' | 'buddy' | 'ai'

const ASK: Record<PlanStep, { mood: BuddyMood; say: string; title: string }> = {
  start: { mood: 'happy', say: 'Los, wir bauen das zusammen.', title: 'Wie willst du starten?' },
  often: { mood: 'happy', say: 'Lieber ehrlich als zu viel.', title: 'Wie oft pro Woche?' },
  split: { mood: 'happy', say: 'Die erste passt am besten dazu.', title: 'Wie teilst du auf?' },
  trainings: { mood: 'happy', say: 'Tipp eins an, um es zu ändern.', title: 'Deine Trainings' },
  when: { mood: 'happy', say: 'Kannst du später jederzeit ändern.', title: 'Wann trainierst du?' },
  check: { mood: 'cheer', say: 'Passt alles? Dann leg ich ihn an.', title: 'Dein Plan' },
}

/**
 * Neuer Plan Schritt für Schritt, eine Frage je Bildschirm, jede mit „Weiter“ bestätigt: Start → wie oft →
 * Aufteilung (nur fertiger Plan) → Trainings → wann → prüfen & anlegen. Gespeichert wird erst ganz am Ende, alles auf
 * einmal. Zurück (Pfeil oder Android-Taste) geht einen Schritt zurück, ohne etwas zu verlieren.
 */
export function NewPlan({ onDone, onClose }: { onDone: () => void; onClose: () => void }) {
  const { data: plans } = usePlans()
  const { data: exercises } = useExercises()
  const programs = usePrograms()
  const builder = usePlanBuilder()
  const library = useLibrary()
  const gate = useAiGate()
  const [step, setStep] = useState<PlanStep>('start')
  const [start, setStart] = useState<Start>('ready')
  const [perWeek, setPerWeek] = useState(3)
  const [split, setSplit] = useState<SplitOption>(() => splitsFor(3)[0])
  /** Aufteilung selbst angetippt? Sonst folgt sie der Empfehlung zur Wochenzahl */
  const [picked, setPicked] = useState(false)
  /** null = unverändert aus der Aufteilung */
  const [edited, setEdited] = useState<DraftDay[] | null>(null)
  /** Training im Editor (neu oder aus der Liste) */
  const [open, setOpen] = useState<{ day: DraftDay; isNew: boolean } | null>(null)
  const [name, setName] = useState('')
  /** feste Wochentage (Mo–So, true = Training); null = flexibel */
  const [fixed, setFixed] = useState<boolean[] | null>(null)
  const [aiOpen, setAiOpen] = useState(false)
  const [saving, setSaving] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  const nameRef = useRef<HTMLInputElement>(null)

  const exById = useMemo(() => new Map((exercises ?? []).map((e) => [e.id, e])), [exercises])
  const ready = start === 'ready'
  const steps = planSteps(ready)
  const { dislikes } = useDislikes()
  const liked = useMemo(() => {
    const muscle = new Map((library.list ?? []).map((e) => [e.id, e.muscle]))
    return (l: StarterExercise[]) => likedExercises(l, dislikes, (id) => muscle.get(id) ?? null)
  }, [library.list, dislikes])
  const idx = steps.indexOf(step)
  const splits = splitsFor(perWeek)
  const days = edited ?? (ready ? splitDays(split, plans ?? [], liked) : [])
  const needsLibrary = days.some((d) => templateItems(d).length > 0)
  const canSave = builder.ready && programs.ready && !!plans && (!needsLibrary || !!library.list)
  const defaultName = ready ? split.title : LEGACY_PROGRAM_NAME
  const labels = fixed
    ? spreadOnWeekdays(
        fixed,
        days.map((d) => d.name),
      )
    : null
  /** Bei festen Tagen: Trainings, für die kein Wochentag übrig ist */
  const noDay = labels ? days.slice(labels.filter(Boolean).length).map((d) => d.name) : []

  async function cancel() {
    if (saving) return
    const dirty = !!edited?.length
    if (
      dirty &&
      !(await askConfirm({
        title: 'Plan verwerfen?',
        text: 'Deine Auswahl geht verloren.',
        confirm: 'Verwerfen',
        danger: true,
      }))
    )
      return
    onClose()
  }
  function back() {
    if (saving) return
    setErr(null)
    if (idx > 0) setStep(steps[idx - 1])
    else void cancel()
  }
  useBackClose(back)

  function next() {
    if (step === 'start') {
      if (start === 'buddy') {
        onClose()
        openPlanWizard()
        return
      }
      if (start === 'ai') {
        if (gate.requirePlus()) setAiOpen(true)
        return
      }
    }
    setStep(steps[idx + 1])
  }

  function chooseStart(s: Start) {
    // Wechsel zwischen „fertig“ und „selbst“ fängt neu an, sonst bleibt alles
    if (s !== start) setEdited(null)
    setStart(s)
  }

  function changeWeek(n: number) {
    setPerWeek(n)
    if (fixed) setFixed(spreadDays(n))
    if (!ready) return
    // Selbst gewählte Aufteilung bleibt, solange sie zur Wochenzahl passt
    const list = splitsFor(n)
    const keep = picked || edited ? list.find((s) => s.id === split.id) : undefined
    setSplit(keep ?? list[0])
    if (!keep) setEdited(null)
  }

  function chooseSplit(s: SplitOption) {
    setPicked(true)
    if (s.id !== split.id) setEdited(null)
    setSplit(s)
  }

  const addTraining = () =>
    setOpen({
      day: { key: `new-${Date.now()}`, name: nextDayName(days.map((d) => d.name)), from: { kind: 'items', items: [] } },
      isNew: true,
    })

  const linesOf = (d: DraftDay) =>
    dayItems(d, plans ?? [], exercises ?? [])
      .map((i) => ('id' in i ? exById.get(i.id)?.name : i.ex.name))
      .filter(Boolean)
      .join(', ')

  async function create() {
    if (saving || !canSave || !plans || days.length === 0) return
    setSaving(true)
    setErr(null)
    try {
      const before = plans
      const ids = [...new Set(await builder.buildDays(days, library.list))]
      await programs.create(
        {
          id: newProgramId(),
          name: name.trim() || defaultName,
          dayIds: ids,
          schedule: fixed?.some(Boolean)
            ? { type: 'weekdays', days: spreadOnWeekdays(fixed, ids) }
            : startSchedule(perWeek),
        },
        before,
      )
      onDone()
    } catch (e) {
      setErr(`Hat nicht geklappt: ${errText(e, 'unbekannter Fehler')}`)
      setSaving(false)
    }
  }

  const ask = ASK[step]
  const canNext = step !== 'trainings' || days.length > 0
  const count = (n: number) => `${n} ${n === 1 ? 'Übung' : 'Übungen'}`

  // Portal: Seiten-Animationen (transform) würden `fixed` sonst einsperren. Unter den Sheets (z-50).
  return createPortal(
    <div
      className="anim-fade fixed inset-0 z-[45] flex flex-col bg-bg text-cocoa"
      role="dialog"
      aria-modal="true"
      aria-label="Neuer Plan"
    >
      <div className="mx-auto flex min-h-0 w-full max-w-md flex-1 flex-col gap-3 px-5 pb-[calc(env(safe-area-inset-bottom)+16px)] pt-[calc(env(safe-area-inset-top)+12px)]">
        <div className="flex items-center gap-3">
          <button
            type="button"
            aria-label="Zurück"
            onClick={back}
            disabled={saving}
            className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-cream text-cocoa transition active:scale-90"
          >
            <ChevronLeft size={20} />
          </button>
          <div
            className="flex flex-1 gap-1"
            role="progressbar"
            aria-valuemin={1}
            aria-valuemax={steps.length}
            aria-valuenow={idx + 1}
            aria-label={`Schritt ${idx + 1} von ${steps.length}`}
          >
            {steps.map((x, i) => (
              <span
                key={x}
                className={`h-1.5 flex-1 rounded-full transition-colors duration-500 ${i <= idx ? 'bg-brand' : 'bg-sand-dark/70'}`}
              />
            ))}
          </div>
          <button type="button" className="py-2 text-sm font-semibold text-cocoa-light" onClick={cancel}>
            Abbrechen
          </button>
        </div>

        <div key={step} className="anim-fade -mx-1 min-h-0 flex-1 space-y-4 overflow-y-auto px-1 pb-2 pt-3">
          <Ask
            mood={ask.mood}
            title={ask.title}
            say={step === 'trainings' && days.length === 0 ? 'Zum Beispiel Push, Pull und Beine.' : ask.say}
          />

          {step === 'start' && (
            <div className="space-y-2" role="radiogroup" aria-label="Start">
              <Choice
                on={start === 'ready'}
                icon={<ListChecks size={18} />}
                title="Fertiger Plan"
                sub="Mit Übungen, alles änderbar"
                onClick={() => chooseStart('ready')}
              />
              <Choice
                on={start === 'own'}
                icon={<PenLine size={18} />}
                title="Selbst zusammenstellen"
                sub="Deine Übungen, deine Reihenfolge"
                onClick={() => chooseStart('own')}
              />
              <Choice
                on={start === 'buddy'}
                icon={<Wand2 size={18} />}
                title="Buddy macht das"
                sub="Fragt nach Ziel, Ort und Dauer"
                onClick={() => chooseStart('buddy')}
              />
              {gate.enabled && (exercises?.length ?? 0) > 0 && (
                <Choice
                  on={start === 'ai'}
                  icon={<Sparkles size={18} />}
                  title="Mit KI aus deinem Wunsch"
                  sub="Einfach eintippen, was du willst"
                  right={gate.locked && <PlusBadge />}
                  onClick={() => chooseStart('ai')}
                />
              )}
            </div>
          )}

          {step === 'often' && (
            <div className="hero bg-cocoa p-5 text-bg dark:bg-sand-light dark:text-cocoa">
              <p className="tabular text-[56px] font-bold leading-none tracking-[-0.05em]">
                {perWeek}×
                <span className="ml-2 text-[15px] font-medium tracking-normal text-bg/60 dark:text-cocoa-light">
                  pro Woche
                </span>
              </p>
              <div className="mt-6 flex h-[132px] items-end gap-1.5" role="radiogroup" aria-label="Trainings pro Woche">
                {[1, 2, 3, 4, 5, 6, 7].map((n) => (
                  <button
                    key={n}
                    type="button"
                    role="radio"
                    aria-checked={n === perWeek}
                    aria-label={`${n}× pro Woche`}
                    onClick={() => changeWeek(n)}
                    className="flex h-full min-w-0 flex-1 items-end"
                  >
                    <span
                      className={`tabular grid w-full place-items-start justify-center rounded-[14px] pt-2.5 text-[19px] font-bold leading-none transition-colors duration-200 ${
                        n === perWeek
                          ? 'bg-brand text-on-brand'
                          : n < perWeek
                            ? 'bg-bg/25 dark:bg-white/20'
                            : 'bg-bg/10 text-bg/60 dark:bg-white/[0.07] dark:text-cocoa-light'
                      }`}
                      style={{ height: `${37 + n * 9}%` }}
                    >
                      {n}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {step === 'split' && (
            <div className="space-y-2" role="radiogroup" aria-label="Aufteilung">
              {splits.map((s, i) => (
                <SplitCard
                  key={s.id}
                  split={s}
                  perWeek={perWeek}
                  on={split.id === s.id}
                  best={i === 0 && splits.length > 1}
                  onClick={() => chooseSplit(s)}
                />
              ))}
            </div>
          )}

          {step === 'trainings' && (
            <div className="space-y-2.5">
              {days.length > 0 && (
                <ExerciseSortList
                  rows={days.map((d) => ({ id: d.key, title: d.name, sub: linesOf(d) }))}
                  onMove={(from, to) => setEdited(moveItem(days, from, to))}
                  onRemove={(key) => setEdited(days.filter((d) => d.key !== key))}
                  onTap={(key) => setOpen({ day: days.find((d) => d.key === key)!, isNew: false })}
                />
              )}
              <button
                type="button"
                className={`press flex w-full items-center justify-center gap-2 rounded-full font-semibold ${
                  days.length ? 'h-[52px] bg-cream text-[15px]' : 'h-[60px] bg-cocoa text-base text-bg'
                }`}
                onClick={addTraining}
              >
                <Plus size={18} strokeWidth={2.5} />
                {days.length ? 'Weiteres Training' : 'Erstes Training zusammenstellen'}
              </button>
            </div>
          )}

          {step === 'when' && (
            <div className="space-y-2">
              <div className="space-y-2" role="radiogroup" aria-label="Wann">
                <Choice
                  on={!fixed}
                  title="Flexibel"
                  sub={`${perWeek}× pro Woche, Reihenfolge egal`}
                  onClick={() => setFixed(null)}
                />
                <Choice
                  on={!!fixed}
                  title="Feste Tage"
                  sub="Du legst die Wochentage fest"
                  onClick={() => setFixed((f) => f ?? spreadDays(perWeek))}
                />
              </div>
              {fixed && labels && (
                <div className="card anim-rise space-y-3">
                  <WeekTiles
                    labels={labels}
                    onTap={(i) => {
                      const list = fixed.map((x, k) => (k === i ? !x : x))
                      const n = list.filter(Boolean).length
                      if (n === 0) return
                      setFixed(list)
                      setPerWeek(n)
                    }}
                  />
                  <p className="text-sm text-cocoa-light">
                    {noDay.length > 0
                      ? `Noch ohne Tag: ${noDay.join(', ')}. Tippe auf einen freien Tag.`
                      : 'Antippen: Training oder Ruhetag.'}
                  </p>
                </div>
              )}
            </div>
          )}

          {step === 'check' && (
            <div className="space-y-2.5">
              <section className="hero bg-cocoa p-5 text-bg dark:bg-sand-light dark:text-cocoa">
                <label className="flex items-center gap-2">
                  <input
                    ref={nameRef}
                    className="min-w-0 flex-1 rounded-xl bg-transparent py-0.5 text-[28px] font-bold leading-tight tracking-[-0.035em] outline-none placeholder:text-bg dark:placeholder:text-cocoa"
                    placeholder={defaultName}
                    aria-label="Name des Plans"
                    value={name}
                    maxLength={60}
                    onChange={(e) => setName(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
                  />
                  <button
                    type="button"
                    aria-label="Namen ändern"
                    className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-bg/10 dark:bg-white/10"
                    onClick={() => nameRef.current?.focus()}
                  >
                    <PenLine size={16} />
                  </button>
                </label>
                <button
                  type="button"
                  className="mt-1 flex w-full items-center justify-between gap-2 py-1 text-left text-sm text-bg/60 dark:text-cocoa-light"
                  onClick={() => setStep('when')}
                >
                  {labels
                    ? labels.flatMap((l, i) => (l ? [WEEKDAY_SHORT[i]] : [])).join(' · ')
                    : `Flexibel · ${perWeek}× pro Woche`}
                  <ChevronRight size={16} className="shrink-0" aria-label="ändern" />
                </button>
              </section>
              <ol className="divide-y divide-sand-dark/40 overflow-hidden rounded-[24px] bg-cream">
                {days.map((d, i) => (
                  <li key={d.key}>
                    <button
                      type="button"
                      className="flex w-full items-center gap-3 px-4 py-3 text-left transition active:bg-sand-light"
                      onClick={() => setOpen({ day: d, isNew: false })}
                      aria-label={`${d.name} ändern`}
                    >
                      <span className="tabular grid h-10 w-10 shrink-0 place-items-center rounded-full bg-sand text-[15px] font-bold">
                        {i + 1}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[17px] font-semibold">{d.name}</span>
                        <span className="block truncate text-xs text-cocoa-light">
                          {count(dayItems(d, plans ?? [], exercises ?? []).length)} · {linesOf(d)}
                        </span>
                      </span>
                      <ChevronRight size={16} className="shrink-0 text-cocoa-muted" />
                    </button>
                  </li>
                ))}
              </ol>
            </div>
          )}
        </div>

        {step === 'check' && (err || (needsLibrary && library.error)) && (
          <p role="alert" className="px-1 text-sm text-gold">
            {err ?? 'Vorlagen konnten nicht laden.'}{' '}
            {!err && (
              <button className="font-semibold underline" onClick={library.retry}>
                Nochmal versuchen
              </button>
            )}
          </p>
        )}
        {step === 'check' ? (
          <button
            className="btn-primary h-[54px] w-full gap-2 text-base"
            onClick={create}
            disabled={saving || !canSave || days.length === 0}
          >
            {saving ? <Loader2 size={18} className="animate-spin" /> : <Check size={18} strokeWidth={2.5} />}
            {saving ? 'Lege an …' : 'Plan anlegen'}
          </button>
        ) : (
          <button className="btn-primary h-[54px] w-full text-base" onClick={next} disabled={!canNext}>
            Weiter
          </button>
        )}
      </div>

      {open && (
        <DraftDaySheet
          key={open.day.key}
          day={open.day}
          isNew={open.isNew}
          exclude={days.flatMap((d) => (d.from.kind === 'own' && d.key !== open.day.key ? [d.from.id] : []))}
          onSave={(d) => {
            setEdited(open.isNew ? [...days, d] : days.map((x) => (x.key === d.key ? d : x)))
            setOpen(null)
          }}
          onClose={() => setOpen(null)}
        />
      )}
      {aiOpen && (
        <Sheet title="KI-Plan" onClose={() => setAiOpen(false)}>
          <AiPlanGeneratorBody
            onClose={() => setAiOpen(false)}
            onUse={(d) => {
              setStart('own')
              setEdited(d)
              setAiOpen(false)
              setStep('often')
            }}
          />
        </Sheet>
      )}
    </div>,
    document.body,
  )
}

/** Eine Antwort über die ganze Breite: gewählt = dunkel mit Haken. */
function Choice({
  on,
  icon,
  title,
  sub,
  right,
  onClick,
}: {
  on: boolean
  icon?: ReactNode
  title: string
  sub: string
  right?: ReactNode
  onClick: () => void
}) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={on}
      onClick={onClick}
      className={`press flex min-h-[72px] w-full items-center gap-3 rounded-[24px] px-4 py-3 text-left ${
        on ? 'ink bg-cocoa text-bg dark:text-cocoa' : 'bg-cream text-cocoa'
      }`}
    >
      {icon && (
        <span
          className={`grid h-10 w-10 shrink-0 place-items-center rounded-[14px] ${on ? 'bg-bg/15 dark:bg-white/10' : 'bg-sand'}`}
          aria-hidden
        >
          {icon}
        </span>
      )}
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[17px] font-bold tracking-[-0.01em]">{title}</span>
        <span className="block truncate text-xs opacity-60">{sub}</span>
      </span>
      {right}
      <Mark on={on} />
    </button>
  )
}

function Mark({ on }: { on: boolean }) {
  return (
    <span
      aria-hidden
      className={`grid h-7 w-7 shrink-0 place-items-center rounded-full ${
        on ? 'bg-brand text-on-brand' : 'border-2 border-sand-dark'
      }`}
    >
      {on && <Check size={15} strokeWidth={3} />}
    </span>
  )
}

/** Aufteilung mit Wochenablauf: ein Block je Training, gleiche Tage im gleichen Ton. */
function SplitCard({
  split,
  perWeek,
  on,
  best,
  onClick,
}: {
  split: SplitOption
  perWeek: number
  on: boolean
  best: boolean
  onClick: () => void
}) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={on}
      onClick={onClick}
      className={`press block w-full rounded-[24px] p-4 text-left ${
        on ? 'ink bg-cocoa text-bg dark:text-cocoa' : 'bg-cream text-cocoa'
      }`}
    >
      <span className="flex items-center gap-3">
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[17px] font-bold tracking-[-0.01em]">{split.title}</span>
          <span className="block truncate text-xs opacity-60">{best ? `Empfohlen · ${split.hint}` : split.hint}</span>
        </span>
        <Mark on={on} />
      </span>
      <span className="mt-3 flex gap-1" aria-hidden>
        {weekPattern(split.days, perWeek).map((name, i) => {
          const k = split.days.indexOf(name)
          return (
            <span
              key={i}
              className={`min-w-0 flex-1 truncate rounded-[8px] px-1 py-1.5 text-center text-[11px] font-semibold ${
                on
                  ? k % 2
                    ? 'bg-bg/10 dark:bg-white/10'
                    : 'bg-bg/25 dark:bg-white/20'
                  : k % 2
                    ? 'bg-sand-light text-cocoa-light dark:bg-sand/50'
                    : 'bg-sand'
              }`}
            >
              {shortDay(name).replace('körper', '')}
            </span>
          )
        })}
      </span>
    </button>
  )
}
