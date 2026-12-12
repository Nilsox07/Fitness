import { useEffect, useMemo, useRef, useState } from 'react'
import { Check, ChevronRight, Pencil, Plus, Trash2, Wand2 } from 'lucide-react'
import { usePrograms } from '../../hooks/usePrograms'
import { useTrainingRhythm } from '../../hooks/usePrefsSync'
import { usePlans } from '../../hooks/usePlans'
import { trainingDay } from '../../lib/day'
import { isConfigured, weeklyGoal } from '../../lib/schedule'
import {
  LEGACY_PROGRAM_NAME,
  newProgramId,
  restrictSchedule,
  uniqueProgramName,
  type Program,
} from '../../lib/programs'
import { RhythmFields, draftFrom, draftToSchedule, syncDraft, type RhythmDraft } from '../profile/RhythmEditor'
import { BigNum, Label } from '../ui/f2'
import { askConfirm } from '../ui/ConfirmHost'
import { enter } from '../exercises/muscle'
import { lastDoneLabel } from '../home/PlanPicker'
import { NewPlanSheet } from './NewPlanSheet'
import { openPlanWizard } from '../onboarding/Onboarding'
import type { PlanWithExercises } from '../../types'

const TYPE_SHORT = { flexible: 'Flexibel', weekdays: 'Feste Tage', rotation: 'Reihenfolge' } as const

/**
 * Trainingsplan anlegen oder bearbeiten: Name → Trainingstage auswählen → Rhythmus → speichern.
 * `programId`: 'new' = neuer Plan (wird beim Speichern aktiv), 'active' = der aktive Plan, sonst die ID.
 */
export function ProgramEditor({
  programId,
  focusRhythm = false,
  onClose,
}: {
  programId: string
  focusRhythm?: boolean
  onClose: () => void
}) {
  const st = usePrograms()
  if (!st.ready) return <div className="h-72 animate-pulse rounded-[30px] bg-sand" aria-hidden />
  const program =
    programId === 'new'
      ? null
      : programId === 'active'
        ? st.active
        : (st.programs.find((p) => p.id === programId) ?? null)
  // Unbekannte ID (z. B. gelöscht) → neuer Plan
  return <ProgramEditorInner key={program?.id ?? 'new'} program={program} focusRhythm={focusRhythm} onClose={onClose} />
}

