import { useMemo, type CSSProperties } from 'react'
import { MUSCLE_CATEGORY, onlyWorking, type MovementCategory } from '../../lib/analytics'
import { shiftDate, trainingDay } from '../../lib/day'
import type { Exercise, SetWithDate } from '../../types'
import { BigNum } from '../ui/f2'
import { CoverageBar } from './MuscleBits'
import { CATEGORY_LABEL, CATEGORY_ORDER } from './muscle'

/**
 * Hauptkarte der Übungsliste: wie viele Übungen, wie viele davon gerade im Einsatz (30 Tage),
 * und wie sich die eigenen Übungen auf Drücken/Ziehen/Beine/Rumpf verteilen.
 */
export function ExercisesHero({
  exercises,
  setsByExercise,
  style,
}: {
  exercises: Exercise[]
  setsByExercise: Map<string, SetWithDate[]>
  style?: CSSProperties
}) {
  const { active, groups, shares } = useMemo(() => {
    const from = shiftDate(trainingDay(), -29)
    const active = exercises.filter((e) => onlyWorking(setsByExercise.get(e.id) ?? []).some((s) => s.date >= from))
    const groups = new Set(exercises.map((e) => e.muscle_group)).size
    const byCat = new Map<MovementCategory, number>()
    for (const e of exercises) {
      const c = MUSCLE_CATEGORY[e.muscle_group] ?? 'other'
      byCat.set(c, (byCat.get(c) ?? 0) + 1)
    }
    const total = exercises.length || 1
    const shares = CATEGORY_ORDER.filter((c) => byCat.has(c)).map((c) => ({
      category: c,
      share: (byCat.get(c) ?? 0) / total,
    }))
    return { active: active.length, groups, shares }
  }, [exercises, setsByExercise])

  const n = exercises.length
  return (
    <section
      className="hero relative overflow-hidden bg-cocoa p-5 text-bg shadow-[0_18px_40px_-20px_rgb(0_0_0/0.5)] dark:bg-sand-light dark:text-cocoa dark:shadow-none"
      style={style}
    >
      <p className="text-[13px] font-medium text-bg/60 dark:text-cocoa-light">Deine Übungen</p>
      <div className="mt-2 flex items-end gap-6">
        <div>
          <BigNum value={n} size="xl" />
          <p className="mt-1.5 text-xs text-bg/60 dark:text-cocoa-light">{n === 1 ? 'Übung' : 'Übungen'}</p>
        </div>
        <div>
          <BigNum value={active} />
          <p className="mt-1.5 text-xs text-bg/60 dark:text-cocoa-light">trainiert (30 T.)</p>
        </div>
        <div>
          <BigNum value={groups} />
          <p className="mt-1.5 text-xs text-bg/60 dark:text-cocoa-light">
            {groups === 1 ? 'Muskelgruppe' : 'Muskelgruppen'}
          </p>
        </div>
      </div>
      {shares.length > 0 && (
        <>
          <CoverageBar shares={shares} onDark className="mt-5" />
          <p className="tabular mt-2 truncate text-[11px] text-bg/60 dark:text-cocoa-light">
            {shares.map((s) => `${CATEGORY_LABEL[s.category]} ${Math.round(s.share * 100)} %`).join(' · ')}
          </p>
        </>
      )}
    </section>
  )
}
