import { Check, RotateCcw, Save, TriangleAlert } from 'lucide-react'
import { BigNum, Label } from '../ui/f2'
import { MyBuddy } from '../buddy/MyBuddy'
import { useBodyWeights } from '../../hooks/useBodyWeight'
import { useNutritionSettings } from '../../hooks/useNutrition'
import type { LibraryExercise } from '../../lib/exerciseLibrary'
import { estimateKcal, mmss, type QuickWorkout } from '../../lib/quickWorkout'
import { enter } from '../exercises/muscle'
import type { QuickResult } from './QuickPlayer'
import { useSaveQuickWorkout } from './useSaveQuickWorkout'

const FALLBACK_KG = 75

/** Körpergewicht: letzter Eintrag, sonst Ernährungs-Einstellungen, sonst 75 kg. */
function useBodyKg(): number {
  const { data: weights } = useBodyWeights()
  const { data: settings } = useNutritionSettings()
  const latest = weights?.length ? weights[weights.length - 1].weight_kg : null
  const kg = latest ?? settings?.weight_kg ?? FALLBACK_KG
  return Number.isFinite(kg) && kg > 0 ? kg : FALLBACK_KG
}

/** Abschluss: Buddy jubelt, Zusammenfassung, Speichern als heutiges Training. */
export function QuickFinish({
  workout,
  result,
  list,
  onAgain,
  onDone,
}: {
  workout: QuickWorkout
  result: QuickResult
  list: LibraryExercise[]
  onAgain: () => void
  onDone: () => void
}) {
  const kg = useBodyKg()
  const kcal = estimateKcal(result.activeSeconds, kg)
  const exercises = new Set(result.work.map((w) => w.exerciseId)).size
  const { save, ready, saving, saved, error, appending } = useSaveQuickWorkout(list)
  const nothing = result.work.length === 0

  const stats = [
    { v: exercises, l: exercises === 1 ? 'Übung' : 'Übungen' },
    { v: `${result.rounds}/${workout.rounds}`, l: 'Runden' },
    { v: `~${kcal}`, l: 'kcal' },
  ]

  return (
    <div className="space-y-4 pb-4">
      <section className="flex flex-col items-center pt-2 text-center" style={enter(0)}>
        <MyBuddy size={124} mood={nothing ? 'happy' : 'cheer'} animate />
        <h1 className="mt-2 text-[32px] font-bold tracking-[-0.035em]">
          {nothing ? 'Nächstes Mal!' : result.completed ? 'Geschafft!' : 'Gut gemacht!'}
        </h1>
        <p className="mt-1 max-w-xs text-sm text-cocoa-light">
          {nothing
            ? 'Diesmal ist noch keine Übung zusammengekommen.'
            : result.completed
              ? 'Komplettes Home-Workout durchgezogen – dein Buddy ist stolz auf dich.'
              : 'Jede Minute zählt. Speicher, was du geschafft hast.'}
        </p>
      </section>

      {/* Dauer groß, darunter drei kleine Zahlen */}
      <section className="space-y-3" style={enter(1)}>
        {/* Hauptkarte: die aktive Zeit */}
        <div className="hero relative overflow-hidden bg-cocoa p-5 text-bg shadow-[0_18px_40px_-20px_rgb(0_0_0/0.5)] dark:bg-sand-light dark:text-cocoa dark:shadow-none">
          <p className="text-[12px] font-semibold uppercase tracking-[0.06em] text-bg/60 dark:text-cocoa-light">
            Aktive Zeit
          </p>
          <BigNum className="mt-2" value={mmss(result.activeSeconds)} unit="min" size="xl" />
        </div>
        <div className="grid grid-cols-3 gap-2">
          {stats.map((s, i) => (
            <div key={s.l} className="card anim-rise px-3.5" style={{ animationDelay: `${80 + i * 50}ms` }}>
              <Label>{s.l}</Label>
              <BigNum className="mt-2" value={s.v} />
            </div>
          ))}
        </div>
        <p className="tabular text-center text-[11px] text-cocoa-muted">kcal geschätzt (MET 8 × {Math.round(kg)} kg)</p>
      </section>

      <div className="space-y-2" style={enter(2)}>
        {error && (
          <p className="flex items-center gap-1.5 text-sm text-red-500 dark:text-red-400">
            <TriangleAlert size={16} className="shrink-0" /> {error}
          </p>
        )}
        {saved ? (
          <>
            <p className="flex items-center justify-center gap-1.5 py-1 text-sm font-semibold text-cocoa">
              <span className="anim-check grid h-5 w-5 place-items-center rounded-full bg-brand text-on-brand">
                <Check size={12} strokeWidth={3} />
              </span>
              Als heutiges Training gespeichert
            </p>
            <button type="button" className="btn-primary h-[54px] w-full text-base" onClick={onDone}>
              Fertig
            </button>
          </>
        ) : (
          !nothing && (
            <>
              <button
                type="button"
                className="btn-primary h-[54px] w-full gap-2 text-base"
                onClick={() => save(result, workout.config.minutes)}
                disabled={!ready || saving}
              >
                <Save size={18} /> {saving ? 'Speichere…' : !ready ? 'Lädt…' : 'Speichern'}
              </button>
              <p className="text-center text-xs text-cocoa-muted">
                {appending ? 'Wird an dein heutiges Training angehängt.' : 'Zählt für Streak, Duell & Buddy.'}
              </p>
            </>
          )
        )}
        <button type="button" className="btn h-12 w-full gap-1.5 bg-cream text-cocoa" onClick={onAgain}>
          <RotateCcw size={16} /> Neues Home-Workout
        </button>
        {!saved && (
          <button type="button" className="h-11 w-full text-sm font-semibold text-cocoa-light" onClick={onDone}>
            {nothing ? 'Schließen' : 'Ohne Speichern schließen'}
          </button>
        )}
      </div>
    </div>
  )
}
