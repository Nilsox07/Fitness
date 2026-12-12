import { useMemo, useState, type ReactElement, type ReactNode } from 'react'
import {
  CalendarPlus,
  Check,
  ChevronDown,
  Clock,
  Flame,
  Share2,
  Layers,
  Pencil,
  Plus,
  Trash2,
  Trophy,
  X,
} from 'lucide-react'
import { useSearchParams } from 'react-router-dom'
import { usePrefs } from '../lib/prefs'
import { useExercises } from '../hooks/useExercises'
import {
  newId,
  useAddSet,
  useAllSets,
  useCreateWorkout,
  useDeleteWorkout,
  useUpdateSet,
  useWorkouts,
} from '../hooks/useWorkouts'
import { placeForType, renumberedSets } from '../lib/workoutSession'
import { FoodDays } from '../components/FoodDays'
import { dayLabel, trainingDay } from '../lib/day'
import { EditableSetRow } from '../components/EditableSetRow'
import { frequencyStats, isPerformed, sessionDates, setVolume } from '../lib/analytics'
import { SectionLabel } from '../components/progress/ProgressHeader'
import { TabHeader } from '../components/ui/TabHeader'
import { BigNum } from '../components/ui/f2'
import { lastWeeks, weeklySum } from '../lib/progressSeries'
import { MonthHeatmap } from '../components/progress/MonthHeatmap'
import {
  formatVolume,
  mondayOf,
  weekGroupLabel,
  workoutMetas,
  type WorkoutMeta,
} from '../components/progress/progressUtils'
import { enter } from '../components/home/motion'
import type { Exercise, SetWithDate, Workout } from '../types'
import { useTrainingKcal } from '../hooks/useTrainingKcal'
import { ActivitiesCard } from '../components/activity/ActivitiesCard'
import { ShareSheet } from '../components/share/ShareSheet'
import { workoutShare, type ShareContent } from '../lib/shareCard'
import { kcalText, type KcalEstimate } from '../lib/trainingKcal'
import { askConfirm } from '../components/ui/ConfirmHost'

