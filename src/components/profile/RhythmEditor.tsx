import { useState, type ReactNode } from 'react'
import { ArrowDown, ArrowUp, Check, ChevronDown, Minus, Moon, Plus, Trash2 } from 'lucide-react'
import {
  WEEKDAY_SHORT,
  makeAnchor,
  perDayTotal,
  rotationPosition,
  sanitizeSchedule,
  upcoming,
  weeklyGoal,
  type HistoryEntry,
  type RotationAnchor,
  type Schedule,
  type ScheduleStep,
  type ScheduleType,
} from '../../lib/schedule'
import { defaultPerDay, prefillWeekdays, syncPerDay } from '../../lib/programs'
import { PremiumSheet } from '../ui/PremiumSheet'
import { SEG_TRACK, segBtn } from './ui'

const TYPES: { v: ScheduleType; label: string; hint: string }[] = [
  { v: 'flexible', label: 'Flexibel', hint: 'Wie oft pro Woche – die App schlägt vor, was noch offen ist.' },
  { v: 'weekdays', label: 'Wochentage', hint: 'Feste Tage, z. B. Mo Oberkörper · Do Unterkörper.' },
  {
    v: 'rotation',
    label: 'Reihenfolge',
    hint: 'Eine Schleife – das Nächste richtet sich nach deinem letzten Training.',
  },
]

const WEEKDAY_LONG = ['Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag', 'Sonntag']

/** Entwurf aller drei Modi – ein Wechsel des Modus verwirft nichts, bis gespeichert wird. */
export interface RhythmDraft {
  type: ScheduleType
  days: ScheduleStep[]
  steps: ScheduleStep[]
  anchor: RotationAnchor | null
  /** Wochenzahl, solange keine Trainingstage gewählt sind */
  perWeek: number
  /** Häufigkeit je Trainingstag (flexibel) */
  perDay: Record<string, number>
  /** Häufigkeiten selbst gesetzt? Sonst wird die Wochenzahl bei jeder Auswahl neu verteilt. */
  freqTouched: boolean
}

/** Entwurf aus einem gespeicherten Rhythmus (neu: flexibel). */
export function draftFrom(s: Schedule | null, dayIds: readonly string[]): RhythmDraft {
  const goal = weeklyGoal(s)
  return {
    type: s?.type ?? 'flexible',
    days: s?.type === 'weekdays' ? s.days : [null, null, null, null, null, null, null],
    steps: s?.type === 'rotation' ? s.steps : dayIds.length ? [...dayIds.slice(0, 4), null] : ([] as ScheduleStep[]),
    anchor: s?.type === 'rotation' ? (s.anchor ?? null) : null,
    perWeek: s?.type === 'flexible' ? s.perWeek : goal,
    perDay: s?.type === 'flexible' && s.perDay ? syncPerDay(s.perDay, dayIds) : defaultPerDay(dayIds, goal),
    freqTouched: s?.type === 'flexible' && !!s.perDay,
  }
}

/** Auswahl der Trainingstage geändert → Entwurf anpassen (abgewählte fallen raus, neue 1× pro Woche). */
export function syncDraft(d: RhythmDraft, dayIds: readonly string[]): RhythmDraft {
  const ids = new Set(dayIds)
  const rot = sanitizeSchedule({ type: 'rotation', steps: d.steps, anchor: d.anchor }, ids)
  return {
    ...d,
    days: d.days.map((x) => (x && ids.has(x) ? x : null)),
    steps: rot?.type === 'rotation' ? rot.steps : d.steps,
    anchor: rot?.type === 'rotation' ? (rot.anchor ?? null) : d.anchor,
    perDay: d.freqTouched ? syncPerDay(d.perDay, dayIds) : defaultPerDay(dayIds, d.perWeek),
  }
}