function ProgramEditorInner({
  program,
  focusRhythm,
  onClose,
}: {
  program: Program | null
  focusRhythm: boolean
  onClose: () => void
}) {
  const st = usePrograms()
  const { data: plans } = usePlans()
  const today = trainingDay()
  const { history, lastDone } = useTrainingRhythm(today)
  const isNew = !program
  const isActive = !!program && program.id === st.active?.id
  const list = useMemo(() => plans ?? [], [plans])

  const initialIds = program ? program.dayIds : []
  const [name, setName] = useState(program?.name ?? '')
  const [selected, setSelected] = useState<string[]>(initialIds)
  const [rhythm, setRhythm] = useState<RhythmDraft>(() => draftFrom(program?.schedule ?? null, initialIds))
  const [newDay, setNewDay] = useState(false)
  const [busy, setBusy] = useState(false)
  const rhythmRef = useRef<HTMLElement>(null)

  useEffect(() => {
    if (focusRhythm) rhythmRef.current?.scrollIntoView({ block: 'start' })
  }, [focusRhythm])

  // Ausgewählte Tage in der Reihenfolge der Trainingstage
  const dayIds = useMemo(() => list.map((p) => p.id).filter((id) => selected.includes(id)), [list, selected])
  const days = dayIds.map((id) => list.find((p) => p.id === id)!).filter(Boolean)
  const schedule = restrictSchedule(draftToSchedule(rhythm, dayIds), dayIds)
  const goal = weeklyGoal(schedule)
  // Feste Tage / Reihenfolge brauchen mindestens einen Trainingstag im Rhythmus
  const rhythmOk = rhythm.type === 'flexible' || isConfigured(schedule)
  const canSave = dayIds.length > 0 && rhythmOk
  const fallbackName =
    program?.name ?? (st.programs.length === 0 ? LEGACY_PROGRAM_NAME : `Plan ${st.programs.length + 1}`)
  const finalName = uniqueProgramName(
    name.trim() || fallbackName,
    st.programs.filter((p) => p.id !== program?.id).map((p) => p.name),
  )

  const dirty =
    isNew ||
    finalName !== program!.name ||
    JSON.stringify(dayIds) !== JSON.stringify(program!.dayIds) ||
    JSON.stringify(schedule) !== JSON.stringify(program!.schedule)

  function toggle(id: string) {
    const next = selected.includes(id) ? selected.filter((x) => x !== id) : [...selected, id]
    setSelected(next)
    setRhythm((r) =>
      syncDraft(
        r,
        list.map((p) => p.id).filter((x) => next.includes(x)),
      ),
    )
  }

  async function submit(activate = isNew) {
    if (busy || !canSave) return
    setBusy(true)
    try {
      await st.upsert({ id: program?.id ?? newProgramId(), name: finalName, dayIds, schedule }, activate)
      onClose()
    } finally {
      setBusy(false)
    }
  }

  async function removeProgram() {
    if (!program) return
    const ok = await askConfirm({
      title: `„${program.name}“ löschen?`,
      text: 'Nur der Plan wird gelöscht – deine Trainingstage und Trainings bleiben.',
      confirm: 'Löschen',
      danger: true,
    })
    if (!ok) return
    await st.remove(program.id)
    onClose()
  }

  const kicker = isNew ? 'Neuer Plan' : isActive ? 'Aktiver Plan' : 'Pausiert'

  return (
    <div className="space-y-5">
      {/* Hauptkarte: Name (direkt änderbar) + Kennzahlen */}
      <section
        className="hero relative overflow-hidden bg-cocoa p-5 text-bg dark:bg-sand-light dark:text-cocoa"
        style={enter(0)}
      >
        <div className="flex min-h-10 items-center justify-between gap-3">
          <p className="text-[13px] font-medium text-bg/60 dark:text-cocoa-light">{kicker}</p>
          {program && !isActive && (
            <button
              type="button"
              className="flex h-10 shrink-0 items-center gap-1.5 rounded-[12px] bg-bg/10 px-3.5 text-sm font-semibold transition active:scale-95 dark:bg-white/10"
              onClick={() => submit(true)}
              disabled={busy || !canSave}
            >
              Aktivieren
            </button>
          )}
        </div>
        <label className="group relative -mt-1 flex items-center gap-2">
          <input
            className="min-w-0 flex-1 rounded-xl bg-transparent py-0.5 text-[32px] font-bold leading-tight tracking-[-0.035em] outline-none placeholder:text-bg/40 focus:bg-bg/10 focus:px-2 dark:placeholder:text-cocoa-muted dark:focus:bg-white/10"
            aria-label="Name des Plans"
            placeholder={isNew ? 'Name des Plans' : fallbackName}
            value={name}
            maxLength={60}
            onChange={(e) => setName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') e.currentTarget.blur()
            }}
          />
          <Pencil size={16} className="shrink-0 opacity-50 group-focus-within:hidden" aria-hidden />
        </label>
        <div className="mt-4 flex items-end gap-7">
          <div>
            <BigNum value={dayIds.length} size="lg" />
            <p className="mt-1 text-xs text-bg/60 dark:text-cocoa-light">
              {dayIds.length === 1 ? 'Trainingstag' : 'Trainingstage'}
            </p>
          </div>
          <div>
            <BigNum value={`${goal}×`} size="lg" />
            <p className="mt-1 text-xs text-bg/60 dark:text-cocoa-light">pro Woche</p>
          </div>
          <p className="min-w-0 flex-1 truncate pb-[18px] text-right text-[13px] text-bg/60 dark:text-cocoa-light">
            {TYPE_SHORT[rhythm.type]}
          </p>
        </div>
      </section>

      {/* Trainingstage auswählen */}
      <section className="space-y-2.5" style={enter(1)}>
        <Label className="px-1">Trainingstage</Label>
        <div className="overflow-hidden rounded-[24px] bg-cream">
          {list.length > 0 && (
            <ul className="divide-y divide-sand-dark/40">
              {list.map((p) => (
                <DayRow
                  key={p.id}
                  plan={p}
                  checked={selected.includes(p.id)}
                  meta={meta(p, lastDone.get(p.id), today)}
                  onToggle={() => toggle(p.id)}
                />
              ))}
            </ul>
          )}
          <button
            type="button"
            className={`flex w-full items-center gap-3 px-4 py-3 text-left text-[15px] font-semibold text-cocoa transition active:bg-sand-light ${
              list.length > 0 ? 'border-t border-sand-dark/40' : ''
            }`}
            onClick={() => setNewDay(true)}
          >
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-sand">
              <Plus size={17} strokeWidth={2.5} />
            </span>
            Neuer Trainingstag
          </button>
        </div>
      </section>

      {/* Rhythmus */}
      <section ref={rhythmRef} className="scroll-mt-4 space-y-2.5" style={enter(2)}>
        <Label className="px-1">Rhythmus</Label>
        <RhythmFields
          draft={rhythm}
          onChange={setRhythm}
          days={days.map((d) => ({ id: d.id, name: d.name }))}
          history={history}
          today={today}
        />
      </section>

      {/* Selten: ganze Woche planen lassen (nur neu) bzw. Plan löschen */}
      {isNew ? (
        <button
          className="flex w-full items-center gap-3 rounded-[24px] bg-cream px-4 py-3.5 text-left transition active:bg-sand-light"
          onClick={openPlanWizard}
        >
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-sand text-cocoa">
            <Wand2 size={17} />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-[15px] font-semibold">Lieber planen lassen</span>
            <span className="block truncate text-xs text-cocoa-light">
              Ziel und Tage wählen – alles kommt automatisch
            </span>
          </span>
          <ChevronRight size={16} className="shrink-0 text-cocoa-muted" />
        </button>
      ) : (
        <button
          className="flex w-full items-center justify-center gap-2 py-2 text-sm font-semibold text-cocoa-light active:opacity-60"
          onClick={removeProgram}
          disabled={busy}
        >
          <Trash2 size={15} />
          Plan löschen
        </button>
      )}

      {/* Platz für den festen Speichern-Knopf */}
      <div className="h-16" aria-hidden />
      <div
        className="pointer-events-none fixed inset-x-0 z-10 mx-auto max-w-md px-4"
        style={{ bottom: 'calc(88px + env(safe-area-inset-bottom))' }}
      >
        <button
          className="btn-primary pointer-events-auto h-[54px] w-full gap-2 text-base"
          onClick={() => submit()}
          disabled={busy || !dirty || !canSave}
        >
          {!dirty ? (
            <>
              <Check size={18} strokeWidth={2.5} /> Gespeichert
            </>
          ) : dayIds.length === 0 ? (
            'Wähle Trainingstage aus'
          ) : !rhythmOk ? (
            'Lege Tage im Rhythmus fest'
          ) : isNew ? (
            'Speichern und aktivieren'
          ) : (
            'Speichern'
          )}
        </button>
      </div>

      {newDay && (
        <NewPlanSheet
          onClose={() => setNewDay(false)}
          onCreated={(id) => {
            setNewDay(false)
            const next = [...selected, id]
            setSelected(next)
            setRhythm((r) =>
              syncDraft(
                r,
                [...list.map((p) => p.id), id].filter((x) => next.includes(x)),
              ),
            )
          }}
        />
      )}
    </div>
  )
}

function meta(p: PlanWithExercises, last: string | null | undefined, today: string): string {
  const n = p.exercise_ids.length
  if (n === 0) return 'Noch keine Übungen'
  return `${n} ${n === 1 ? 'Übung' : 'Übungen'} · ${lastDoneLabel(last, today).replace('Zuletzt ', '')}`
}

function DayRow({
  plan,
  checked,
  meta,
  onToggle,
}: {
  plan: PlanWithExercises
  checked: boolean
  meta: string
  onToggle: () => void
}) {
  return (
    <li>
      <button
        type="button"
        role="checkbox"
        aria-checked={checked}
        onClick={onToggle}
        className="flex w-full items-center gap-3 px-4 py-3 text-left transition active:bg-sand-light"
      >
        <span
          className={`grid h-7 w-7 shrink-0 place-items-center rounded-full transition-colors ${
            checked ? 'bg-brand text-on-brand' : 'border-2 border-sand-dark'
          }`}
        >
          {checked && <Check size={15} strokeWidth={3} />}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[15px] font-semibold">{plan.name}</span>
          <span className="block truncate text-xs text-cocoa-light">{meta}</span>
        </span>
      </button>
    </li>
  )
}