export default function History({ embedded = false, extra }: { embedded?: boolean; extra?: ReactNode } = {}) {
  // Bereich kommt aus dem Link (?view=food|training); ohne Angabe: Training
  const { showNutrition } = usePrefs()
  const [params] = useSearchParams()
  const showFood = params.get('view') === 'food' && showNutrition
  const { data: workouts, isLoading } = useWorkouts()
  const { data: exercises } = useExercises()
  const { data: allSets } = useAllSets()
  const deleteWorkout = useDeleteWorkout()
  const addSet = useAddSet()
  const updateSet = useUpdateSet()
  const [openId, setOpenId] = useState<string | null>(null)
  const [editId, setEditId] = useState<string | null>(null)
  const createWorkout = useCreateWorkout()
  const [backfill, setBackfill] = useState(false)
  // Standard = heutiger Trainings-Tag (Wechsel um 4 Uhr, wie im Training)
  const [backfillDate, setBackfillDate] = useState(() => trainingDay())

  /** Vergessenes Training nachtragen (oder bestehendes an dem Tag öffnen). */
  function startBackfill() {
    const existing = workouts?.find((w) => w.date === backfillDate)
    setBackfill(false)
    if (existing) {
      setOpenId(existing.id)
      setEditId(existing.id)
      return
    }
    // ID im Client erzeugen → sofort öffnen (auch offline, ohne auf den Server zu warten)
    const id = newId()
    createWorkout.mutate({ id, date: backfillDate })
    setOpenId(id)
    setEditId(id)
  }

  const exName = (id: string) => exercises?.find((e) => e.id === id)?.name ?? 'Übung'

  function addSetToGroup(workoutId: string, ex: Exercise, exSets: SetWithDate[]) {
    const sorted = [...exSets].sort((a, b) => a.set_number - b.set_number)
    const last = sorted[sorted.length - 1]
    const next = exSets.reduce((m, s) => Math.max(m, s.set_number), 0) + 1
    addSet.mutate({
      workout_id: workoutId,
      exercise_id: ex.id,
      set_number: next,
      reps: last?.reps ?? ex.target_rep_min,
      weight: last?.weight ?? 20,
      reps_right: ex.unilateral ? (last?.reps_right ?? last?.reps ?? ex.target_rep_min) : null,
      weight_right: ex.unilateral ? (last?.weight_right ?? last?.weight ?? 20) : null,
      set_type: last?.set_type ?? 'working',
      to_failure: last?.to_failure ?? true,
    })
  }

  function addExerciseToWorkout(workoutId: string, exId: string) {
    const ex = exercises?.find((e) => e.id === exId)
    if (!ex) return
    addSet.mutate({
      workout_id: workoutId,
      exercise_id: exId,
      set_number: 1,
      reps: ex.target_rep_min,
      weight: 20,
      reps_right: ex.unilateral ? ex.target_rep_min : null,
      weight_right: ex.unilateral ? 20 : null,
      set_type: 'working',
      to_failure: true,
    })
  }

  /** Aufgeklappter Inhalt eines Trainings: Sätze je Übung, Bearbeiten, Übung hinzufügen. */
  function renderSets(w: Workout, sets: SetWithDate[], editing: boolean) {
    const groups = Object.entries(
      sets.reduce<Record<string, SetWithDate[]>>((acc, s) => {
        ;(acc[s.exercise_id] ??= []).push(s)
        return acc
      }, {}),
    )
    return (
      <>
        {groups.map(([exId, exSets]) => {
          const ex = exercises?.find((e) => e.id === exId)
          const sorted = [...exSets].sort((a, b) => a.set_number - b.set_number)
          return (
            <div key={exId} className="space-y-1.5">
              <div className="text-[15px] font-semibold">{exName(exId)}</div>
              {editing && ex ? (
                <>
                  {sorted.map((s, i) => (
                    <EditableSetRow
                      key={s.id}
                      set={s}
                      exercise={ex}
                      workingNo={String(sorted.slice(0, i + 1).filter((x) => x.set_type === 'working').length)}
                      onMoveTo={(to) => renumberedSets(sorted, i, to).forEach((p) => updateSet.mutate(p))}
                      onChangeType={(t) => {
                        updateSet.mutate({ id: s.id, set_type: t })
                        placeForType(
                          sorted.map((x) => (x.id === s.id ? { ...x, set_type: t } : x)),
                          s.id,
                          t,
                        ).forEach((p) => updateSet.mutate(p))
                      }}
                      order={sorted.map((x, j) => ({
                        id: x.id,
                        type: x.set_type,
                        badge: String(sorted.slice(0, j + 1).filter((y) => y.set_type === 'working').length),
                        weight: x.weight,
                        reps: x.reps,
                      }))}
                      onMove={{
                        up: i > 0 ? () => renumberedSets(sorted, i, i - 1).forEach((p) => updateSet.mutate(p)) : null,
                        down:
                          i < sorted.length - 1
                            ? () => renumberedSets(sorted, i, i + 1).forEach((p) => updateSet.mutate(p))
                            : null,
                      }}
                    />
                  ))}
                  <button
                    className="btn-ghost flex h-10 w-full items-center justify-center gap-1.5 text-sm rounded-[12px]"
                    onClick={() => addSetToGroup(w.id, ex, exSets)}
                  >
                    <Plus size={16} /> Satz
                  </button>
                </>
              ) : (
                <div className="tabular text-sm text-cocoa-light">
                  {sorted.map((s, i) => {
                    const prefix = s.set_type === 'warmup' ? 'Aufw. ' : s.set_type === 'drop' ? 'Drop ' : ''
                    const text =
                      (s.duration_s ?? 0) > 0 && s.reps <= 0
                        ? `${prefix}${s.duration_s} s`
                        : s.reps_right != null
                          ? `${prefix}L ${s.reps}×${s.weight} / R ${s.reps_right}×${s.weight_right}kg`
                          : `${prefix}${s.reps}×${s.weight}kg`
                    return (
                      <span key={s.id}>
                        {i > 0 && ' · '}
                        {text}
                        {s.to_failure && (
                          <Flame
                            size={12}
                            className="ml-0.5 inline-block align-[-1px] text-cocoa-muted"
                            aria-label="bis Versagen"
                          />
                        )}
                      </span>
                    )
                  })}
                </div>
              )}
            </div>
          )
        })}

        {editing && (
          <div>
            <label className="label">Übung hinzufügen</label>
            <select
              className="input"
              value=""
              onChange={(e) => {
                if (e.target.value) addExerciseToWorkout(w.id, e.target.value)
              }}
            >
              <option value="">— wählen —</option>
              {exercises?.map((ex) => (
                <option key={ex.id} value={ex.id}>
                  {ex.name}
                </option>
              ))}
            </select>
          </div>
        )}

        {sets.length === 0 && !editing && <p className="text-sm text-cocoa-muted">Keine Sätze.</p>}
      </>
    )
  }

  if (showFood) {
    return (
      <div className="space-y-4">
        <FoodDays />
      </div>
    )
  }

  return (
    <NewHistory
      workouts={workouts}
      allSets={allSets ?? []}
      exName={exName}
      isLoading={isLoading}
      openId={openId}
      editId={editId}
      setOpenId={setOpenId}
      setEditId={setEditId}
      onDelete={(id) => deleteWorkout.mutate(id)}
      renderSets={renderSets}
      backfill={backfill}
      setBackfill={setBackfill}
      embedded={embedded}
      extra={extra}
      backfillDate={backfillDate}
      setBackfillDate={setBackfillDate}
      startBackfill={startBackfill}
    />
  )
}

