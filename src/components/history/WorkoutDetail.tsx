// Aufgeklappter Tag im Verlauf: Kennzahlen, Sätze je Muskel und die Übungen mit Bildchen und Satz-Kacheln.
import type { ReactNode } from 'react'
import { Flame, Trophy } from 'lucide-react'
import { isPerformed } from '../../lib/analytics'
import { exerciseGroups, sessionClock, setLabel, setsPerMuscle, setSummary, splitParts } from '../../lib/trainingDetail'
import type { KcalEstimate } from '../../lib/trainingKcal'
import type { Exercise, SetWithDate } from '../../types'
import { formatVolume, type WorkoutMeta } from '../progress/progressUtils'
import { ExerciseThumbRow } from '../exercises/ExerciseThumbRow'
import { MuscleSplitBar, MuscleSplitLegend } from '../exercises/MuscleSplit'
import { BigNum, Label } from '../ui/f2'

/** Kleine Kennzahl-Kachel im aufgeklappten Tag. */
function Kpi({ label, value, unit, sub }: { label: string; value: ReactNode; unit?: string; sub?: ReactNode }) {
  return (
    <div className="min-w-0 rounded-2xl bg-sand-light px-3 py-2.5">
      <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-cocoa-muted">{label}</p>
      <BigNum value={value} unit={unit} size="sm" className="mt-1.5" />
      {sub && <p className="tabular mt-1 truncate text-[11px] text-cocoa-muted">{sub}</p>}
    </div>
  )
}

/** Kopf des aufgeklappten Tags: Dauer, Volumen, Sätze – darunter die Sätze je Muskel als Segmente. */
export function WorkoutDayHead({
  sets,
  meta,
  kcal,
  exById,
}: {
  sets: SetWithDate[]
  meta: WorkoutMeta | undefined
  kcal?: KcalEstimate
  exById: Map<string, Exercise>
}) {
  const done = sets.filter(isPerformed)
  if (done.length === 0) return null
  const clock = meta?.minutes != null ? sessionClock(done) : null
  const vol = formatVolume(meta?.volume ?? 0)
  const warm = done.filter((s) => s.set_type === 'warmup').length
  const parts = splitParts(
    setsPerMuscle(done, (id) => exById.get(id)?.muscle_group),
    4,
  )
  const exCount = new Set(done.map((s) => s.exercise_id)).size
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-3 gap-2">
        {meta?.minutes != null ? (
          <Kpi label="Dauer" value={meta.minutes} unit="min" sub={clock && `${clock.from}–${clock.to}`} />
        ) : (
          <Kpi label="Übungen" value={exCount} />
        )}
        <Kpi
          label="Volumen"
          value={vol.replace(/ (t|kg)$/, '')}
          unit={vol.endsWith(' t') ? 't' : 'kg'}
          sub={kcal ? (kcal.source === 'estimate' ? `${kcal.lo}–${kcal.hi} kcal` : `${kcal.kcal} kcal`) : undefined}
        />
        <Kpi
          label="Sätze"
          value={meta?.sets ?? done.length}
          sub={
            warm > 0
              ? `${warm} ${warm === 1 ? 'Aufwärmsatz' : 'Aufwärmsätze'}`
              : meta?.minutes != null
                ? `${exCount} ${exCount === 1 ? 'Übung' : 'Übungen'}`
                : undefined
          }
        />
      </div>
      {parts.length > 0 && (
        <div>
          <Label>Sätze je Muskel</Label>
          <MuscleSplitBar parts={parts} units className="mt-2" />
          <MuscleSplitLegend parts={parts} values className="mt-2" />
        </div>
      )}
    </div>
  )
}

/** Satz-Kacheln: Gewicht × Wdh.; Aufwärmen dezent, Rekord im Akzent. */
export function SetTiles({ sets, records }: { sets: SetWithDate[]; records: ReadonlySet<string> }) {
  const done = sets.filter(isPerformed)
  if (done.length === 0) return null
  return (
    <span className="flex flex-wrap gap-1">
      {done.map((s) => {
        const pr = records.has(s.id)
        const warm = s.set_type === 'warmup'
        const tone = pr
          ? 'bg-brand text-on-brand'
          : warm
            ? 'text-cocoa-muted ring-1 ring-inset ring-sand-dark'
            : 'bg-sand text-cocoa'
        const kind = warm ? 'Aufwärmen' : s.set_type === 'drop' ? 'Dropsatz' : null
        return (
          <span
            key={s.id}
            className={`tabular inline-flex h-7 items-center gap-1 rounded-[8px] px-2 text-[12px] font-semibold ${tone}`}
            title={[kind, pr && 'Rekord', s.to_failure && 'bis Versagen'].filter(Boolean).join(' · ') || undefined}
          >
            {pr && <Trophy size={11} strokeWidth={2.6} aria-label="Rekord" />}
            {kind && (
              <span className={`text-[10px] font-bold ${pr ? 'opacity-80' : 'text-cocoa-muted'}`} aria-label={kind}>
                {warm ? 'A' : 'D'}
              </span>
            )}
            {setLabel(s)}
            {s.to_failure && <Flame size={11} className="opacity-60" aria-label="bis Versagen" />}
          </span>
        )
      })}
    </span>
  )
}

/** Übungen des Tages: Bildchen, Name, Muskel · „3 × 8 · 80 kg“, Satz-Kacheln. Antippen → Übungsdetail. */
export function WorkoutDayExercises({
  sets,
  exById,
  records,
  onOpen,
}: {
  sets: SetWithDate[]
  exById: Map<string, Exercise>
  records: ReadonlySet<string>
  onOpen: (exerciseId: string) => void
}) {
  const groups = exerciseGroups(sets)
  if (groups.length === 0) return <p className="text-sm text-cocoa-muted">Keine Sätze.</p>
  return (
    <ul className="divide-y divide-sand-dark/40">
      {groups.map(({ exerciseId, sets: list }, i) => {
        const ex = exById.get(exerciseId)
        const summary = setSummary(list)
        const sub = [ex?.muscle_group, summary ?? (list.some(isPerformed) ? null : 'nicht gemacht')]
          .filter(Boolean)
          .join(' · ')
        return (
          <li
            key={exerciseId}
            className="anim-rise py-0.5 first:pt-0 last:pb-0"
            style={{ animationDelay: `${Math.min(i, 8) * 40}ms` }}
          >
            <ExerciseThumbRow
              exercise={ex}
              name={ex?.name ?? 'Übung'}
              muscle={ex?.muscle_group}
              sub={sub || undefined}
              onClick={ex ? () => onOpen(exerciseId) : undefined}
            >
              {list.some(isPerformed) && <SetTiles sets={list} records={records} />}
            </ExerciseThumbRow>
          </li>
        )
      })}
    </ul>
  )
}