/** Entwurf → Rhythmus (flexibel: nur die Wochenzahl, mit Häufigkeit je Trainingstag nur, wenn sie gesetzt wurde). */
export function draftToSchedule(d: RhythmDraft, dayIds: readonly string[]): Schedule {
  if (d.type === 'weekdays') return { type: 'weekdays', days: d.days }
  if (d.type === 'rotation') return { type: 'rotation', steps: d.steps, anchor: d.anchor }
  if (dayIds.length === 0 || !d.freqTouched) return { type: 'flexible', perWeek: d.perWeek }
  const perDay = syncPerDay(d.perDay, dayIds)
  return { type: 'flexible', perWeek: Math.max(1, Math.min(7, perDayTotal(perDay))), perDay }
}

type PickTarget = { kind: 'weekday'; i: number } | { kind: 'step'; i: number } | { kind: 'add' }

/**
 * Rhythmus eines Trainingsplans: flexibel (wie oft pro Woche), feste Wochentage
 * oder Reihenfolge – mit Vorschau. Zur Auswahl stehen nur die Trainingstage des Plans (`days`).
 */
export function RhythmFields({
  draft,
  onChange,
  days,
  history,
  today,
}: {
  draft: RhythmDraft
  onChange: (d: RhythmDraft) => void
  days: { id: string; name: string }[]
  history: HistoryEntry[]
  today: string
}) {
  const [pick, setPick] = useState<PickTarget | null>(null)
  const { type, steps, anchor } = draft
  const dayIds = days.map((d) => d.id)
  const nameOf = (id: string | null) => (id ? (days.find((p) => p.id === id)?.name ?? 'Trainingstag') : 'Ruhetag')
  const set = (patch: Partial<RhythmDraft>) => onChange({ ...draft, ...patch })

  const schedule = draftToSchedule(draft, dayIds)
  const goal = weeklyGoal(schedule)
  const preview = upcoming(schedule, history, today, 7)
  const position = type === 'rotation' ? rotationPosition(schedule, history, today) : null
  const hasTraining = type === 'flexible' || (type === 'weekdays' ? draft.days.some(Boolean) : steps.some(Boolean))
  const total = perDayTotal(syncPerDay(draft.perDay, dayIds))

  function choose(id: ScheduleStep) {
    if (!pick) return
    if (pick.kind === 'weekday') set({ days: draft.days.map((d, i) => (i === pick.i ? id : d)) })
    else if (pick.kind === 'step') set({ steps: steps.map((s, i) => (i === pick.i ? id : s)) })
    else set({ steps: [...steps, id] })
    setPick(null)
  }

  function move(i: number, dir: -1 | 1) {
    const j = i + dir
    if (j < 0 || j >= steps.length) return
    const next = [...steps]
    ;[next[i], next[j]] = [next[j], next[i]]
    // Der gesetzte Stand wandert mit seinem Schritt
    const a = anchor && (anchor.stepIndex === i || anchor.stepIndex === j)
    set({ steps: next, anchor: a ? { ...anchor!, stepIndex: anchor!.stepIndex === i ? j : i } : anchor })
  }

  function remove(i: number) {
    const left = steps.length - 1
    set({
      steps: steps.filter((_, k) => k !== i),
      anchor:
        anchor && left > 0
          ? { ...anchor, stepIndex: Math.min(left - 1, anchor.stepIndex > i ? anchor.stepIndex - 1 : anchor.stepIndex) }
          : null,
    })
  }

  /** Modus wechseln – leere feste Tage bzw. Reihenfolge mit den gewählten Trainingstagen vorbelegen. */
  function switchType(v: ScheduleType) {
    const patch: Partial<RhythmDraft> = { type: v }
    const flexGoal = weeklyGoal(draftToSchedule({ ...draft, type: 'flexible' }, dayIds))
    if (v === 'weekdays' && !draft.days.some(Boolean) && dayIds.length)
      patch.days = prefillWeekdays(dayIds, syncPerDay(draft.perDay, dayIds), flexGoal)
    if (v === 'rotation' && !steps.some(Boolean) && dayIds.length) patch.steps = [...dayIds.slice(0, 6), null]
    set(patch)
  }

  function setFreq(id: string, n: number) {
    set({ perDay: { ...syncPerDay(draft.perDay, dayIds), [id]: Math.max(1, Math.min(7, n)) }, freqTouched: true })
  }

  return (
    <div className="space-y-3">
      <div className="space-y-2.5 rounded-[24px] bg-cream p-4">
        <div className={`${SEG_TRACK} grid-cols-3`} role="radiogroup" aria-label="Art des Rhythmus">
          {TYPES.map((t) => (
            <button
              key={t.v}
              type="button"
              role="radio"
              aria-checked={type === t.v}
              onClick={() => switchType(t.v)}
              className={segBtn(type === t.v, 'text-xs')}
            >
              {t.label}
            </button>
          ))}
        </div>
        <p className="text-xs text-cocoa-light">
          {days.length === 0 ? 'Wähle oben zuerst Trainingstage aus.' : TYPES.find((t) => t.v === type)!.hint}
        </p>
      </div>

      {/* ---- Flexibel: je Trainingstag wie oft pro Woche ---- */}
      {type === 'flexible' && (
        <div className="overflow-hidden rounded-[24px] bg-cream">
          {days.length > 0 && draft.freqTouched ? (
            <ul className="divide-y divide-sand-dark/40">
              {days.map((d) => {
                const n = syncPerDay(draft.perDay, dayIds)[d.id] ?? 1
                return (
                  <li key={d.id} className="flex min-h-[56px] items-center gap-3 py-2 pl-4 pr-2">
                    <span className="min-w-0 flex-1 truncate text-[15px] font-semibold">{d.name}</span>
                    <Counter
                      value={n}
                      perWeek
                      label={d.name}
                      canDec={n > 1}
                      canInc={n < 7 && total < 7}
                      onChange={(v) => setFreq(d.id, v)}
                    />
                  </li>
                )
              })}
            </ul>
          ) : (
            <div className="flex min-h-[56px] items-center justify-between gap-3 px-4 py-2">
              <span className="font-semibold">Trainings pro Woche</span>
              <Counter
                value={draft.perWeek}
                label="Trainings pro Woche"
                canDec={draft.perWeek > 1}
                canInc={draft.perWeek < 7}
                onChange={(v) => set({ perWeek: Math.max(1, Math.min(7, v)) })}
              />
            </div>
          )}
          <div className="flex items-baseline justify-between border-t border-sand-dark/40 px-4 py-3 text-sm">
            <span className="text-cocoa-light">Wochenziel</span>
            <span className="tabular font-bold">{goal}× pro Woche</span>
          </div>
        </div>
      )}

      {/* ---- Wochentage ---- */}
      {type === 'weekdays' && (
        <div className="divide-y divide-sand-dark/40 overflow-hidden rounded-[24px] bg-cream">
          {draft.days.map((id, i) => (
            <div key={i} className="flex min-h-[52px] items-center gap-3 px-4 py-2">
              <span className="w-24 shrink-0 font-medium">{WEEKDAY_LONG[i]}</span>
              <PlanChip
                id={id}
                name={nameOf(id)}
                onClick={() => setPick({ kind: 'weekday', i })}
                label={WEEKDAY_LONG[i]}
              />
            </div>
          ))}
        </div>
      )}

      {/* ---- Reihenfolge ---- */}
      {type === 'rotation' && (
        <>
          <div className="overflow-hidden rounded-[24px] bg-cream">
            {steps.length === 0 && <p className="px-4 py-4 text-sm text-cocoa-light">Füge den ersten Schritt hinzu.</p>}
            <ol className="divide-y divide-sand-dark/40">
              {steps.map((id, i) => (
                <li key={i} className="flex min-h-[52px] items-center gap-2 py-2 pl-4 pr-2">
                  <span className="tabular grid h-6 w-6 shrink-0 place-items-center rounded-full bg-sand text-[11px] font-bold text-cocoa-light">
                    {i + 1}
                  </span>
                  <PlanChip
                    id={id}
                    name={nameOf(id)}
                    onClick={() => setPick({ kind: 'step', i })}
                    label={`Schritt ${i + 1}`}
                  />
                  <div className="flex shrink-0 items-center">
                    <IconBtn label={`Schritt ${i + 1} nach oben`} disabled={i === 0} onClick={() => move(i, -1)}>
                      <ArrowUp size={16} />
                    </IconBtn>
                    <IconBtn
                      label={`Schritt ${i + 1} nach unten`}
                      disabled={i === steps.length - 1}
                      onClick={() => move(i, 1)}
                    >
                      <ArrowDown size={16} />
                    </IconBtn>
                    <IconBtn label={`Schritt ${i + 1} entfernen`} onClick={() => remove(i)}>
                      <Trash2 size={16} />
                    </IconBtn>
                  </div>
                </li>
              ))}
            </ol>
            {steps.length < 14 && (
              <button
                type="button"
                className="flex min-h-[48px] w-full items-center gap-2 border-t border-sand-dark/40 px-4 text-sm font-semibold text-brand active:bg-sand/60"
                onClick={() => setPick({ kind: 'add' })}
              >
                <Plus size={16} strokeWidth={2.5} />
                Schritt hinzufügen
              </button>
            )}
          </div>

          {steps.some(Boolean) && (
            <div className="space-y-2 rounded-[24px] bg-cream p-4">
              <div className="font-semibold">Wo stehe ich gerade?</div>
              <p className="text-xs text-cocoa-light">Was als Nächstes dran ist – nur ändern, wenn es nicht stimmt.</p>
              <div className="flex flex-wrap gap-1.5">
                {steps.map((id, i) => {
                  const active = position === i
                  return (
                    <button
                      key={i}
                      type="button"
                      aria-pressed={active}
                      onClick={() => set({ anchor: makeAnchor(i, history, today) })}
                      className={`flex max-w-full items-center gap-1 rounded-[10px] px-3 py-1.5 text-sm font-medium transition-colors ${
                        active ? 'bg-brand text-on-brand' : 'bg-sand text-cocoa'
                      }`}
                    >
                      <span className="tabular text-xs opacity-70">{i + 1}.</span>
                      <span className="truncate">{nameOf(id)}</span>
                    </button>
                  )
                })}
              </div>
            </div>
          )}
        </>
      )}

      {/* ---- Vorschau (feste Tage / Reihenfolge) ---- */}
      {type !== 'flexible' && (
        <div className="space-y-2.5 rounded-[24px] bg-cream p-4">
          <div className="flex items-baseline justify-between gap-2">
            <div className="font-semibold">Nächste 7 Tage</div>
            {hasTraining && (
              <div className="text-xs text-cocoa-light">
                Wochenziel <span className="tabular font-semibold text-cocoa">{goal}×</span>
              </div>
            )}
          </div>
          {!hasTraining ? (
            <p className="text-sm text-cocoa-light">Wähle mindestens einen Trainingstag.</p>
          ) : (
            <ul className="grid grid-cols-7 gap-1" aria-label="Vorschau der nächsten 7 Tage">
              {preview.map((d, k) => {
                const train = d.plan.kind === 'train'
                const name = d.plan.kind === 'train' ? nameOf(d.plan.planId) : 'Ruhe'
                return (
                  <li
                    key={d.date}
                    className={`flex min-w-0 flex-col items-center gap-1 rounded-xl px-0.5 py-2 ${
                      train ? 'bg-cocoa' : 'bg-sand/70'
                    }`}
                    aria-label={`${k === 0 ? 'Heute' : WEEKDAY_LONG[d.weekday]}: ${train ? name : 'Ruhetag'}`}
                  >
                    <span
                      className={`text-[11px] font-medium ${k === 0 ? 'text-brand' : train ? 'text-bg/60' : 'text-cocoa-muted'}`}
                    >
                      {k === 0 ? 'Heute' : WEEKDAY_SHORT[d.weekday]}
                    </span>
                    {train ? (
                      <span className="w-full truncate text-center text-[11px] font-semibold text-bg">{name}</span>
                    ) : (
                      <Moon size={13} className="my-px text-cocoa-muted" aria-hidden />
                    )}
                  </li>
                )
              })}
            </ul>
          )}
        </div>
      )}

      {pick && (
        <PremiumSheet
          bodyClassName="space-y-2"
          title={
            pick.kind === 'weekday'
              ? WEEKDAY_LONG[pick.i]
              : pick.kind === 'step'
                ? `Schritt ${pick.i + 1}`
                : 'Schritt hinzufügen'
          }
          onClose={() => setPick(null)}
        >
          <div className="space-y-2">
            {[null, ...dayIds].map((id) => {
              const current =
                pick.kind === 'weekday' ? draft.days[pick.i] : pick.kind === 'step' ? steps[pick.i] : undefined
              const active = current !== undefined && current === id
              return (
                <button
                  key={id ?? 'rest'}
                  type="button"
                  onClick={() => choose(id)}
                  className={`flex w-full items-center gap-3 rounded-2xl p-3 text-left transition active:scale-[0.98] ${
                    active ? 'bg-cream ring-2 ring-brand' : 'bg-cream'
                  }`}
                >
                  <span
                    className={`grid h-9 w-9 shrink-0 place-items-center rounded-full ${
                      id ? 'bg-sand text-cocoa' : 'bg-sand text-cocoa-light'
                    }`}
                  >
                    {id ? <span className="text-sm font-bold">{nameOf(id).slice(0, 1)}</span> : <Moon size={16} />}
                  </span>
                  <span className="min-w-0 flex-1 truncate font-semibold">{nameOf(id)}</span>
                  {active && <Check size={18} className="shrink-0 text-brand" />}
                </button>
              )
            })}
          </div>
        </PremiumSheet>
      )}
    </div>
  )
}