// ---------------------------------------------------------------------------
// Kalender-Heatmap + Trainings nach Wochen gruppiert
// ---------------------------------------------------------------------------

function NewHistory({
  workouts,
  allSets,
  exName,
  isLoading,
  openId,
  editId,
  setOpenId,
  setEditId,
  onDelete,
  renderSets,
  backfill,
  setBackfill,
  backfillDate,
  setBackfillDate,
  startBackfill,
  embedded = false,
  extra,
}: {
  embedded?: boolean
  extra?: ReactNode
  workouts: Workout[] | undefined
  allSets: SetWithDate[]
  exName: (id: string) => string
  isLoading: boolean
  openId: string | null
  editId: string | null
  setOpenId: (id: string | null) => void
  setEditId: (id: string | null) => void
  onDelete: (id: string) => void
  renderSets: (w: Workout, sets: SetWithDate[], editing: boolean) => ReactElement
  backfill: boolean
  setBackfill: (v: boolean) => void
  backfillDate: string
  setBackfillDate: (d: string) => void
  startBackfill: () => void
}) {
  const today = trainingDay()

  const setsByWorkout = useMemo(() => {
    const m = new Map<string, SetWithDate[]>()
    for (const s of allSets) {
      const list = m.get(s.workout_id)
      if (list) list.push(s)
      else m.set(s.workout_id, [s])
    }
    return m
  }, [allSets])
  const metas = useMemo(() => workoutMetas(allSets), [allSets])
  const kcalBy = useTrainingKcal().byWorkout

  const volumeByDate = useMemo(() => {
    const m = new Map<string, number>()
    for (const s of allSets) {
      if (!isPerformed(s)) continue
      m.set(s.date, (m.get(s.date) ?? 0) + setVolume(s))
    }
    return m
  }, [allSets])

  const freq = useMemo(() => frequencyStats(sessionDates(allSets)), [allSets])
  const [share, setShare] = useState<{ date: string; content: ShareContent } | null>(null)
  const lastDate = (workouts ?? []).reduce((m, w) => (w.date > m ? w.date : m), '')

  const groups = useMemo(() => {
    const out: { key: string; label: string; items: Workout[] }[] = []
    // Neueste zuerst – nicht auf die Sortierung der Antwort verlassen
    const sorted = [...(workouts ?? [])].sort(
      (a, b) => b.date.localeCompare(a.date) || (b.created_at ?? '').localeCompare(a.created_at ?? ''),
    )
    for (const w of sorted) {
      const key = mondayOf(w.date)
      const last = out[out.length - 1]
      if (last && last.key === key) last.items.push(w)
      else out.push({ key, label: weekGroupLabel(w.date, today), items: [w] })
    }
    return out
  }, [workouts, today])

  function pickDay(date: string) {
    const w = workouts?.find((x) => x.date === date)
    if (!w) return
    setOpenId(w.id)
    requestAnimationFrame(() =>
      document.getElementById(`workout-${w.id}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' }),
    )
  }

  const n = freq.totalSessions
  const perWeek = freq.sessionsPerWeek.toLocaleString('de-DE', { maximumFractionDigits: 1 })
  const perWeekSeries = useMemo(
    () =>
      weeklySum(
        sessionDates(allSets).map((date) => ({ date, value: 1 })),
        lastWeeks(today, 8),
      ),
    [allSets, today],
  )
  let idx = 2

  return (
    <div className="space-y-4">
      {embedded ? null : (
        <TabHeader
          style={enter(0)}
          overline="Alle Trainings"
          title="Verlauf"
          icon={
            <button
              type="button"
              className={`grid h-11 w-11 place-items-center rounded-full transition active:scale-90 ${
                backfill ? 'bg-cocoa text-bg' : 'bg-cream text-cocoa'
              }`}
              onClick={() => setBackfill(!backfill)}
              aria-label={backfill ? 'Nachtragen abbrechen' : 'Training nachtragen'}
              aria-expanded={backfill}
              title="Training nachtragen"
            >
              {backfill ? <X size={19} /> : <CalendarPlus size={19} />}
            </button>
          }
        />
      )}

      {!embedded && backfill && (
        <div className="card anim-fade space-y-2.5">
          <p className="text-[15px] font-semibold">Training nachtragen am</p>
          <div className="flex items-center gap-2">
            <input
              type="date"
              className="input flex-1"
              value={backfillDate}
              max={trainingDay()}
              onChange={(e) => setBackfillDate(e.target.value)}
            />
            <button className="btn-primary h-12 shrink-0" onClick={startBackfill} disabled={!backfillDate}>
              Los
            </button>
          </div>
        </div>
      )}

      {/* Hauptkarte: Trainings gesamt, Schnitt, Serie + Säulen der letzten 8 Wochen */}
      {n > 0 && (
        <section
          className="hero relative overflow-hidden bg-cocoa p-5 text-bg shadow-[0_18px_40px_-20px_rgb(0_0_0/0.5)] dark:bg-sand-light dark:text-cocoa dark:shadow-none"
          style={enter(1)}
        >
          <div className="flex items-end justify-between gap-4">
            <div className="flex items-end gap-6">
              <div>
                <BigNum value={n} size="xl" />
                <p className="mt-1.5 text-xs text-bg/60 dark:text-cocoa-light">{n === 1 ? 'Training' : 'Trainings'}</p>
              </div>
              <div>
                <BigNum value={perWeek} unit="/Wo" />
                <p className="mt-1.5 text-xs text-bg/60 dark:text-cocoa-light">Schnitt</p>
              </div>
              {freq.weekStreak > 0 && (
                <div>
                  <BigNum value={freq.weekStreak} unit="Wo" />
                  <p className="mt-1.5 text-xs text-bg/60 dark:text-cocoa-light">Serie</p>
                </div>
              )}
            </div>
          </div>
          <WeekColumns values={perWeekSeries} />
          <p className="mt-1.5 flex justify-between text-[11px] text-bg/50 dark:text-cocoa-muted">
            <span>vor 8 Wochen</span>
            <span>diese Woche</span>
          </p>
        </section>
      )}

      {embedded && (
        <>
          <button
            type="button"
            className={`flex h-11 w-full items-center justify-center gap-2 rounded-[14px] text-[14px] font-semibold transition active:scale-[0.98] ${
              backfill ? 'bg-cocoa text-bg' : 'bg-cream text-cocoa'
            }`}
            onClick={() => setBackfill(!backfill)}
            aria-expanded={backfill}
          >
            {backfill ? <X size={16} /> : <CalendarPlus size={16} />}
            {backfill ? 'Nachtragen abbrechen' : 'Training nachtragen'}
          </button>
          {backfill && (
            <div className="card anim-fade space-y-2.5">
              <p className="text-[15px] font-semibold">Training nachtragen am</p>
              <div className="flex items-center gap-2">
                <input
                  type="date"
                  className="input flex-1"
                  value={backfillDate}
                  max={trainingDay()}
                  onChange={(e) => setBackfillDate(e.target.value)}
                />
                <button className="btn-primary h-12 shrink-0" onClick={startBackfill} disabled={!backfillDate}>
                  Los
                </button>
              </div>
            </div>
          )}
        </>
      )}

      {/* Reihenfolge: Eintragen (Aktion) → Kalender → Auswertungen (dunkle Kachel) → alle Trainings */}
      <ActivitiesCard days={30} style={enter(1)} />

      {volumeByDate.size > 0 && <MonthHeatmap today={today} volumeByDate={volumeByDate} onPick={pickDay} index={1} />}

      {embedded && extra}

      {isLoading && <p className="text-cocoa-light">Lädt…</p>}

      {groups.map((g) => {
        const groupVolume = g.items.reduce((s, w) => s + (metas.get(w.id)?.volume ?? 0), 0)
        return (
          <section key={g.key} style={enter(Math.min(idx++, 8))}>
            <SectionLabel
              right={
                <span className="tabular text-[11px] text-cocoa-muted">
                  {g.items.length} {g.items.length === 1 ? 'Training' : 'Trainings'}
                  {groupVolume > 0 && ` · ${formatVolume(groupVolume)}`}
                </span>
              }
            >
              {g.label}
            </SectionLabel>
            <ul className="space-y-2">
              {g.items.map((w) => (
                <WorkoutCard
                  key={w.id}
                  workout={w}
                  today={today}
                  meta={metas.get(w.id)}
                  kcal={kcalBy.get(w.id)}
                  names={(metas.get(w.id)?.exerciseIds ?? []).map(exName)}
                  open={openId === w.id}
                  editing={editId === w.id}
                  onToggle={() => {
                    const isOpen = openId === w.id
                    setOpenId(isOpen ? null : w.id)
                    if (isOpen) setEditId(null)
                  }}
                  onEdit={() => setEditId(editId === w.id ? null : w.id)}
                  onDelete={() => {
                    void askConfirm({
                      title: 'Dieses Training löschen?',
                      text: 'Alle Sätze dieses Trainings werden entfernt.',
                      confirm: 'Löschen',
                      danger: true,
                    }).then((ok) => ok && onDelete(w.id))
                  }}
                  onShare={() => {
                    const m = metas.get(w.id)
                    if (!m) return
                    setShare({
                      date: w.date,
                      content: workoutShare({
                        title: w.name,
                        date: new Date(w.date + 'T12:00:00'),
                        volumeKg: m.volume,
                        sets: m.sets,
                        exercises: m.exerciseIds.length,
                        minutes: m.minutes ?? null,
                        // Serie nur beim letzten Training aussagekräftig
                        weekStreak: w.date === lastDate ? freq.weekStreak : 0,
                        record: m.prs > 0 ? (m.prs === 1 ? 'Rekord' : `${m.prs} Rekorde`) : null,
                      }),
                    })
                  }}
                >
                  {renderSets(w, setsByWorkout.get(w.id) ?? [], editId === w.id)}
                </WorkoutCard>
              ))}
            </ul>
          </section>
        )
      })}

      {workouts?.length === 0 && (
        <div className="card flex flex-col items-center gap-2 py-6 text-center">
          <div className="grid h-12 w-12 place-items-center rounded-full bg-sand text-cocoa">
            <CalendarPlus size={22} />
          </div>
          <p className="text-sm text-cocoa-light">Noch keine Trainings erfasst.</p>
        </div>
      )}

      {share && (
        <ShareSheet
          content={share.content}
          mood="proud"
          filename={`training-${share.date}`}
          onClose={() => setShare(null)}
        />
      )}
    </div>
  )
}

/** Trainings je Woche als Säulen auf der dunklen Hauptkarte; die aktuelle Woche im Akzent. */
function WeekColumns({ values }: { values: number[] }) {
  const max = Math.max(1, ...values)
  return (
    <div className="mt-4 flex h-14 items-end gap-1.5" aria-hidden>
      {values.map((v, i) => (
        <span
          key={i}
          className={`anim-grow-y flex-1 rounded-full ${
            i === values.length - 1 ? 'bg-brand' : 'bg-bg/15 dark:bg-white/10'
          }`}
          style={{ height: `${Math.max(10, (v / max) * 100)}%`, animationDelay: `${120 + i * 45}ms` }}
        />
      ))}
    </div>
  )
}

function Stat({ icon, children, className = '' }: { icon: ReactElement; children: ReactNode; className?: string }) {
  return (
    <span className={`flex items-center gap-1 ${className}`}>
      {icon}
      {children}
    </span>
  )
}

function WorkoutCard({
  workout: w,
  today,
  meta,
  kcal,
  names,
  open,
  editing,
  onToggle,
  onEdit,
  onDelete,
  onShare,
  children,
}: {
  workout: Workout
  today: string
  meta: WorkoutMeta | undefined
  kcal?: KcalEstimate
  names: string[]
  open: boolean
  editing: boolean
  onToggle: () => void
  onEdit: () => void
  onDelete: () => void
  onShare: () => void
  children: ReactNode
}) {
  const sets = meta?.sets ?? 0
  const label = dayLabel(w.date, today)
  const long = new Date(w.date + 'T00:00:00').toLocaleDateString('de-DE', { day: 'numeric', month: 'long' })

  return (
    <li id={`workout-${w.id}`} className="card scroll-mt-20">
      <button className="flex w-full items-start gap-3 text-left" onClick={onToggle} aria-expanded={open}>
        <span className="min-w-0 flex-1">
          <span className="flex items-baseline gap-2">
            <span className="truncate text-[17px] font-semibold tracking-[-0.01em]">{label}</span>
            {(label === 'Heute' || label === 'Gestern') && (
              <span className="shrink-0 text-xs text-cocoa-muted">{long}</span>
            )}
            {w.name && <span className="truncate text-xs text-cocoa-muted">· {w.name}</span>}
          </span>
          <span className="tabular mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-cocoa-light">
            {sets === 0 ? (
              <span className="text-cocoa-muted">Keine Sätze</span>
            ) : (
              <>
                {meta?.minutes != null && (
                  <Stat icon={<Clock size={12} className="text-cocoa-muted" />}>{meta.minutes} Min</Stat>
                )}
                <Stat icon={<Layers size={12} className="text-cocoa-muted" />}>
                  {sets} {sets === 1 ? 'Satz' : 'Sätze'}
                </Stat>
                {kcal && <Stat icon={<Flame size={12} className="text-cocoa-muted" />}>{kcalText(kcal)}</Stat>}
                {(meta?.prs ?? 0) > 0 && (
                  <Stat icon={<Trophy size={12} strokeWidth={2.5} />} className="font-semibold text-brand">
                    {meta!.prs} {meta!.prs === 1 ? 'Rekord' : 'Rekorde'}
                  </Stat>
                )}
              </>
            )}
          </span>
        </span>
        {(meta?.volume ?? 0) > 0 && (
          <BigNum
            className="shrink-0 pt-0.5"
            size="sm"
            value={formatVolume(meta!.volume).replace(/ (t|kg)$/, '')}
            unit={formatVolume(meta!.volume).endsWith(' t') ? 't' : 'kg'}
          />
        )}
        <ChevronDown
          size={18}
          className={`mt-1 shrink-0 text-cocoa-muted transition-transform duration-200 ${open ? 'rotate-180' : ''}`}
        />
      </button>

      {names.length > 0 && !open && (
        <button className="mt-2.5 flex w-full flex-wrap gap-1.5 text-left" onClick={onToggle} tabIndex={-1}>
          {names.slice(0, 3).map((n, i) => (
            <span
              key={i}
              className="max-w-[60%] truncate rounded-[8px] bg-sand px-2.5 py-0.5 text-[11px] font-medium text-cocoa"
            >
              {n}
            </span>
          ))}
          {names.length > 3 && (
            <span className="rounded-[8px] bg-sand px-2 py-0.5 text-[11px] text-cocoa-muted">+{names.length - 3}</span>
          )}
        </button>
      )}

      {open && (
        <div className="anim-fade mt-3 space-y-3 border-t border-sand-dark/40 pt-3">
          <div className="flex items-center justify-between gap-2">
            <button
              className="flex h-10 items-center gap-1.5 rounded-[10px] px-2 text-sm text-cocoa-muted hover:text-red-500 dark:hover:text-red-400"
              onClick={onDelete}
              aria-label="Training löschen"
            >
              <Trash2 size={15} />
              Löschen
            </button>
            <div className="flex items-center gap-1.5">
              {sets > 0 && !editing && (
                <button
                  className="btn-ghost flex h-10 items-center gap-1.5 px-4 text-sm rounded-[12px]"
                  onClick={onShare}
                >
                  <Share2 size={16} />
                  Teilen
                </button>
              )}
              <button
                className={`btn flex h-10 items-center gap-1.5 px-4 text-sm ${editing ? 'bg-cocoa text-bg' : 'bg-sand text-cocoa'} rounded-[12px]`}
                onClick={onEdit}
              >
                {editing ? <Check size={16} /> : <Pencil size={16} />}
                {editing ? 'Fertig' : 'Bearbeiten'}
              </button>
            </div>
          </div>
          {children}
        </div>
      )}
    </li>
  )
}
