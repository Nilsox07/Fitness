import { useMemo, type CSSProperties, type ReactNode } from 'react'
import { ChevronRight } from 'lucide-react'
import { figureForExercise } from '../../lib/figure/catalog'
import type { Exercise, MuscleGroup } from '../../types'
import { ExerciseAnimation } from '../library/ExerciseAnimation'

/**
 * Kleines Übungsbild: Standbild der Figur aus der Ausführungs-Animation (keine laufende Animation),
 * ohne Figur das Muskel-Kürzel. Abgerundetes Rechteck auf grauem Grund.
 */
export function ExerciseThumb({
  exercise,
  muscle,
  className = 'h-12 w-12',
}: {
  exercise: Pick<Exercise, 'id' | 'name'> | null | undefined
  muscle?: MuscleGroup | null
  className?: string
}) {
  const fig = useMemo(() => figureForExercise(exercise ?? null), [exercise])
  return (
    <ExerciseAnimation
      figure={fig}
      muscle={muscle ?? null}
      alt=""
      still
      className={`shrink-0 rounded-[14px] ${className}`}
    />
  )
}

/**
 * Übungs-Zeile mit Bildchen – gemeinsam für den Verlauf (aufgeklappter Tag) und die Trainingstage (Pläne):
 * Bild, Name, eine Zeile darunter (`sub`) und optional weitere Inhalte (`children`, z. B. Satz-Kacheln).
 * Mit `onClick` ist die ganze Zeile ein Knopf (z. B. zur Übungsdetailseite).
 */
export function ExerciseThumbRow({
  exercise,
  name,
  muscle,
  sub,
  right,
  children,
  onClick,
  className = '',
  style,
}: {
  exercise: Pick<Exercise, 'id' | 'name'> | null | undefined
  name: string
  muscle?: MuscleGroup | null
  sub?: ReactNode
  /** Rechts neben dem Text (vor dem Pfeil), z. B. ein Kennzeichen */
  right?: ReactNode
  children?: ReactNode
  onClick?: () => void
  className?: string
  style?: CSSProperties
}) {
  const body = (
    <>
      <ExerciseThumb exercise={exercise} muscle={muscle} />
      <span className="min-w-0 flex-1">
        <span className="flex min-h-12 flex-col justify-center">
          <span className="block truncate text-[15px] font-semibold leading-snug text-cocoa">{name}</span>
          {sub && <span className="tabular block truncate text-xs text-cocoa-light">{sub}</span>}
        </span>
        {children && <span className="mt-1 block">{children}</span>}
      </span>
      {right && <span className="flex h-12 shrink-0 items-center">{right}</span>}
      {onClick && (
        <span className="flex h-12 shrink-0 items-center">
          <ChevronRight size={17} className="text-cocoa-muted" />
        </span>
      )}
    </>
  )
  const cls = `flex w-full items-start gap-3 text-left ${className}`
  return onClick ? (
    <button
      type="button"
      onClick={onClick}
      className={`${cls} -mx-2 w-[calc(100%+1rem)] rounded-2xl px-2 py-2 transition-colors active:bg-sand-light`}
      style={style}
    >
      {body}
    </button>
  ) : (
    <div className={`${cls} py-2`} style={style}>
      {body}
    </div>
  )
}