/** −/+ in einer kleinen Schiene (abgerundetes Rechteck). */
function Counter({
  value,
  perWeek = false,
  label,
  canDec,
  canInc,
  onChange,
}: {
  value: number
  /** Vorleser: „pro Woche“ anhängen */
  perWeek?: boolean
  label: string
  canDec: boolean
  canInc: boolean
  onChange: (v: number) => void
}) {
  return (
    <div className="flex shrink-0 items-center gap-1 rounded-[14px] bg-sand p-1">
      <IconBtn label={`${label}: weniger`} disabled={!canDec} onClick={() => onChange(value - 1)}>
        <Minus size={16} />
      </IconBtn>
      <span className="tabular min-w-[2.5rem] text-center">
        <span className="text-lg font-bold">{value}×</span>
        {perWeek && <span className="sr-only"> pro Woche</span>}
      </span>
      <IconBtn label={`${label}: mehr`} disabled={!canInc} onClick={() => onChange(value + 1)}>
        <Plus size={16} />
      </IconBtn>
    </div>
  )
}

function PlanChip({
  id,
  name,
  onClick,
  label,
}: {
  id: string | null
  name: string
  onClick: () => void
  label: string
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={`${label}: ${name} — ändern`}
      className={`flex min-w-0 flex-1 items-center justify-between gap-1.5 rounded-[10px] px-3 py-1.5 text-sm font-semibold transition-colors ${
        id ? 'bg-sand text-cocoa' : 'bg-sand text-cocoa-light'
      }`}
    >
      <span className="flex min-w-0 items-center gap-1.5">
        {!id && <Moon size={14} className="shrink-0" />}
        <span className="truncate">{name}</span>
      </span>
      <ChevronDown size={14} className="shrink-0 opacity-70" />
    </button>
  )
}

function IconBtn({
  label,
  onClick,
  disabled,
  children,
}: {
  label: string
  onClick: () => void
  disabled?: boolean
  children: ReactNode
}) {
  return (
    <button
      type="button"
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      className="grid h-9 w-9 place-items-center rounded-full text-cocoa-light transition active:bg-sand disabled:opacity-30"
    >
      {children}
    </button>
  )
}
