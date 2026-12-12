import { useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import { Activity, ChevronRight } from 'lucide-react'
import { usePrefs } from '../../lib/prefs'
import { useAllSets } from '../../hooks/useWorkouts'
import { workoutMetas } from '../progress/progressUtils'
import { shiftDate, trainingDay } from '../../lib/day'
import { BigNum, Label } from '../ui/f2'

/**
 * Training › Verlauf: Einstieg in die Auswertungen. Kraft & Rekorde als kleine dunkle Kachel
 * (Rekorde der letzten 30 Tage), Ausdauer daneben nur mit Uhr. Erfolge stehen unter Fortschritt.
 */
export function TrainingLinks() {
  const navigate = useNavigate()
  const { hasWatch } = usePrefs()
  const { data: allSets } = useAllSets()

  // Rekorde der letzten 30 Tage (gleiche Zählung wie in der Trainingsliste)
  const prs = useMemo(() => {
    const sets = allSets ?? []
    const from = shiftDate(trainingDay(), -29)
    const dateOf = new Map(sets.map((s) => [s.workout_id, s.date]))
    let n = 0
    for (const [id, m] of workoutMetas(sets)) if ((dateOf.get(id) ?? '') >= from) n += m.prs
    return n
  }, [allSets])

  return (
    <div className={`grid gap-3 ${hasWatch ? 'grid-cols-2' : 'grid-cols-1'}`}>
      <button
        type="button"
        className="ink press flex w-full flex-col justify-between gap-3 rounded-[24px] bg-cocoa p-4 text-left text-bg dark:text-cocoa"
        onClick={() => navigate('/analytics?view=strength')}
      >
        <span className="flex w-full items-center justify-between gap-2">
          <span className="truncate text-[12px] font-semibold uppercase tracking-[0.06em] opacity-60">
            {hasWatch ? 'Kraft' : 'Kraft & Rekorde'}
          </span>
          <ChevronRight size={16} className="shrink-0 opacity-60" />
        </span>
        <span className="block">
          {prs > 0 ? (
            <BigNum value={prs} unit={prs === 1 ? 'Rekord' : 'Rekorde'} />
          ) : (
            <span className="block text-[17px] font-bold leading-tight">Bestwerte</span>
          )}
          <span className="mt-1 block truncate text-xs opacity-60">
            {prs > 0 ? 'in den letzten 30 Tagen' : 'Volumen & Übungen im Vergleich'}
          </span>
        </span>
      </button>
      {hasWatch && (
        <button
          type="button"
          className="card press flex w-full flex-col justify-between gap-3 text-left"
          onClick={() => navigate('/cardio')}
        >
          <span className="flex w-full items-center justify-between gap-2">
            <Label className="truncate">Ausdauer</Label>
            <ChevronRight size={16} className="shrink-0 text-cocoa-muted" />
          </span>
          <span className="flex items-center gap-2.5">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-[14px] bg-sand text-cocoa">
              <Activity size={18} />
            </span>
            <span className="min-w-0 text-[15px] font-semibold leading-tight">Läufe & Touren</span>
          </span>
        </button>
      )}
    </div>
  )
}
