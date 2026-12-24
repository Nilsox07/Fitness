import { Fragment, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { endWorkout, isWorkoutFinished, markWorkoutFinished, resumeWorkout, touchWorkout } from '../lib/activeWorkout'
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { setDayChoice } from '../lib/dayChoice'
import { ActivitySheet } from '../components/activity/ActivitySheet'
import { useExercises } from '../hooks/useExercises'
import { usePlans } from '../hooks/usePlans'
import {
  useAddSet,
  useAddSets,
  useAllSets,
  useCreateWorkout,
  useDeleteSet,
  useSetWorkoutFinished,
  useUpdateSet,
  useWorkoutSets,
  useWorkouts,
  newId,
} from '../hooks/useWorkouts'
import { Confetti } from '../components/Confetti'
import { parseLadder, snapToLadder, weightStepsLabel } from '../lib/weights'
import {
  frequencyStats,
  isPerformed,
  onlyWorking,
  sessionDates,
  setBest1RM,
  progressionSuggestion,
  type ProgressionContext,
  totalVolume,
} from '../lib/analytics'
import { fatigueByDate, muscleMap, preFatigueSets } from '../lib/fatigue'
import { trainingDay } from '../lib/day'
import { workoutShare, type ShareContent } from '../lib/shareCard'
import { dropShare, plannedPartner, setPlanTypes, type SetPlan } from '../lib/setPlan'
import { lastSessionTypes, planSetTypes, recentSessionTypes, warmupHabit, warmupShare } from '../lib/setScheme'
import { useUserPrefs } from '../hooks/usePrefsSync'
import { ShareSheet } from '../components/share/ShareSheet'
import { alternativeExercise, hypeLine } from '../lib/ai'
import { useAiGate } from '../hooks/usePremium'
import { hypeLineText } from '../lib/freeTexts'
import { PlusBadge } from '../components/premium/PlusBadge'
import { usePostActivity } from '../hooks/useFeed'
import { useMyProfile } from '../hooks/useSocial'
import { MUSCLE_GROUPS } from '../types'
import {
  type Exercise,
  type MuscleGroup,
  type PlanWithExercises,
  type SetType,
  type SetWithDate,
  type WorkoutSet,
} from '../types'
import { CompactSetRow, SetTableHeader, isSetDone, type PrevSet } from '../components/workout/CompactSetRow'
import { SwapList } from '../components/exercises/SwapList'
import { SEG_TRACK, segBtn } from '../components/profile/ui'
import { useLastTimes } from '../hooks/useLastTimes'
import { usePlanContent } from '../hooks/usePlanContent'
import { comebackFor } from '../lib/comeback'
import { splitByHistory } from '../lib/exerciseHistory'
import { isDisliked, planChanges } from '../lib/swap'
import { RestControl, useRestTimer } from '../components/workout/RestControl'
import { SortableSets } from '../components/workout/SortableSets'
import { SessionClock } from '../components/workout/SessionClock'
import { PremiumSheet, SheetHero } from '../components/ui/PremiumSheet'
import { WeightStepsSheet } from '../components/workout/WeightStepsSheet'
import { BIG_INPUT } from '../components/ui/GroupList'
import { HomeStart, TRAINING_VIEWS } from '../components/home/HomeStart'
import { FinishedView } from '../components/workout/FinishedView'
import { SummaryHero } from '../components/workout/SummaryHero'
import { exerciseSummary, plausibleMinutes, summaryHeadline } from '../lib/workoutSummary'
import { usePlanBuilder } from '../hooks/usePlanBuilder'
import { exerciseOrder, suggestPlanName } from '../lib/planBuilder'
import { ExerciseOrderSheet } from '../components/workout/ExerciseOrderSheet'
import { ViewSwitch } from '../components/ui/ViewSwitch'
import { useMarkWorkoutView } from '../lib/workoutView'
import { TabHeader } from '../components/ui/TabHeader'
import History from './History'
import { TrainingLinks } from '../components/home/TrainingLinks'
import { enter } from '../components/home/motion'
import { BigNum, Label, SectionHead } from '../components/ui/f2'
import { estimateMinutes } from '../lib/home'
import { MyBuddy } from '../components/buddy/MyBuddy'
import { showBuddyMoment } from '../components/buddy/BuddyMoment'
import { LibrarySheet } from '../components/library/LibrarySheet'
import { ExerciseHowTo } from '../components/library/ExerciseHowTo'
import { useLibrary, useLibraryMatch } from '../components/library/useLibrary'
import { findLibraryMatch } from '../lib/exerciseLibrary'
import { effectiveSecondary } from '../lib/warmMuscles'
import { LibraryResults } from '../components/library/LibraryResults'
import {
  ArrowDown,
  ArrowUpDown,
  GripVertical,
  AlertTriangle,
  BookOpen,
  Check,
  ChevronRight,
  Flame,
  Link2,
  MoreHorizontal,
  Play,
  PlayCircle,
  Plus,
  RefreshCw,
  Search,
  Share2,
  Sparkles,
  Trash2,
  Trophy,
  Unlink,
  SlidersHorizontal,
} from 'lucide-react'
import {
  afterSetDone,
  addSwap,
  getExerciseRest,
  getSwaps,
  getRestRules,
  restSecondsAfter,
  appendOrder,
  getPairs,
  getPlanQueue,
  typeOccurrence,
  setOrder,
  setPlanQueue,
  pairOf,
  setPairs,
  sortByOrder,
  renumberedSets,
  placeForType,
  type Pair,
} from '../lib/workoutSession'
import { count } from '../lib/plural'
import { askConfirm } from '../components/ui/ConfirmHost'

const roundHalf = (v: number) => Math.round(v * 2) / 2

const tipStyles: Record<string, string> = {
  increase: 'text-brand',
  comeback: 'text-gold',
  hold: 'text-cocoa-light',
  deload: 'text-gold',
  start: 'text-cocoa-light',
}

/** Kurzwort zum Vorschlag (rechts in der Ziel-Zeile). */
const ACTION_LABEL: Record<string, string> = {
  increase: 'steigern',
  comeback: 'Wiedereinstieg',
  hold: 'halten',
  deload: 'leichter',
  start: 'erstes Mal',
}

/** Fortschritt der Sätze in der Hauptkarte: ein Segment je Satz (viele Sätze → durchgehender Balken). */
function SessionBar({ done, total }: { done: number; total: number }) {
  if (total <= 0) return null
  if (total > 24) {
    return (
      <div className="mt-4 h-1.5 overflow-hidden rounded-full bg-bg/15 dark:bg-white/10" aria-hidden>
        <div
          className="h-full rounded-full bg-brand transition-[width] duration-500 ease-out"
          style={{ width: `${Math.round((done / total) * 100)}%` }}
        />
      </div>
    )
  }
  return (
    <div className="mt-4 flex gap-[3px]" aria-hidden>
      {Array.from({ length: total }, (_, i) => (
        <span
          key={i}
          className={`h-1.5 flex-1 rounded-full transition-colors duration-500 ${
            i < done ? 'bg-brand' : 'bg-bg/15 dark:bg-white/10'
          }`}
          style={{ transitionDelay: `${i * 30}ms` }}
        />
      ))}
    </div>
  )
}

// Welche Sätze angelegt werden, entscheidet planSetTypes (src/lib/setScheme.ts):
// bekannte Übung wie beim letzten Mal, neue nach dem eigenen Schema aus den Einstellungen.

/**
 * Aufwärmsatz nötig? Spezifisches Warm-up gilt pro Muskelgruppe: die erste Übung
 * einer Muskelgruppe in der Session bekommt einen Aufwärmsatz, Folgeübungen
 * derselben Gruppe nicht (Muskel ist schon warm). warmedGroups = die Muskel-
 * gruppen, die heute bereits mindestens einen Satz gesehen haben.
 */
function needsWarmup(ex: Exercise, warmedGroups: Set<string>): boolean {
  return !warmedGroups.has(ex.muscle_group)
}

/** Muskelgruppen, die in den gegebenen Sätzen heute schon trainiert wurden —
 *  inkl. Sekundärmuskeln (z. B. wärmt Rudern auch den Bizeps mit) – auch wenn bei einer
 *  eigenen Übung keine eingetragen sind (effectiveSecondary). */
function warmedMuscleGroups(
  sets: { exercise_id: string }[],
  exercises: Exercise[],
  secondaryOf: (ex: Exercise) => readonly string[],
): Set<string> {
  const byId = new Map(exercises.map((e) => [e.id, e]))
  const groups = new Set<string>()
  for (const s of sets) {
    const ex = byId.get(s.exercise_id)
    if (!ex) continue
    groups.add(ex.muscle_group)
    for (const m of secondaryOf(ex)) groups.add(m)
  }
  return groups
}

/** Vorschlag je Satz-Typ: Gewicht vorbefüllt (vom Arbeitsgewicht abgeleitet),
 *  Wdh bleiben leer (0) und werden im Gym eingetragen. */
function deriveSet(type: SetType, base: number, dropNo = 0): { reps: number; weight: number } {
  switch (type) {
    case 'warmup':
      return { reps: 0, weight: roundHalf(base * 0.5) }
    case 'drop':
      return { reps: 0, weight: roundHalf(base * dropShare(dropNo)) }
    default:
      return { reps: 0, weight: base }
  }
}

/** Gewicht auf die Geräte-Leiter einrasten (falls hinterlegt). */
function snapWeight(ex: Exercise, w: number): number {
  const ladder = parseLadder(ex.weight_steps)
  return ladder.length ? snapToLadder(w, ladder) : w
}

/** Baut die Sätze für eine Übung (Wdh leer, Gewicht vorbefüllt). */
function templateInputs(
  workoutId: string,
  ex: Exercise,
  base: number,
  startNo: number,
  template: SetType[],
  failure = true,
) {
  const firstDrop = template.indexOf('drop')
  const warmups = template.filter((t) => t === 'warmup').length
  return template.map((type, i) => {
    // Mehrere Aufwärmsätze: Gewicht steigt an (i = Position unter den Aufwärmsätzen)
    const d =
      type === 'warmup' && warmups > 1
        ? { reps: 0, weight: roundHalf(base * warmupShare(i, warmups)) }
        : deriveSet(type, base, i - firstDrop)
    const weight = snapWeight(ex, d.weight)
    return {
      workout_id: workoutId,
      exercise_id: ex.id,
      set_number: startNo + i,
      reps: d.reps,
      weight,
      reps_right: ex.unilateral ? d.reps : null,
      weight_right: ex.unilateral ? weight : null,
      set_type: type,
      to_failure: failure && type !== 'warmup',
    }
  })
}

function baseFor(ex: Exercise, history: SetWithDate[], ctx?: ProgressionContext): number {
  const sug = progressionSuggestion(ex, history, ctx)
  return sug.suggestedWeight > 0 ? sug.suggestedWeight : 0 // neue Übung: Gewicht selbst eintragen statt pauschal 20 kg
}

/**
 * Zuletzt abgeglichene Zahl an Aufwärmsätzen je Übung und Training (übersteht Reload). Neu abgeglichen
 * wird nur, wenn sich die Lage ändert (z. B. andere Reihenfolge) – eigene Änderungen bleiben sonst stehen.
 */
function readWarmupPlan(workoutId: string): Record<string, number> {
  try {
    return JSON.parse(localStorage.getItem(`wo_warmup_plan_${workoutId}`) || '{}') as Record<string, number>
  } catch {
    return {}
  }
}
function writeWarmupPlan(workoutId: string, plan: Record<string, number>) {
  try {
    localStorage.setItem(`wo_warmup_plan_${workoutId}`, JSON.stringify(plan))
  } catch {
    /* ignore */
  }
}

/** Icon-Kachel für die Zeilen im Übungs-Menü (wie die Einstellungslisten). */
function MenuIcon({ children, danger = false }: { children: ReactNode; danger?: boolean }) {
  return (
    <span
      className={`grid h-9 w-9 shrink-0 place-items-center rounded-[12px] ${
        danger ? 'bg-sand text-brand' : 'bg-sand text-cocoa'
      }`}
    >
      {children}
    </span>
  )
}

/** Kleine Abschnittsüberschrift in den Sheets. */
function SheetLabel({ children }: { children: ReactNode }) {
  return <Label className="mb-2 px-1">{children}</Label>
}

export default function Workout() {
  const navigate = useNavigate()
  // Trainings-Tag (Wechsel um 4 Uhr). Beim Zurückkehren in die App neu berechnen,
  // damit eine über Nacht offene App nicht beim gestrigen Training hängen bleibt.
  const [, setDayTick] = useState(0)
  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState === 'visible') setDayTick((t) => t + 1)
    }
    document.addEventListener('visibilitychange', onVisible)
    return () => document.removeEventListener('visibilitychange', onVisible)
  }, [])
  const today = trainingDay()
  const { data: workouts } = useWorkouts()
  const { data: exercises } = useExercises()
  const { data: allSets } = useAllSets()
  const { prefs: userPrefs } = useUserPrefs()
  const { data: plans } = usePlans()
  const createWorkout = useCreateWorkout()
  const addSet = useAddSet()
  const addSets = useAddSets()
  const deleteSet = useDeleteSet()
  const setFinished = useSetWorkoutFinished()
  const planBuilder = usePlanBuilder()
  const updateSet = useUpdateSet()

  // Kurze lokale Sperre gegen Doppel-Tipps. Bewusst NICHT an isPending gekoppelt:
  // offline pausierte Schreibvorgänge bleiben „pending", die Knöpfe sollen aber
  // weiter funktionieren (die Daten stehen dank optimistischer Updates sofort da).
  const [busy, setBusy] = useState(false)
  const busyRef = useRef(false)
  function guarded(fn: () => void) {
    if (busyRef.current) return
    busyRef.current = true
    setBusy(true)
    try {
      fn()
    } finally {
      window.setTimeout(() => {
        busyRef.current = false
        setBusy(false)
      }, 400)
    }
  }

  const todaysWorkout = workouts?.find((w) => w.date === today)
  const { data: workoutSets } = useWorkoutSets(todaysWorkout?.id)
  // Immer der neueste Stand (für asynchrone Entscheidungen, z. B. KI-Aufwärmcheck)
  const latestSets = useRef(workoutSets)
  latestSets.current = workoutSets

  // Training für heute anlegen — höchstens eins pro Tag (auch wenn das Anlegen
  // offline noch aussteht, steht es dank optimistischem Update schon im Cache).
  const creatingFor = useRef('')
  function startWorkout(): boolean {
    if (todaysWorkout || (creatingFor.current === today && !createWorkout.isError)) return false
    creatingFor.current = today
    createWorkout.mutate({ id: newId(), date: today })
    touchWorkout(today)
    return true
  }

  const [exerciseId, setExerciseId] = useState('')
  const selectedExercise = exercises?.find((e) => e.id === exerciseId)

  // Aktiver Plan filtert die Übungsauswahl (kein langes Scrollen).

  // Fehler aus den Schreibvorgängen sichtbar machen (statt still zu scheitern)
  const saveError = (addSet.error || addSets.error || createWorkout.error) as Error | null

  // Historie der gewählten Übung (ohne heute) → für Tipp & letzte Leistung
  const history = useMemo<SetWithDate[]>(() => {
    if (!exerciseId || !allSets) return []
    return allSets.filter((s) => s.exercise_id === exerciseId && s.date !== today)
  }, [allSets, exerciseId, today])

  // Mitarbeitende Muskeln je Übung (eingetragen → Bibliothek → Name), einmal je Übung berechnet
  const { list: library } = useLibrary()
  const secondaryOf = useMemo(() => {
    const cache = new Map<string, MuscleGroup[]>()
    return (ex: Exercise): MuscleGroup[] => {
      let v = cache.get(ex.id)
      if (!v) {
        v = effectiveSecondary(ex, library ? findLibraryMatch(ex, library)?.secondary : null)
        cache.set(ex.id, v)
      }
      return v
    }
  }, [library])

  // Vorermüdung: welche Übungen kamen heute/früher davor? (Butterfly nach Schrägbank ist schwächer)
  // Nebenmuskeln auch für eigene Übungen ohne Eintrag (Bizeps nach Rudern)
  const muscles = useMemo(
    () => muscleMap((exercises ?? []).map((e) => ({ ...e, secondary_muscles: secondaryOf(e) }))),
    [exercises, secondaryOf],
  )
  // Lange nicht gemacht? Pause des Muskels oder Fortschritt über eine andere Übung einrechnen
  const comebackOf = (exId: string): ProgressionContext['comeback'] => {
    const c = comebackFor(exId, allSets ?? [], muscles, today)
    return c && { ...c, via: exercises?.find((e) => e.id === c.viaId)?.name }
  }
  const fatigueCtx = (exId: string): ProgressionContext => ({
    fatigue: fatigueByDate(allSets ?? [], exId, muscles),
    todayFatigue: preFatigueSets(workoutSets ?? [], exId, muscles),
    comeback: comebackOf(exId),
  })
  const suggestion = useMemo(() => {
    if (!selectedExercise) return null
    return progressionSuggestion(selectedExercise, history, fatigueCtx(selectedExercise.id))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedExercise, history, allSets, muscles, workoutSets])

  const setsForExercise = (workoutSets ?? [])
    .filter((s) => s.exercise_id === exerciseId)
    .sort((a, b) => a.set_number - b.set_number)
  const nextSetNumber = setsForExercise.reduce((max, s) => Math.max(max, s.set_number), 0) + 1

  // Arbeitsgewicht als Basis für Vorschläge
  const workingBase = suggestion && suggestion.suggestedWeight > 0 ? suggestion.suggestedWeight : 0

  // PR-Erkennung: neuer bester geschätzter 1RM einer Übung heute → Konfetti.
  const [prName, setPrName] = useState<string | null>(null)
  const [confetti, setConfetti] = useState(false)
  // Bereits gefeierte Rekorde dauerhaft merken — sonst gäbe es nach jedem
  // App-Öffnen erneut Konfetti und einen doppelten Feed-Post.
  const celebrated = useRef<Set<string>>(
    (() => {
      try {
        return new Set<string>(JSON.parse(localStorage.getItem('pr_celebrated') || '[]'))
      } catch {
        return new Set<string>()
      }
    })(),
  )
  const rememberCelebrated = (key: string) => {
    celebrated.current.add(key)
    try {
      // nur die letzten 200 Einträge behalten
      localStorage.setItem('pr_celebrated', JSON.stringify([...celebrated.current].slice(-200)))
    } catch {
      /* ignore */
    }
  }
  const gate = useAiGate()
  const postActivity = usePostActivity()
  const { data: myProfile } = useMyProfile()
  const authorName = myProfile?.display_name ?? undefined
  const [hype, setHype] = useState<string | null>(null)
  const [hypeBusy, setHypeBusy] = useState(false)
  const [altAi, setAltAi] = useState<{ name: string | null; reason: string } | null>(null)
  const [altBusy, setAltBusy] = useState(false)

  async function findAltAi() {
    if (!selectedExercise || !exercises) return
    if (!gate.requirePlus()) return
    setAltBusy(true)
    setAltAi(null)
    try {
      const available = exercises
        .filter((e) => e.id !== selectedExercise.id && !isDisliked(userPrefs.dislikes, e.name))
        .map((e) => ({ name: e.name, muscle: e.muscle_group }))
      setAltAi(
        await alternativeExercise(
          {
            name: selectedExercise.name,
            muscle: selectedExercise.muscle_group,
            secondary: selectedExercise.secondary_muscles ?? [],
          },
          available,
        ),
      )
    } catch {
      setAltAi({ name: null, reason: 'KI-Fehler' })
    } finally {
      setAltBusy(false)
    }
  }

  const [shareContent, setShareContent] = useState<ShareContent | null>(null)
  function shareToday() {
    if (!workoutSets) return
    const done = workoutSets.filter(isPerformed)
    const firstMs = workoutSets.length ? Math.min(...workoutSets.map((s) => Date.parse(s.created_at))) : Date.now()
    setShareContent(
      workoutShare({
        title: queuePlan?.name ?? null,
        date: new Date(today + 'T12:00:00'),
        volumeKg: totalVolume(done),
        sets: done.length,
        exercises: new Set(done.map((s) => s.exercise_id)).size,
        minutes: Math.round((Date.now() - firstMs) / 60000),
        weekStreak: frequencyStats(sessionDates(allSets ?? [])).weekStreak,
        record: prName,
      }),
    )
  }

  function finishWorkout() {
    endWorkout()
    // Nur erledigte Sätze zählen; ohne einen einzigen erledigten Satz kein Feed-Post.
    const done = (workoutSets ?? []).filter(isPerformed)
    if (done.length) {
      const key = `feed_workout_${today}`
      let posted = false
      try {
        posted = localStorage.getItem(key) === '1'
      } catch {
        /* ignore */
      }
      if (!posted) {
        const exCount = new Set(done.map((s) => s.exercise_id)).size
        // Übungen fürs „Nachmachen" bei Freunden: Reihenfolge wie trainiert, Arbeitssätze zählen.
        const order: string[] = []
        for (const s of done) if (!order.includes(s.exercise_id)) order.push(s.exercise_id)
        const exercisesMeta = order
          .map((id) => {
            const ex = (exercises ?? []).find((e) => e.id === id)
            const sets = done.filter((s) => s.exercise_id === id && s.set_type !== 'warmup')
            const top = [...sets].sort((a, b) => b.weight - a.weight)[0]
            return ex && top
              ? { name: ex.name, muscle_group: ex.muscle_group, sets: sets.length, reps: top.reps, weight: top.weight }
              : null
          })
          .filter((x): x is NonNullable<typeof x> => x !== null)
        postActivity.mutate({
          kind: 'workout',
          title: 'Training abgeschlossen 💪',
          detail: `${count(done.length, 'Satz', 'Sätze')} · ${count(exCount, 'Übung', 'Übungen')} · ${Math.round(totalVolume(done))} kg`,
          author_name: authorName,
          ...(exercisesMeta.length ? { meta: { exercises: exercisesMeta } } : {}),
        })
        try {
          localStorage.setItem(key, '1')
        } catch {
          /* ignore */
        }
      }
    }
    // Im Training bleiben (Startansicht zeigt das letzte Training) – nicht in den Fortschritt-Tab springen
    document.querySelector('main')?.scrollTo({ top: 0 })
  }

  async function makeHype() {
    if (!workoutSets) return
    setHypeBusy(true)
    try {
      const done = workoutSets.filter(isPerformed)
      const perEx = new Map<string, number>()
      done.forEach((s) => perEx.set(s.exercise_id, (perEx.get(s.exercise_id) ?? 0) + 1))
      // Buddy Plus: KI-Spruch; kostenlos (oder ohne KI): fester Spruch mit den echten Zahlen.
      setHype(
        gate.canUse
          ? await hypeLine({
              saetze: done.length,
              uebungen: perEx.size,
              volumen: Math.round(totalVolume(done)),
              rekord: prName ?? null,
            })
          : hypeLineText({
              sets: done.length,
              exercises: perEx.size,
              volumeKg: Math.round(totalVolume(done)),
              pr: prName ?? null,
              seed: today,
            }),
      )
    } catch {
      setHype('Stark durchgezogen!')
    } finally {
      setHypeBusy(false)
    }
  }
  useEffect(() => {
    if (!workoutSets || !allSets || !exercises) return
    const best1RM = setBest1RM
    const prior = new Map<string, number>()
    for (const s of onlyWorking(allSets)) {
      if (s.date === today) continue
      prior.set(s.exercise_id, Math.max(prior.get(s.exercise_id) ?? 0, best1RM(s)))
    }
    const todays = new Map<string, number>()
    for (const s of onlyWorking(workoutSets)) {
      todays.set(s.exercise_id, Math.max(todays.get(s.exercise_id) ?? 0, best1RM(s)))
    }
    for (const [exId, cur] of todays) {
      const key = `${today}:${exId}`
      if ((prior.get(exId) ?? 0) > 0 && cur > (prior.get(exId) ?? 0) + 0.01 && !celebrated.current.has(key)) {
        rememberCelebrated(key)
        const exName = exercises.find((e) => e.id === exId)?.name ?? 'Übung'
        setPrName(exName)
        setConfetti(true)
        if (userPrefs.shareRecords)
          postActivity.mutate({
            kind: 'pr',
            title: `🏆 Neuer Rekord: ${exName}`,
            detail: `~${Math.round(cur)} kg geschätztes 1RM`,
            author_name: authorName,
          })
      }
    }
  }, [workoutSets, allSets, exercises, today])

  // Alle heutigen Rekorde (nur Anzeige in der Abschluss-Übersicht; gleiche Regel wie oben).
  const todayPrs = useMemo(() => {
    if (!workoutSets || !allSets || !exercises) return []
    const prior = new Map<string, number>()
    for (const s of onlyWorking(allSets)) {
      if (s.date === today) continue
      prior.set(s.exercise_id, Math.max(prior.get(s.exercise_id) ?? 0, setBest1RM(s)))
    }
    const todays = new Map<string, number>()
    for (const s of onlyWorking(workoutSets)) {
      todays.set(s.exercise_id, Math.max(todays.get(s.exercise_id) ?? 0, setBest1RM(s)))
    }
    const out: { id: string; name: string; e1: number; gain: number }[] = []
    for (const [exId, cur] of todays) {
      const before = prior.get(exId) ?? 0
      if (before > 0 && cur > before + 0.01) {
        out.push({
          id: exId,
          name: exercises.find((e) => e.id === exId)?.name ?? 'Übung',
          e1: cur,
          gain: cur - before,
        })
      }
    }
    return out
  }, [workoutSets, allSets, exercises, today])

  // Aufwärm-Gewohnheit aus dem Verlauf (nur Einheiten, in denen der Muskel kalt war)
  const warmHabit = useMemo(() => {
    const byId = new Map((exercises ?? []).map((e) => [e.id, e]))
    return warmupHabit(
      (allSets ?? []).filter((s) => s.date !== today && isPerformed(s)),
      (id) => {
        const e = byId.get(id)
        return e ? { group: e.muscle_group, secondary: secondaryOf(e) } : undefined
      },
    )
  }, [allSets, exercises, today, secondaryOf])

  /**
   * Aufwärm-Gewohnheit für eine Übung. Bauch/Unterarme ohne eigene Erfahrung: nach anderen Übungen
   * nicht extra aufwärmen (arbeiten bei fast allem mit) – nur als erste Übung des Trainings.
   */
  function warmupsFor(ex: Exercise) {
    const h = warmHabit.forExercise(ex.id)
    const small = ex.muscle_group === 'Bauch' || ex.muscle_group === 'Unterarme'
    const bodyWarm = (workoutSets ?? []).some((s) => s.exercise_id !== ex.id && isPerformed(s))
    return small && h.exercise == null && bodyWarm ? { ...h, habit: 0 } : h
  }

  /** Vorgabe aus dem laufenden Trainingstag (direkt gelesen – beim Start ist der Zustand noch nicht neu gerendert). */
  function setPlanOf(exId: string): SetPlan | undefined {
    const planId = todaysWorkout && getPlanQueue(todaysWorkout.id)?.planId
    return planId ? userPrefs.setPlans[planId]?.[exId] : undefined
  }

  /** Satz-Typen für eine Übung: Vorgabe im Plan, sonst wie üblich bzw. eigenes Schema (Aufwärmen nur bei kaltem Muskel). */
  function typesFor(ex: Exercise): SetType[] {
    const hist = (allSets ?? []).filter((s) => s.exercise_id === ex.id && s.date !== today)
    // Warm ist nur, was heute schon wirklich trainiert wurde – nicht jede kurz geöffnete Übung
    const warmed = warmedMuscleGroups(
      (workoutSets ?? []).filter((s) => s.exercise_id !== ex.id && isPerformed(s)),
      exercises ?? [],
      secondaryOf,
    )
    const usual = planSetTypes({
      scheme: userPrefs.setScheme,
      last: lastSessionTypes(hist),
      sessions: recentSessionTypes(hist.filter(isPerformed)),
      muscleWarm: !needsWarmup(ex, warmed),
      warmups: warmupsFor(ex),
    })
    const planned = setPlanOf(ex.id)
    return planned ? setPlanTypes(planned, usual.filter((t) => t === 'warmup').length) : usual
  }
  /**
   * Aufwärmsätze VOR die bestehenden Sätze setzen (Gewicht steigt bei mehreren an). set_number muss
   * laut DB > 0 sein — ist vorne kein Platz, rücken die bestehenden Sätze nach hinten.
   */
  function insertWarmups(ex: Exercise, exSets: WorkoutSet[], base: number, n: number) {
    if (!todaysWorkout || n <= 0) return
    const minNo = exSets.reduce((m, s) => Math.min(m, s.set_number), Infinity)
    let first = 1
    if (exSets.length && minNo > n) first = minNo - n
    else if (exSets.length) {
      for (const s of [...exSets].sort((a, b) => b.set_number - a.set_number)) {
        updateSet.mutate({ id: s.id, set_number: s.set_number + n })
      }
    }
    for (let i = 0; i < n; i++) {
      const weight = snapWeight(ex, n > 1 ? roundHalf(base * warmupShare(i, n)) : deriveSet('warmup', base).weight)
      addSet.mutate({
        workout_id: todaysWorkout.id,
        exercise_id: ex.id,
        set_number: first + i,
        reps: 0,
        weight,
        reps_right: ex.unilateral ? 0 : null,
        weight_right: ex.unilateral ? weight : null,
        set_type: 'warmup',
        to_failure: false,
      })
    }
  }

  // Aufwärmen abgleichen, solange bei der Übung noch nichts erledigt ist: Hat sich die Lage geändert
  // (andere Reihenfolge – Muskel inzwischen warm oder doch noch kalt), Aufwärmsätze ergänzen bzw.
  // nicht erledigte entfernen. Gleiche Lage → nichts anfassen (eigene Änderungen bleiben).
  const exNotStarted =
    !!selectedExercise &&
    setsForExercise.length > 0 &&
    !setsForExercise.some((s) => isSetDone(s, selectedExercise.unilateral))
  const warmKey = [
    ...warmedMuscleGroups(
      (workoutSets ?? []).filter((s) => isPerformed(s)),
      exercises ?? [],
      secondaryOf,
    ),
  ]
    .sort()
    .join(',')
  useEffect(() => {
    const wid = todaysWorkout?.id
    if (!selectedExercise || !wid || !exNotStarted) return
    const ex = selectedExercise
    const want = typesFor(ex).filter((t) => t === 'warmup').length
    const plan = readWarmupPlan(wid)
    const exSets = (latestSets.current ?? [])
      .filter((s) => s.exercise_id === ex.id && s.workout_id === wid)
      .sort((a, b) => a.set_number - b.set_number)
    const open = exSets.filter((s) => s.set_type === 'warmup' && !isSetDone(s, ex.unilateral))
    const known = plan[ex.id]
    plan[ex.id] = want
    writeWarmupPlan(wid, plan)
    // gleiche Lage wie beim letzten Abgleich → eigene Änderungen respektieren
    if (known === want || (known === undefined && open.length === want)) return
    if (open.length < want) insertWarmups(ex, exSets, workingBase, want - open.length)
    else if (open.length > want) for (const w of open.slice(0, open.length - want)) deleteSet.mutate(w)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedExercise?.id, exNotStarted, warmKey, todaysWorkout?.id])

  // Übung auswählen → bei leerem Stand automatisch die Standard-Sätze anlegen
  function selectExercise(id: string) {
    setExerciseId(id)
    if (!id || !todaysWorkout || !exercises) return
    const ex = exercises.find((e) => e.id === id)
    if (!ex) return
    const existing = (workoutSets ?? []).filter((s) => s.exercise_id === id)
    if (existing.length > 0) return
    const hist = (allSets ?? []).filter((s) => s.exercise_id === id && s.date !== today)
    addSets.mutate(
      templateInputs(
        todaysWorkout.id,
        ex,
        baseFor(ex, hist, fatigueCtx(ex.id)),
        1,
        typesFor(ex),
        setPlanOf(ex.id)?.failure,
      ),
    )
  }

  function addTemplate() {
    guarded(() => {
      if (!todaysWorkout || !selectedExercise) return
      // Schon Sätze da (z. B. Doppel-Tipp, optimistisch eingetragen)? Dann nichts tun.
      if ((latestSets.current ?? []).some((s) => s.exercise_id === selectedExercise.id)) return
      addSets.mutate(
        templateInputs(
          todaysWorkout.id,
          selectedExercise,
          workingBase,
          nextSetNumber,
          typesFor(selectedExercise),
          setPlanOf(selectedExercise.id)?.failure,
        ),
      )
    })
  }

  /**
   * Einen Satz anhängen. Leere Übung → erster Satz der (aufwärm-bewussten) Vorlage.
   * Sonst: Kopie des letzten ARBEITSsatzes (Typ + Gewicht) — nicht des Drops mit
   * seinen 70 %.
   */
  function addOne() {
    guarded(() => {
      if (!todaysWorkout || !selectedExercise) return
      const uni = selectedExercise.unilateral
      const lastWorking = [...setsForExercise].reverse().find((s) => s.set_type === 'working')
      let type: SetType
      let weight: number
      let weightRight: number | null
      if (setsForExercise.length === 0) {
        type = typesFor(selectedExercise)[0]
        weight = snapWeight(selectedExercise, deriveSet(type, workingBase).weight)
        weightRight = uni ? weight : null
      } else {
        type = 'working'
        weight = lastWorking?.weight ?? snapWeight(selectedExercise, workingBase)
        weightRight = uni ? (lastWorking?.weight_right ?? weight) : null
      }
      // Neuer Arbeitssatz direkt hinter den letzten Arbeitssatz (vor Dropsätze), nicht ans Ende
      let setNumber = nextSetNumber
      if (setsForExercise.length > 0 && lastWorking) {
        setNumber = lastWorking.set_number + 1
        for (const x of [...setsForExercise].sort((a, b) => b.set_number - a.set_number)) {
          if (x.set_number >= setNumber) updateSet.mutate({ id: x.id, set_number: x.set_number + 1 })
        }
      }
      const id = newId()
      addSet.mutate({
        id,
        workout_id: todaysWorkout.id,
        exercise_id: selectedExercise.id,
        set_number: setNumber,
        reps: 0,
        weight,
        reps_right: uni ? 0 : null,
        weight_right: weightRight,
        set_type: type,
        to_failure: type === 'working' && lastWorking ? lastWorking.to_failure : type !== 'warmup',
      })
      flashSet(id)
      if (type === 'working') showAdded(id)
    })
  }

  // ======================================================================
  // Trainings-Layout: Übungsleiste, kompakte Satzzeilen mit „Vorher" + ✓,
  // supersatz-tauglicher Pausentimer, feste Aktionsleiste.
  // ======================================================================
  const rest = useRestTimer()
  // Gerade hinzugefügter Satz leuchtet kurz auf (man sieht, wo er gelandet ist)
  const [flashId, setFlashId] = useState<string | null>(null)
  // Sortier-Modus: Sätze nur hier mit Griff verschiebbar (nichts verrutscht beim Scrollen)
  const [sorting, setSorting] = useState(false)
  useEffect(() => setSorting(false), [exerciseId])
  // Hinweis-Leiste über der Aktionsleiste: „Satz hinzugefügt → als Aufwärmen/Drop“, „Satz gelöscht → Rückgängig“
  type Toast = { text: string; actions: { label: string; icon?: ReactNode; run: () => void }[] }
  const [toast, setToast] = useState<Toast | null>(null)
  const toastTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const showToast = (t: Toast) => {
    setToast(t)
    clearTimeout(toastTimer.current)
    toastTimer.current = setTimeout(() => setToast(null), 5000)
  }
  const [addedId, setAddedId] = useState<string | null>(null)
  const showAdded = (id: string) => {
    setAddedId(id)
    showToast({
      text: 'Satz hinzugefügt',
      actions: [
        { label: 'Als Aufwärmen', icon: <Flame size={13} />, run: () => convertAdded('warmup', id) },
        { label: 'Als Drop', icon: <ArrowDown size={13} />, run: () => convertAdded('drop', id) },
      ],
    })
  }
  /** Gelöschter Satz: mit gleicher ID und gleichen Werten zurückholen. */
  function onSetDeleted(set: WorkoutSet) {
    showToast({
      text:
        set.set_type === 'warmup'
          ? 'Aufwärmsatz gelöscht'
          : set.set_type === 'drop'
            ? 'Dropsatz gelöscht'
            : 'Satz gelöscht',
      actions: [
        {
          label: 'Rückgängig',
          run: () => {
            const {
              id,
              workout_id,
              exercise_id,
              set_number,
              reps,
              weight,
              reps_right,
              weight_right,
              set_type,
              to_failure,
            } = set
            addSet.mutate({
              id,
              workout_id,
              exercise_id,
              set_number,
              reps,
              weight,
              reps_right,
              weight_right,
              set_type,
              to_failure,
            })
            flashSet(id)
          },
        },
      ],
    })
  }
  /** Satz kopieren: direkt dahinter, nachfolgende rücken auf. */
  function duplicateSet(set: WorkoutSet) {
    const list = (latestSets.current ?? [])
      .filter((x) => x.exercise_id === set.exercise_id && x.workout_id === set.workout_id)
      .sort((a, b) => b.set_number - a.set_number)
    for (const x of list)
      if (x.set_number > set.set_number) updateSet.mutate({ id: x.id, set_number: x.set_number + 1 })
    const id = newId()
    addSet.mutate({
      id,
      workout_id: set.workout_id,
      exercise_id: set.exercise_id,
      set_number: set.set_number + 1,
      reps: 0,
      weight: set.weight,
      reps_right: set.reps_right == null ? null : 0,
      weight_right: set.weight_right,
      set_type: set.set_type,
      to_failure: set.to_failure,
    })
    flashSet(id)
  }
  /** Aufwärm-Rampe auf Knopfdruck: offene Aufwärmsätze ersetzen durch n neue (40 → 75 %). */
  function warmupRamp(n: number) {
    if (!selectedExercise) return
    const ex = selectedExercise
    const exSets = setsForExercise
    const open = exSets.filter((x) => x.set_type === 'warmup' && !isSetDone(x, ex.unilateral))
    open.forEach((x) => deleteSet.mutate(x))
    insertWarmups(
      ex,
      exSets.filter((x) => !open.includes(x)),
      workingBase || (exSets.find((x) => x.set_type === 'working')?.weight ?? 0),
      n,
    )
    if (todaysWorkout) writeWarmupPlan(todaysWorkout.id, { ...readWarmupPlan(todaysWorkout.id), [ex.id]: n })
  }
  function convertAdded(type: SetType, id = addedId) {
    const set = (latestSets.current ?? []).find((x) => x.id === id)
    setAddedId(null)
    setToast(null)
    if (!set) return
    const base = workingBase || set.weight
    if (base > 0 && selectedExercise)
      updateSet.mutate({ id: set.id, weight: snapWeight(selectedExercise, deriveSet(type, base).weight) })
    changeSetType(set, type)
    flashSet(set.id)
  }
  const flashSet = (id: string) => {
    setFlashId(id)
    window.setTimeout(() => setFlashId((cur) => (cur === id ? null : cur)), 1600)
  }
  const [sessionVer, setSessionVer] = useState(0)
  const bump = () => setSessionVer((v) => v + 1)
  const [sheet, setSheet] = useState<null | 'picker' | 'pair' | 'menu' | 'alts' | 'finish' | 'order' | 'weights'>(null)
  // Aus der Suche: ?do=activity | swap | sort öffnet direkt den passenden Dialog (danach Parameter weg)
  const [searchParams, setSearchParams] = useSearchParams()
  const doParam = searchParams.get('do')
  const trainingView = searchParams.get('view')
  const [activityOpen, setActivityOpen] = useState(false)
  useEffect(() => {
    if (!doParam) return
    // Gewichtsstaffelung braucht die aktuelle Übung – warten, bis das Training geladen ist (sonst passiert nichts)
    if (doParam === 'weights' && !selectedExercise && (!exercises || !workouts || (todaysWorkout && !exerciseId)))
      return
    if (doParam === 'activity') setActivityOpen(true)
    else if (doParam === 'swap') setSheet(selectedExercise ? 'alts' : 'picker')
    else if (doParam === 'sort') setSorting(true)
    else if (doParam === 'weights' && selectedExercise) setSheet('weights')
    setSearchParams(
      (p) => {
        const n = new URLSearchParams(p)
        n.delete('do')
        return n
      },
      { replace: true },
    )
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [doParam, selectedExercise?.id, exercises, workouts])
  const [pickerQuery, setPickerQuery] = useState('')
  const [pickerMuscle, setPickerMuscle] = useState<MuscleGroup | null>(null)
  const lastTimes = useLastTimes()
  const [pendingPlanId, setPendingPlanId] = useState('')
  const [dropOpenSets, setDropOpenSets] = useState(true)
  const [tipOpen, setTipOpen] = useState(false)
  // „Freies Training“ gewählt, aber noch keine Übung: dann Trainingsansicht statt Startseite
  const [freeStarted, setFreeStarted] = useState(false)
  // Übungsbibliothek (nur Neu-Modus): „Ausführung" der aktiven Übung + Bibliothek im Picker
  const [libOpen, setLibOpen] = useState(false)
  const [howToOpen, setHowToOpen] = useState(false)
  const [libAddId, setLibAddId] = useState('')
  const activeHowTo = useLibraryMatch(selectedExercise)
  const woId = todaysWorkout?.id ?? ''

  const pairs = useMemo<Pair[]>(
    () => (woId ? getPairs(woId) : []),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [woId, sessionVer],
  )
  const exById = useMemo(() => new Map((exercises ?? []).map((e) => [e.id, e])), [exercises])
  const setsOf = (exId: string) =>
    (workoutSets ?? []).filter((s) => s.exercise_id === exId).sort((a, b) => a.set_number - b.set_number)
  const isUni = (exId: string) => exById.get(exId)?.unilateral ?? false

  // Heutige Übungen in fester Reihenfolge; Supersatz-Partner direkt nebeneinander.
  const todayExIds = useMemo(() => {
    if (!woId) return []
    const ids = sortByOrder(woId, [...new Set((workoutSets ?? []).map((s) => s.exercise_id))])
    for (const [a, b] of pairs) {
      if (!ids.includes(a) || !ids.includes(b)) continue
      ids.splice(ids.indexOf(b), 1)
      ids.splice(ids.indexOf(a) + 1, 0, b)
    }
    return ids
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [woId, workoutSets, pairs, sessionVer])

  // Sätze des letzten Trainings je Übung → Spalte „Vorher".
  const prevByEx = useMemo(() => {
    const latest = new Map<string, string>()
    for (const s of allSets ?? []) {
      if (s.date >= today || s.reps <= 0) continue
      const d = latest.get(s.exercise_id)
      if (!d || s.date > d) latest.set(s.exercise_id, s.date)
    }
    const m = new Map<string, SetWithDate[]>()
    for (const s of allSets ?? []) {
      if (s.reps <= 0 || s.date !== latest.get(s.exercise_id)) continue
      const arr = m.get(s.exercise_id) ?? []
      arr.push(s)
      m.set(s.exercise_id, arr)
    }
    for (const arr of m.values()) arr.sort((a, b) => a.set_number - b.set_number)
    return m
  }, [allSets, today])

  /** Passender Vorher-Satz: gleicher Satz-Typ, gleiche Position (Aufwärm ↔ Aufwärm usw.). */
  function prevFor(exId: string, s: WorkoutSet, list: WorkoutSet[]): PrevSet | null {
    const prev = prevByEx.get(exId)
    if (!prev?.length) return null
    const k = list.filter((x) => x.set_type === s.set_type && x.set_number < s.set_number).length
    return prev.filter((p) => p.set_type === s.set_type)[k] ?? null
  }

  /** Typ ändern und gleich an die passende Stelle (Aufwärmen oben, Drop ans Ende). */
  function changeSetType(set: WorkoutSet, type: SetType) {
    const list = (latestSets.current ?? [])
      .filter((x) => x.exercise_id === set.exercise_id && x.workout_id === set.workout_id)
      .map((x) => (x.id === set.id ? { ...x, set_type: type } : x))
      .sort((a, b) => a.set_number - b.set_number)
    updateSet.mutate({ id: set.id, set_type: type, ...(type === 'warmup' ? { to_failure: false } : {}) })
    placeForType(list, set.id, type).forEach((p) => updateSet.mutate(p))
  }

  /** Satz verschieben: neue Reihenfolge durchnummerieren (1, 2, 3 …), nur geänderte speichern. */
  function moveSet(list: WorkoutSet[], from: number, to: number) {
    renumberedSets(list, from, to).forEach((p) => updateSet.mutate(p))
  }

  function badgeFor(s: WorkoutSet, list: WorkoutSet[]): string {
    if (s.set_type === 'warmup') return 'W'
    if (s.set_type === 'drop') return 'D'
    return String(list.filter((x) => x.set_type === 'working' && x.set_number <= s.set_number).length)
  }

  function onSetDone(exId: string, s: WorkoutSet) {
    touchWorkout(today)
    const list = setsOf(exId)
    const idx = list.findIndex((x) => x.id === s.id)
    // Der gerade abgehakte Satz gilt als erledigt, auch wenn das (optimistische)
    // Update noch nicht im Cache angekommen ist.
    const isDone = (id: string, x: WorkoutSet) => x.id === s.id || isSetDone(x, isUni(id))
    // Runde = gleicher Satz-Typ an gleicher Position (k-ter Arbeitssatz ↔ k-ter Arbeitssatz)
    const decision = afterSetDone({
      exId,
      setType: s.set_type,
      occurrence: typeOccurrence(list, idx),
      pairs,
      setsOf: (id) => setsOf(id).map((x) => ({ set_type: x.set_type, done: isDone(id, x) })),
    })
    if (decision.rest && rest.mode === 'auto') {
      // Pausenlänge nach Satztyp: vor Drop keine, nach Aufwärmen kurz, sonst Übungs-/Standardpause.
      const nextEx = decision.next ?? exId
      // Nächster Satz: bei derselben Übung der nächste offene dahinter, sonst der
      // erste offene der nächsten Übung (Supersatz: nächste Runde von A1).
      const nextList = setsOf(nextEx)
      const nextSet =
        nextEx === exId
          ? (nextList.find((x) => x.set_number > s.set_number && !isDone(nextEx, x)) ??
            nextList.find((x) => !isDone(nextEx, x)))
          : nextList.find((x) => !isDone(nextEx, x))
      // Pause gehört zur gerade erledigten Übung (z. B. 3:00 nach Kniebeugen) – auch beim Wechsel zur nächsten
      const base = getExerciseRest(exId) ?? rest.total
      const sec = restSecondsAfter(s.set_type, nextSet?.set_type ?? null, base, getRestRules())
      if (sec > 0) rest.start(sec)
      else {
        rest.stop()
        showToast({ text: 'Ohne Pause weiter: Dropsatz', actions: [] })
      }
    } else if (decision.next && rest.mode === 'auto') {
      showToast({ text: `Ohne Pause weiter: ${exById.get(decision.next)?.name ?? 'Partner-Übung'}`, actions: [] })
    }
    // Kein automatischer Wechsel zur nächsten Übung/zum Supersatz-Partner – du entscheidest selbst.
    try {
      navigator.vibrate?.(15)
    } catch {
      /* ignore */
    }
  }

  // Übungen, die gerade aus dem Training entfernt werden (Löschen läuft noch).
  const removingIds = useRef<Set<string>>(new Set())

  function addExerciseToday(id: string) {
    removingIds.current.delete(id)
    if (woId) appendOrder(woId, [id])
    selectExercise(id)
    // Im Plan als Supersatz vorgegeben → Partner gleich mit dazu (wie „Supersatz“ im Menü)
    const queue = woId ? getPlanQueue(woId) : null
    const partner = queue ? plannedPartner(userPrefs.setPlans[queue.planId], id, queue.ids) : null
    if (woId && partner && exById.has(partner) && !todayExIds.includes(partner)) {
      const others = getPairs(woId).filter((p) => !p.includes(id) && !p.includes(partner))
      setPairs(woId, [...others, [id, partner]])
      appendOrder(woId, [id, partner])
      selectExercise(partner)
      setExerciseId(id)
    }
    setSheet(null)
    setPickerQuery('')
    bump()
  }

  // Neu angelegte Übung als Ersatz: tauschen, sobald sie in der Liste ist
  const [libSwap, setLibSwap] = useState<{ from: string; to: string } | null>(null)
  /** Suche läuft für einen Tausch: gewählte Übung ersetzt diese hier */
  const [swapFrom, setSwapFrom] = useState<string | null>(null)
  useEffect(() => {
    if (sheet !== 'picker' && !libOpen) setSwapFrom(null)
  }, [sheet, libOpen])
  useEffect(() => {
    if (!libSwap || !exById.has(libSwap.to)) return
    setLibSwap(null)
    swapExercise(libSwap.from, libSwap.to)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [libSwap, exById])
  /** Übung aus Auswahl oder Bibliothek: ersetzt beim Tauschen, sonst kommt sie dazu */
  const pickExercise = (id: string) => (swapFrom ? swapExercise(swapFrom, id) : addExerciseToday(id))
  const pickNew = (id: string) => (swapFrom ? setLibSwap({ from: swapFrom, to: id }) : setLibAddId(id))

  // Aus der Bibliothek neu angelegte Übung: hinzufügen, sobald sie in der Liste ist.
  useEffect(() => {
    if (!libAddId || !exById.has(libAddId)) return
    setLibAddId('')
    addExerciseToday(libAddId)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [libAddId, exById])

  function pairWith(partnerId: string) {
    if (!woId || !exerciseId) return
    const current = exerciseId
    const next = getPairs(woId).filter((p) => !p.includes(current) && !p.includes(partnerId))
    next.push([current, partnerId])
    setPairs(woId, next)
    appendOrder(woId, [current, partnerId])
    selectExercise(partnerId) // legt beim Partner ggf. die Standard-Sätze an
    setExerciseId(current)
    setSheet(null)
    setPickerQuery('')
    bump()
  }

  function unpair(exId: string) {
    if (!woId) return
    setPairs(
      woId,
      getPairs(woId).filter((p) => !p.includes(exId)),
    )
    bump()
  }

  // Plan = Reihenfolge-Vorlage: nicht alles vorab anlegen, sondern Übung für
  // Übung dazuholen. So bleibt die Leiste kurz und spontane Übungen passen rein.
  const planQueue = useMemo(
    () => (woId ? getPlanQueue(woId) : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [woId, sessionVer],
  )
  const queuePlan = plans?.find((p) => p.id === planQueue?.planId)
  const remainingPlanIds = (planQueue?.ids ?? []).filter(
    (id) => !todayExIds.includes(id) && exById.has(id) && id !== exerciseId,
  )

  function loadPlanOrdered(plan: PlanWithExercises) {
    if (!woId) return
    setPlanQueue(woId, { planId: plan.id, ids: plan.exercise_ids })
    const first = plan.exercise_ids.find((id) => !todayExIds.includes(id) && exById.has(id))
    if (first) addExerciseToday(first)
    setSheet(null)
    bump()
  }

  // „▶ Plan" auf dem Start-Screen: Training anlegen, dann Plan laden.
  useEffect(() => {
    if (!pendingPlanId || !todaysWorkout) return
    const p = plans?.find((x) => x.id === pendingPlanId)
    setPendingPlanId('')
    if (p) loadPlanOrdered(p)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pendingPlanId, todaysWorkout])

  // „Starten" auf der Pläne-Seite: navigate('/', { state: { startPlanId } }).
  // Einmalig ausführen, dann den State leeren (kein erneutes Auslösen bei Reload).
  const location = useLocation()
  const handledStartKey = useRef('')
  useEffect(() => {
    const startPlanId = (location.state as { startPlanId?: string } | null)?.startPlanId
    if (!startPlanId || handledStartKey.current === location.key) return
    if (!workouts || !plans || (todaysWorkout && !workoutSets)) return // Daten abwarten
    handledStartKey.current = location.key
    navigate('.', { replace: true, state: null })
    const p = plans.find((x) => x.id === startPlanId)
    if (!p) return
    if (todaysWorkout) {
      loadPlanOrdered(p)
    } else {
      setPendingPlanId(p.id)
      startWorkout()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location.key, location.state, workouts, plans, todaysWorkout, workoutSets])

  // Beim Öffnen automatisch die erste noch offene Übung wählen.
  useEffect(() => {
    if (exerciseId) return
    const ids = todayExIds.filter((id) => !removingIds.current.has(id))
    if (ids.length === 0) return
    const firstOpen = ids.find((id) => setsOf(id).some((s) => !isSetDone(s, isUni(id))))
    setExerciseId(firstOpen ?? ids[0])
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [exerciseId, todayExIds])

  const openSets = (workoutSets ?? []).filter((s) => !isSetDone(s, isUni(s.exercise_id)))
  // Anders trainiert als geplant? Beim Beenden fragen, ob das in den Plan soll (Standard: nur heute)
  const planContent = usePlanContent()
  const [adopt, setAdopt] = useState(false)
  const changes =
    queuePlan && woId
      ? planChanges(
          queuePlan.exercise_ids,
          getSwaps(woId),
          todayExIds.filter((id) => setsOf(id).some((s) => isSetDone(s, isUni(id)))),
        )
      : null
  const doneCount = (workoutSets?.length ?? 0) - openSets.length

  function finishNew() {
    // finishWorkout zählt nur erledigte Sätze — offene werden hier ggf. entfernt.
    // Kennzahlen für den Buddy-Moment vor dem Aufräumen festhalten.
    const doneSets = (workoutSets ?? []).filter((s) => isSetDone(s, isUni(s.exercise_id)))
    const firstMs = workoutSets?.length ? Math.min(...workoutSets.map((s) => Date.parse(s.created_at))) : Date.now()
    const mins = Math.round((Date.now() - firstMs) / 60000)
    const prCount = todayPrs.length || (prName ? 1 : 0)
    if (dropOpenSets) for (const s of openSets) deleteSet.mutate(s)
    if (adopt && changes && queuePlan)
      void planContent
        .apply(queuePlan, changes.next, changes.swapped)
        .catch(() => showToast({ text: `„${queuePlan.name}“ konnte nicht geändert werden`, actions: [] }))
    setSheet(null)
    finishWorkout()
    if (woId) {
      // Wirklich beenden: Trainingsseite zeigt danach „Training beendet“ (Fortsetzen möglich)
      markWorkoutFinished(woId)
      try {
        localStorage.setItem(`wo_minutes_${woId}`, String(mins))
      } catch {
        /* ignore */
      }
      setFinished.mutate({ id: woId, finished: true })
      rest.stop()
    }
    if (woId && doneSets.length > 0) {
      // Großer Buddy-Moment (einmal pro Training, Host lebt in App.tsx).
      showBuddyMoment({
        key: `finish-${woId}`,
        mood: prCount > 0 ? 'proud' : 'cheer',
        title: 'Training geschafft!',
        subtitle: prCount > 0 ? 'Neuer Rekord – ich bin so stolz auf dich!' : 'Stark durchgezogen.',
        chips: [
          ...(mins > 0 && mins < 300 ? [{ value: String(mins), label: 'Min' }] : []),
          { value: String(doneSets.length), label: doneSets.length === 1 ? 'Satz' : 'Sätze' },
          { value: Math.round(totalVolume(doneSets)).toLocaleString('de-DE'), label: 'kg' },
          ...(prCount > 0
            ? [{ value: String(prCount), label: prCount === 1 ? 'Rekord' : 'Rekorde', accent: true }]
            : []),
        ],
      })
    }
  }

  /** Übung aus dem heutigen Training entfernen und direkt die nächste wählen. */
  function removeExerciseToday(exId: string) {
    const list = setsOf(exId)
    removingIds.current.add(exId)
    const remaining = todayExIds.filter((id) => !removingIds.current.has(id))
    const idx = todayExIds.indexOf(exId)
    const after = todayExIds.slice(idx + 1).find((id) => !removingIds.current.has(id))
    list.forEach((s) => deleteSet.mutate(s))
    unpair(exId)
    setExerciseId(after ?? remaining[remaining.length - 1] ?? '')
    setSheet(null)
  }

  /**
   * Übung tauschen: Die andere ersetzt die aktuelle (nicht erledigte Sätze fallen weg, erledigte bleiben), auch in
   * der Plan-Liste für heute. Ob das in den Plan soll, fragt die App erst am Ende (`planChanges`).
   */
  function swapExercise(fromId: string, toId: string) {
    if (todayExIds.includes(toId)) {
      setExerciseId(toId)
      setSheet(null)
      return
    }
    const list = setsOf(fromId)
    const done = list.filter((x) => isPerformed(x))
    removingIds.current.add(fromId)
    list.filter((x) => !isPerformed(x)).forEach((x) => deleteSet.mutate(x))
    if (done.length === 0) unpair(fromId)
    if (woId) addSwap(woId, fromId, toId)
    if (woId && planQueue) {
      setPlanQueue(woId, { ...planQueue, ids: planQueue.ids.map((id) => (id === fromId ? toId : id)) })
    }
    setAltAi(null)
    addExerciseToday(toId)
  }

  // ?pick=<planId> (z. B. Buddy-Hinweis): Trainingstag nur für heute wählen – startet nichts
  const pickParam = searchParams.get('pick')
  useEffect(() => {
    if (!pickParam) return
    setDayChoice(today, pickParam)
    setSearchParams(
      (p) => {
        const n = new URLSearchParams(p)
        n.delete('pick')
        return n
      },
      { replace: true },
    )
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pickParam])

  // Von „Heute“: ?start=<planId> bzw. ?start=free startet direkt (danach Parameter weg)
  const startParam = searchParams.get('start')
  useEffect(() => {
    if (!startParam || plans === undefined || workouts === undefined) return
    setSearchParams(
      (p) => {
        const n = new URLSearchParams(p)
        n.delete('start')
        return n
      },
      { replace: true },
    )
    if (startParam === 'free') {
      guarded(() => {
        setFreeStarted(true)
        if (!todaysWorkout) startWorkout()
        setSheet('picker')
      })
      return
    }
    const p = plans.find((x) => x.id === startParam)
    if (!p) return
    guarded(() => {
      if (todaysWorkout) loadPlanOrdered(p)
      else {
        setPendingPlanId(p.id)
        startWorkout()
      }
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [startParam, plans, workouts])

  const dateLabel = new Date(today + 'T00:00:00').toLocaleDateString('de-DE', { weekday: 'long' })

  // Übungsleiste: aktive Übung (z. B. nach „Nächste“) waagerecht ins Bild holen
  const stripRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const strip = stripRef.current
    const chip = strip?.querySelector<HTMLElement>(`[data-ex="${exerciseId}"]`)
    if (!strip || !chip) return
    const left = chip.offsetLeft - (strip.clientWidth - chip.clientWidth) / 2
    strip.scrollTo({ left: Math.max(0, left), behavior: 'smooth' })
  }, [exerciseId])

  // ---- Heute noch kein Training (oder ein leeres, noch nicht begonnenes): Start-Screen ----
  const emptyToday =
    !!todaysWorkout &&
    workoutSets !== undefined &&
    workoutSets.length === 0 &&
    !selectedExercise &&
    !freeStarted &&
    !pendingPlanId &&
    sheet === null
  const finishedNow = !!todaysWorkout && !emptyToday && isWorkoutFinished(todaysWorkout)
  const runningView = !!todaysWorkout && !emptyToday && !finishedNow
  useMarkWorkoutView(runningView)
  if ((!todaysWorkout || emptyToday) && trainingView === 'verlauf') {
    return (
      <div className="space-y-4">
        <TabHeader overline="Deine Entwicklung" title="Training" />
        <ViewSwitch options={TRAINING_VIEWS} />
        <History embedded extra={<TrainingLinks />} />
      </div>
    )
  }
  if (finishedNow && todaysWorkout) {
    if (trainingView === 'verlauf')
      return (
        <div className="space-y-4">
          <TabHeader overline="Deine Entwicklung" title="Training" />
          <ViewSwitch options={TRAINING_VIEWS} />
          <History embedded extra={<TrainingLinks />} />
        </div>
      )
    let minutes: number | null = null
    try {
      const v = Number(localStorage.getItem(`wo_minutes_${todaysWorkout.id}`))
      minutes = Number.isFinite(v) && v > 0 ? v : null
    } catch {
      /* ignore */
    }
    return (
      <div className="space-y-4 pb-20">
        <TabHeader
          overline={new Date(today + 'T00:00:00').toLocaleDateString('de-DE', {
            weekday: 'long',
            day: 'numeric',
            month: 'long',
          })}
          title="Training"
        />
        <ViewSwitch options={TRAINING_VIEWS} />
        <FinishedView
          title={queuePlan?.name ?? 'Freies Training'}
          minutes={minutes}
          sets={workoutSets ?? []}
          exById={exById}
          prs={todayPrs}
          onResume={() => {
            resumeWorkout(todaysWorkout.id)
            setFinished.mutate({ id: todaysWorkout.id, finished: false })
            bump()
          }}
          onShare={shareToday}
          onSaveAsPlan={
            queuePlan
              ? undefined
              : async () => {
                  const done = (workoutSets ?? []).filter(isPerformed)
                  const ids = exerciseOrder(done).filter((id) => exById.has(id))
                  const name = suggestPlanName(ids.map((id) => exById.get(id)!.muscle_group))
                  return planBuilder.fromList(name, ids)
                }
          }
        />
        {shareContent && (
          <ShareSheet
            content={shareContent}
            mood={todayPrs.length ? 'proud' : 'cheer'}
            filename={`training-${today}`}
            onClose={() => setShareContent(null)}
          />
        )}
      </div>
    )
  }
  if (!todaysWorkout || emptyToday) {
    return (
      <HomeStart
        today={today}
        busy={busy}
        error={saveError}
        onStartPlan={(p) =>
          guarded(() => {
            if (todaysWorkout) {
              loadPlanOrdered(p)
            } else {
              setPendingPlanId(p.id)
              startWorkout()
            }
          })
        }
        onStartFree={() =>
          guarded(() => {
            // Freies Training: direkt in die Übungsauswahl
            setFreeStarted(true)
            if (!todaysWorkout) startWorkout()
            setSheet('picker')
          })
        }
      />
    )
  }

  // ---- Laufendes Training ----
  const hasSets = (workoutSets?.length ?? 0) > 0
  const active = selectedExercise
  const activeSets = active ? setsOf(active.id) : []
  const pair = active ? pairOf(pairs, active.id) : null
  const curIdx = todayExIds.indexOf(exerciseId)
  const nextExId = curIdx >= 0 ? todayExIds[curIdx + 1] : undefined
  const q = pickerQuery.trim().toLowerCase()
  const pickerPool = (exercises ?? []).filter((e) =>
    sheet === 'pair' ? e.id !== exerciseId && !pairOf(pairs, e.id) : true,
  )
  const pickerMuscles = MUSCLE_GROUPS.filter((m) => pickerPool.some((e) => e.muscle_group === m))
  const pickerSplit = splitByHistory(
    pickerPool
      .filter((e) => !pickerMuscle || e.muscle_group === pickerMuscle)
      .filter((e) => !q || e.name.toLowerCase().includes(q) || e.muscle_group.toLowerCase().includes(q)),
    lastTimes.last,
  )
  const startMs = hasSets ? Math.min(...workoutSets!.map((s) => Date.parse(s.created_at))) : Date.now()
  const minutes = Math.round((Date.now() - startMs) / 60000)

  const volume = Math.round(totalVolume(workoutSets ?? []))
  const secondary = (active?.secondary_muscles ?? []).slice(0, 2)
  const canSwap = !!active && !activeSets.some((x) => isPerformed(x))
  const repRange = active
    ? active.target_rep_min === active.target_rep_max
      ? `${active.target_rep_min}`
      : `${active.target_rep_min}–${active.target_rep_max}`
    : ''

  return (
    <div className="space-y-3 pb-20 pt-[env(safe-area-inset-top)]">
      <Confetti show={confetti} onDone={() => setConfetti(false)} />
      {/* Rekord als schwebender Hinweis oben — verschiebt den Inhalt nicht */}
      {prName && confetti && (
        <div className="pointer-events-none fixed inset-x-0 top-[calc(env(safe-area-inset-top)+10px)] z-30 mx-auto max-w-md px-4">
          <div className="flex animate-[pop_0.35s_ease-out] items-center justify-center gap-2 rounded-[10px] bg-cocoa py-2 pl-2.5 pr-4 text-sm font-bold text-bg shadow-lg dark:bg-sand-light dark:text-cocoa">
            <MyBuddy size={26} mood="proud" animate={false} className="-my-1.5" />
            <Trophy size={15} className="text-brand" />
            Neuer Rekord: {prName}
          </div>
        </div>
      )}

      {/* Hauptkarte: Dauer groß, Sätze & Volumen daneben, Fortschritt als Segmente */}
      <header
        className="hero relative overflow-hidden bg-cocoa p-5 text-bg shadow-[0_18px_40px_-20px_rgb(0_0_0/0.5)] dark:bg-sand-light dark:text-cocoa dark:shadow-none"
        style={enter(0)}
      >
        <div className="flex min-h-10 items-center justify-between gap-3">
          <p className="min-w-0 truncate text-[13px] font-medium text-bg/60 dark:text-cocoa-light">
            {queuePlan ? queuePlan.name : 'Freies Training'} · {dateLabel}
          </p>
          {hasSets && (
            <button
              className="btn h-10 shrink-0 bg-bg/10 px-4 text-sm text-bg dark:bg-white/10 dark:text-cocoa rounded-[12px]"
              onClick={() => setSheet('finish')}
            >
              Beenden
            </button>
          )}
        </div>
        {hasSets ? (
          <>
            <div className="mt-1 flex items-end justify-between gap-3">
              <div className="min-w-0">
                <BigNum value={<SessionClock startMs={startMs} />} size="xl" />
                <p className="mt-1.5 text-xs text-bg/60 dark:text-cocoa-light">Dauer</p>
              </div>
              <div className="flex shrink-0 gap-5 text-right">
                <div>
                  <BigNum
                    value={
                      <>
                        {doneCount}
                        <span className="text-[16px] opacity-50">/{workoutSets!.length}</span>
                      </>
                    }
                  />
                  <p className="mt-1.5 text-xs text-bg/60 dark:text-cocoa-light">Sätze</p>
                </div>
                <div>
                  <BigNum
                    value={
                      volume >= 1000
                        ? (volume / 1000).toLocaleString('de-DE', { maximumFractionDigits: 1 })
                        : volume.toLocaleString('de-DE')
                    }
                    unit={volume >= 1000 ? 't' : 'kg'}
                  />
                  <p className="mt-1.5 text-xs text-bg/60 dark:text-cocoa-light">Volumen</p>
                </div>
              </div>
            </div>
            <SessionBar done={doneCount} total={workoutSets!.length} />
          </>
        ) : (
          <h1 className="mt-1 text-[32px] font-bold leading-none tracking-[-0.035em]">Los geht’s</h1>
        )}
      </header>

      {saveError && (
        <div className="flex items-start gap-2 rounded-2xl bg-cream px-3 py-2.5 text-xs text-cocoa">
          <AlertTriangle size={14} className="mt-0.5 shrink-0 text-gold" />
          <span>{saveError.message} — wird automatisch erneut gesendet, sobald wieder Verbindung besteht.</span>
        </div>
      )}

      {/* Übungsleiste: heute dabei + (gestrichelt) was laut Plan noch kommt */}
      {hasSets && (
        <div
          ref={stripRef}
          className="-mx-4 flex gap-2 overflow-x-auto scroll-smooth px-4 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          style={enter(1)}
        >
          {todayExIds.map((id) => {
            const ex = exById.get(id)
            const list = setsOf(id)
            const d = list.filter((s) => isSetDone(s, isUni(id))).length
            const complete = list.length > 0 && d === list.length
            const isActive = id === exerciseId
            const p = pairOf(pairs, id)
            return (
              <Fragment key={id}>
                {p && p[1] === id && (
                  <Link2 size={14} className="-mx-1 shrink-0 self-center text-cocoa-muted" aria-label="Supersatz" />
                )}
                <button
                  data-ex={id}
                  onClick={() => setExerciseId(id)}
                  aria-current={isActive ? 'true' : undefined}
                  className={`flex h-[60px] min-w-[6.5rem] max-w-[10rem] shrink-0 flex-col justify-center rounded-2xl px-3 text-left transition duration-200 active:scale-95 ${
                    isActive ? 'bg-cocoa text-bg' : 'bg-cream text-cocoa'
                  }`}
                >
                  <span className="flex w-full min-w-0 items-center gap-1 text-sm font-semibold">
                    {complete && (
                      <Check size={13} strokeWidth={3} className={`shrink-0 ${isActive ? '' : 'text-brand'}`} />
                    )}
                    <span className="truncate">{ex?.name ?? 'Übung'}</span>
                  </span>
                  <span className="mt-1.5 flex w-full items-center gap-2">
                    <span
                      className={`h-1 flex-1 overflow-hidden rounded-full ${isActive ? 'bg-bg/20' : 'bg-sand'}`}
                      aria-hidden
                    >
                      <span
                        className="block h-full rounded-full bg-brand transition-[width] duration-500"
                        style={{ width: `${list.length ? Math.round((d / list.length) * 100) : 0}%` }}
                      />
                    </span>
                    <span
                      className={`tabular shrink-0 text-[11px] font-semibold ${isActive ? 'opacity-70' : 'text-cocoa-muted'}`}
                    >
                      {d}/{list.length}
                    </span>
                  </span>
                </button>
              </Fragment>
            )
          })}
          {remainingPlanIds.map((id) => (
            <button
              key={id}
              onClick={() => addExerciseToday(id)}
              className="flex h-[60px] min-w-[6.5rem] max-w-[10rem] shrink-0 flex-col justify-center rounded-2xl border-[1.5px] border-dashed border-sand-dark px-3 text-left transition active:scale-95"
              aria-label={`${exById.get(id)?.name ?? 'Übung'} als Nächstes`}
            >
              <span className="w-full truncate text-sm font-semibold text-cocoa-light">{exById.get(id)?.name}</span>
              <span className="mt-1 text-[11px] text-cocoa-muted">geplant</span>
            </button>
          ))}
        </div>
      )}
      {/* Leeres Training: Plan als Vorlage oder erste Übung wählen */}
      {!hasSets && !active && (
        <section className="space-y-3" style={enter(1)}>
          {plans && plans.length > 0 && (
            <>
              <SectionHead title="Plan als Vorlage" />
              <div className="grid grid-cols-2 gap-2.5 [&>*:last-child:nth-child(odd)]:col-span-2">
                {plans.map((p, i) => {
                  const n = p.exercise_ids.filter((id) => exById.has(id)).length
                  const m = estimateMinutes(n)
                  return (
                    <button
                      key={p.id}
                      className="card press anim-rise flex h-[132px] flex-col justify-between text-left disabled:opacity-50"
                      style={{ animationDelay: `${i * 50}ms` }}
                      onClick={() => guarded(() => loadPlanOrdered(p))}
                      disabled={busy || n === 0}
                      aria-label={`${p.name} starten`}
                    >
                      <span className="flex w-full items-start justify-between gap-2">
                        <BigNum value={m || n} unit={m ? 'min' : n === 1 ? 'Übung' : 'Übungen'} size="lg" />
                        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-[14px] bg-cocoa text-bg">
                          <Play size={14} className="ml-0.5 fill-current" />
                        </span>
                      </span>
                      <span className="min-w-0">
                        <span className="block truncate text-[15px] font-semibold">{p.name}</span>
                        <span className="block truncate text-xs text-cocoa-light">
                          {n} {n === 1 ? 'Übung' : 'Übungen'}
                        </span>
                      </span>
                    </button>
                  )
                })}
              </div>
            </>
          )}
          <button className="btn-primary h-[54px] w-full gap-2 text-base" onClick={() => setSheet('picker')}>
            <Plus size={18} strokeWidth={2.5} /> Übung wählen
          </button>
        </section>
      )}

      {/* Aktive Übung */}
      {active && (
        <section className="card space-y-3 px-3 pb-3 pt-4" style={enter(2)}>
          {pair && (
            <div className="grid grid-cols-2 gap-1 rounded-[14px] bg-sand p-1">
              {pair.map((id, i) => (
                <button
                  key={id}
                  onClick={() => setExerciseId(id)}
                  className={`h-9 truncate rounded-[12px] px-2.5 text-xs font-semibold transition-colors duration-200 ${
                    id === exerciseId ? 'bg-cocoa text-bg' : 'text-cocoa-light'
                  }`}
                >
                  A{i + 1} · {exById.get(id)?.name}
                </button>
              ))}
            </div>
          )}
          <div className="flex items-start justify-between gap-2 px-1">
            <div className="min-w-0">
              {curIdx >= 0 && todayExIds.length > 1 && (
                <Label className="tabular">
                  Übung {curIdx + 1} von {todayExIds.length}
                </Label>
              )}
              <h2 className="mt-0.5 truncate text-[26px] font-bold leading-tight tracking-[-0.03em]">{active.name}</h2>
              <p className="truncate text-[13px] text-cocoa-light">
                {[active.muscle_group, ...secondary].join(' · ')}
                {pair && ' · Supersatz'}
              </p>
            </div>
            <button
              className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-sand text-cocoa transition active:scale-90"
              onClick={() => setSheet('menu')}
              aria-label="Übungs-Optionen"
            >
              <MoreHorizontal size={18} />
            </button>
          </div>
          {(activeHowTo || canSwap) && (
            <div className="flex gap-2 px-1">
              {activeHowTo && (
                <button
                  className="flex h-10 items-center gap-1.5 rounded-[10px] bg-sand px-3.5 text-[13px] font-semibold text-cocoa transition active:scale-95"
                  onClick={() => setHowToOpen(true)}
                >
                  <PlayCircle size={15} /> Ausführung
                </button>
              )}
              {canSwap && (
                <button
                  className="flex h-10 items-center gap-1.5 rounded-[10px] bg-sand px-3.5 text-[13px] font-semibold text-cocoa transition active:scale-95"
                  onClick={() => setSheet('alts')}
                  aria-label="Übung tauschen (Gerät besetzt)"
                >
                  <RefreshCw size={14} /> Tauschen
                </button>
              )}
            </div>
          )}
          {suggestion && (
            <button
              type="button"
              onClick={() => setTipOpen((o) => !o)}
              aria-expanded={tipOpen}
              className="block w-full rounded-2xl bg-sand px-3.5 py-2.5 text-left"
            >
              <span className="flex items-baseline gap-2">
                <span className="text-[12px] font-semibold uppercase tracking-[0.06em] text-cocoa-muted">Ziel</span>
                {suggestion.suggestedWeight > 0 && (
                  <span className="tabular text-[17px] font-bold tracking-[-0.02em]">
                    {suggestion.suggestedWeight.toLocaleString('de-DE', { maximumFractionDigits: 2 })} kg
                  </span>
                )}
                <span className="tabular text-[13px] text-cocoa-light">{repRange} Wdh.</span>
                <span className={`ml-auto shrink-0 text-xs font-semibold ${tipStyles[suggestion.action]}`}>
                  {ACTION_LABEL[suggestion.action]}
                </span>
              </span>
              <span className={`mt-0.5 text-xs text-cocoa-light ${tipOpen ? 'block' : 'line-clamp-1'}`}>
                {suggestion.reason}
              </span>
            </button>
          )}
          {activeSets.length > 0 ? (
            <div className="space-y-0.5">
              <SetTableHeader />
              {sorting && (
                <p className="px-1 pb-1 text-xs text-cocoa-muted">
                  Am Griff rechts ziehen, um die Reihenfolge zu ändern.
                </p>
              )}
              {sorting ? (
                <SortableSets
                  items={activeSets}
                  hold={0}
                  onMove={(from, to) => moveSet(activeSets, from, to)}
                  render={(s, _i, handle, dragging) => (
                    <div
                      className={`mb-1 flex items-center gap-3 rounded-2xl px-3 py-2 transition-shadow ${
                        dragging ? 'bg-cream shadow-lg ring-1 ring-sand-dark' : 'bg-sand'
                      }`}
                    >
                      <span className="grid h-8 w-8 shrink-0 place-items-center text-[15px] font-bold text-cocoa-light">
                        {s.set_type === 'warmup' ? (
                          <Flame size={15} />
                        ) : s.set_type === 'drop' ? (
                          <ArrowDown size={15} />
                        ) : (
                          badgeFor(s, activeSets)
                        )}
                      </span>
                      <span className="tabular min-w-0 flex-1 truncate text-[17px] font-bold tracking-[-0.02em]">
                        {s.weight.toLocaleString('de-DE', { maximumFractionDigits: 2 })} kg
                        {s.reps > 0 ? ` × ${s.reps}` : ''}
                        {s.set_type !== 'working' && (
                          <span className="text-sm font-normal tracking-normal text-cocoa-muted">
                            {' '}
                            · {s.set_type === 'warmup' ? 'Aufwärmen' : 'Drop'}
                          </span>
                        )}
                      </span>
                      <span
                        {...handle}
                        role="button"
                        aria-label="Zum Verschieben ziehen"
                        className="grid h-11 w-11 shrink-0 cursor-grab place-items-center rounded-full bg-cream text-cocoa-light active:cursor-grabbing dark:bg-sand-light"
                      >
                        <GripVertical size={18} />
                      </span>
                    </div>
                  )}
                />
              ) : (
                activeSets.map((s) => (
                  <CompactSetRow
                    key={s.id}
                    set={s}
                    exercise={active}
                    badge={badgeFor(s, activeSets)}
                    prev={prevFor(active.id, s, activeSets)}
                    onDone={() => onSetDone(active.id, s)}
                    flash={flashId === s.id}
                    onSortMode={activeSets.length > 1 ? () => setSorting(true) : undefined}
                    onChangeType={(t) => changeSetType(s, t)}
                    onDeleted={onSetDeleted}
                    onDuplicate={() => duplicateSet(s)}
                  />
                ))
              )}
              {activeSets.length > 1 && (
                <button
                  type="button"
                  onClick={() => setSorting((v) => !v)}
                  className={`mx-auto mt-1 flex h-10 items-center gap-1.5 rounded-[12px] px-4 text-xs font-semibold transition active:scale-95 ${
                    sorting ? 'bg-cocoa text-bg' : 'text-cocoa-light'
                  }`}
                >
                  {sorting ? (
                    <>
                      <Check size={14} strokeWidth={3} /> Fertig
                    </>
                  ) : (
                    <>
                      <ArrowUpDown size={14} /> Sätze sortieren
                    </>
                  )}
                </button>
              )}
            </div>
          ) : (
            <button className="btn h-12 w-full bg-cocoa text-bg" onClick={addTemplate} disabled={busy}>
              Standard-Sätze anlegen
            </button>
          )}
        </section>
      )}

      {/* Seltener gebraucht: unter der aktiven Übung */}
      {hasSets && (
        <div className="flex gap-2" style={enter(3)}>
          <button
            className="press flex h-11 flex-1 items-center justify-center gap-1.5 rounded-full bg-cream text-sm font-semibold"
            onClick={() => setSheet('picker')}
          >
            <Plus size={16} strokeWidth={2.4} /> Übung hinzufügen
          </button>
          {todayExIds.length + remainingPlanIds.length > 1 && (
            <button
              className="press flex h-11 items-center justify-center gap-1.5 rounded-full bg-cream px-4 text-sm font-semibold"
              onClick={() => setSheet('order')}
            >
              <ArrowUpDown size={15} /> Reihenfolge
            </button>
          )}
        </div>
      )}

      {/* Feste Aktionsleiste über der Tab-Leiste: Pause · Satz · ein Hauptknopf */}
      {active && (
        <div
          className="fixed inset-x-0 z-10 mx-auto max-w-md px-4"
          style={{
            bottom: 'calc(88px + env(safe-area-inset-bottom))',
          }}
        >
          {toast && (
            <div className="anim-fade mb-2 flex items-center gap-2 rounded-[10px] bg-cocoa py-1.5 pl-4 pr-1.5 text-sm text-bg shadow-lg dark:bg-sand-light dark:text-cocoa">
              <span className="min-w-0 flex-1 truncate font-semibold">{toast.text}</span>
              {toast.actions.map((a) => (
                <button
                  key={a.label}
                  type="button"
                  className="flex h-9 shrink-0 items-center gap-1 rounded-[10px] bg-bg/15 px-3 text-xs font-semibold dark:bg-cocoa/10"
                  onClick={() => {
                    setToast(null)
                    a.run()
                  }}
                >
                  {a.icon} {a.label}
                </button>
              ))}
            </div>
          )}
          <div className="flex items-center gap-1.5 rounded-[14px] bg-cream p-1.5 shadow-[0_10px_30px_-8px_rgb(0_0_0/0.18)] ring-1 ring-black/[0.04] dark:shadow-none dark:ring-white/[0.06]">
            <RestControl timer={rest} exercise={active ? { id: active.id, name: active.name } : undefined} />
            {rest.left == null && (
              <>
                <button
                  className="btn h-12 flex-1 gap-1 bg-sand px-3 text-[15px] text-cocoa"
                  onClick={addOne}
                  disabled={busy}
                >
                  <Plus size={17} strokeWidth={2.4} /> Satz
                </button>
                {nextExId || remainingPlanIds[0] ? (
                  <button
                    className="btn-primary h-12 min-w-0 flex-1 gap-0.5 px-3 text-[15px]"
                    onClick={() => (nextExId ? setExerciseId(nextExId) : addExerciseToday(remainingPlanIds[0]))}
                  >
                    Nächste <ChevronRight size={17} strokeWidth={2.4} />
                  </button>
                ) : (
                  <button className="btn-primary h-12 flex-1 gap-1 px-3 text-[15px]" onClick={() => setSheet('finish')}>
                    <Check size={17} strokeWidth={3} /> Fertig
                  </button>
                )}
              </>
            )}
          </div>
        </div>
      )}

      {/* ---- Sheets ---- */}
      {sheet === 'menu' && active && (
        <PremiumSheet
          title={active.name}
          subtitle={[active.muscle_group, pair ? 'Supersatz' : null].filter(Boolean).join(' · ')}
          onClose={() => setSheet(null)}
          bodyClassName="space-y-3"
        >
          {active.notes && (
            <p className="rounded-[20px] bg-cream px-4 py-3 text-sm leading-snug text-cocoa">{active.notes}</p>
          )}
          <div className="divide-y divide-sand-dark/40 overflow-hidden rounded-[20px] bg-cream [&>button]:flex [&>button]:min-h-[3.25rem] [&>button]:w-full [&>button]:items-center [&>button]:gap-3 [&>button]:px-4 [&>button]:py-2.5 [&>button]:text-left [&>button]:text-[15px] [&>button]:font-semibold [&>button]:transition-colors [&>button:active]:bg-sand-light">
            {pair ? (
              <button
                onClick={() => {
                  unpair(active.id)
                  setSheet(null)
                }}
              >
                <MenuIcon>
                  <Unlink size={17} />
                </MenuIcon>
                Supersatz lösen
              </button>
            ) : (
              <button onClick={() => setSheet('pair')}>
                <MenuIcon>
                  <Link2 size={17} />
                </MenuIcon>
                <span className="flex-1">Als Supersatz kombinieren …</span>
                <ChevronRight size={16} className="text-cocoa-muted" />
              </button>
            )}
            <button onClick={() => setSheet('alts')}>
              <MenuIcon>
                <RefreshCw size={17} />
              </MenuIcon>
              <span className="flex-1">Gerät besetzt? Übung tauschen</span>
              <ChevronRight size={16} className="text-cocoa-muted" />
            </button>
            <button onClick={() => setSheet('weights')}>
              <MenuIcon>
                <SlidersHorizontal size={17} />
              </MenuIcon>
              <span className="min-w-0 flex-1">
                <span className="block">Gewichtsstaffelung</span>
                <span className="block truncate text-xs font-normal text-cocoa-muted">{weightStepsLabel(active)}</span>
              </span>
              <ChevronRight size={16} className="text-cocoa-muted" />
            </button>
            <button
              onClick={() => {
                addOne()
                setSheet(null)
              }}
            >
              <MenuIcon>
                <Plus size={17} />
              </MenuIcon>
              Satz hinzufügen
            </button>
            {!activeSets.some((x) => x.set_type === 'warmup' && isSetDone(x, active.unilateral)) && (
              <div className="px-4 py-2.5">
                <div className="flex items-center gap-3">
                  <MenuIcon>
                    <Flame size={17} />
                  </MenuIcon>
                  <span className="min-w-0 flex-1">
                    <span className="block text-[15px] font-semibold">Aufwärmsätze</span>
                    <span className="block truncate text-xs text-cocoa-muted">
                      Steigend bis ~75 % vom Arbeitsgewicht
                    </span>
                  </span>
                </div>
                <span className="ml-12 mt-2 grid grid-cols-4 gap-1 rounded-[14px] bg-sand p-1">
                  {[0, 1, 2, 3].map((n) => {
                    const cur = activeSets.filter((x) => x.set_type === 'warmup').length
                    return (
                      <button
                        key={n}
                        type="button"
                        aria-label={`${n} Aufwärmsätze`}
                        aria-pressed={cur === n}
                        onClick={() => {
                          warmupRamp(n)
                          setSheet(null)
                        }}
                        className={`tabular h-10 rounded-[12px] text-sm font-semibold transition ${
                          cur === n ? 'bg-cocoa text-bg' : 'text-cocoa-light'
                        }`}
                      >
                        {n}
                      </button>
                    )
                  })}
                </span>
              </div>
            )}
            {activeSets.length > 0 && (
              <button
                className="text-brand"
                onClick={async () => {
                  const ok = await askConfirm({
                    title: `„${active.name}“ entfernen?`,
                    text: 'Die heutigen Sätze dieser Übung werden gelöscht.',
                    confirm: 'Entfernen',
                    danger: true,
                  })
                  if (ok) removeExerciseToday(active.id)
                }}
              >
                <MenuIcon danger>
                  <Trash2 size={17} />
                </MenuIcon>
                Aus heutigem Training entfernen
              </button>
            )}
          </div>
        </PremiumSheet>
      )}

      {sheet === 'weights' && active && (
        <WeightStepsSheet
          exercise={active}
          usedWeights={(allSets ?? []).filter((s) => s.exercise_id === active.id && s.reps > 0).map((s) => s.weight)}
          onClose={() => setSheet('menu')}
        />
      )}

      {(sheet === 'picker' || sheet === 'pair') && (
        <PremiumSheet
          title={sheet === 'pair' ? 'Supersatz-Partner wählen' : swapFrom ? 'Übung tauschen' : 'Übung hinzufügen'}
          subtitle={sheet === 'pair' && active ? `Zusammen mit ${active.name}` : undefined}
          onClose={() => {
            setSheet(null)
            setPickerQuery('')
          }}
          bodyClassName="space-y-4"
        >
          <div className="relative">
            <Search
              size={17}
              className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-cocoa-muted"
            />
            <input
              className={`${BIG_INPUT} pl-10`}
              placeholder="Suchen (Name oder Muskel) …"
              value={pickerQuery}
              onChange={(e) => setPickerQuery(e.target.value)}
            />
          </div>
          {sheet === 'picker' && !swapFrom && queuePlan && remainingPlanIds.length > 0 && !q && (
            <div>
              <SheetLabel>Als Nächstes aus „{queuePlan.name}"</SheetLabel>
              <div className="flex flex-wrap gap-2">
                {remainingPlanIds.map((id) => (
                  <button
                    key={id}
                    className="flex h-10 items-center gap-1.5 rounded-[10px] bg-cocoa px-4 text-sm font-semibold text-bg transition active:scale-95"
                    onClick={() => addExerciseToday(id)}
                  >
                    <Plus size={13} strokeWidth={2.5} /> {exById.get(id)?.name}
                  </button>
                ))}
              </div>
            </div>
          )}
          {sheet === 'picker' && !swapFrom && plans && plans.length > 0 && !q && (
            <div>
              <SheetLabel>{queuePlan ? 'Anderes Training laden' : 'Training laden'}</SheetLabel>
              <div className="flex flex-wrap gap-2">
                {plans
                  .filter((p) => p.id !== queuePlan?.id)
                  .map((p) => (
                    <button
                      key={p.id}
                      className="flex h-10 items-center gap-1.5 rounded-[10px] bg-cream px-4 text-sm font-semibold text-cocoa transition active:scale-95"
                      onClick={() => loadPlanOrdered(p)}
                    >
                      <Play size={12} className="fill-current" /> {p.name}
                    </button>
                  ))}
              </div>
            </div>
          )}
          {sheet === 'picker' && (
            <button
              className="flex w-full items-center gap-3 rounded-[20px] bg-cream px-4 py-3 text-left transition-colors active:bg-sand-light"
              onClick={() => {
                setSheet(null)
                setPickerQuery('')
                setLibOpen(true)
              }}
            >
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-[14px] bg-sand text-cocoa">
                <BookOpen size={17} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-[15px] font-semibold">Bibliothek</span>
                <span className="block truncate text-xs text-cocoa-light">Neue Übung mit Animation & Ausführung</span>
              </span>
              <ChevronRight size={16} className="shrink-0 text-cocoa-muted" />
            </button>
          )}
          <div className="-mx-1 flex gap-1.5 overflow-x-auto px-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {[null, ...pickerMuscles].map((m) => (
              <button
                key={m ?? 'alle'}
                aria-pressed={pickerMuscle === m}
                className={`h-9 shrink-0 rounded-[10px] px-3.5 text-[13px] font-semibold transition-colors ${
                  pickerMuscle === m ? 'bg-cocoa text-bg' : 'bg-cream text-cocoa-light'
                }`}
                onClick={() => setPickerMuscle(m)}
              >
                {m ?? 'Alle'}
              </button>
            ))}
          </div>
          {(
            [
              ['Schon gemacht', pickerSplit.done],
              ['Noch nie gemacht', pickerSplit.fresh],
            ] as const
          ).map(
            ([label, list]) =>
              list.length > 0 && (
                <div key={label}>
                  <SheetLabel>{label}</SheetLabel>
                  <ul className="divide-y divide-sand-dark/40 overflow-hidden rounded-[20px] bg-cream">
                    {list.map((e) => {
                      const inToday = todayExIds.includes(e.id)
                      return (
                        <li key={e.id}>
                          <button
                            className="flex min-h-[3.25rem] w-full items-center justify-between gap-3 px-4 py-2.5 text-left transition-colors active:bg-sand-light"
                            onClick={() => {
                              if (sheet === 'pair') pairWith(e.id)
                              else if (inToday) {
                                setExerciseId(e.id)
                                setSheet(null)
                                setPickerQuery('')
                              } else pickExercise(e.id)
                            }}
                          >
                            <span className="min-w-0">
                              <span className="block truncate text-[15px] font-semibold">{e.name}</span>
                              <span className="tabular block truncate text-xs text-cocoa-light">
                                {e.muscle_group}
                                {lastTimes.last.has(e.id) && ` · ${lastTimes.line(e.id)}`}
                              </span>
                            </span>
                            {inToday ? (
                              <span className="flex shrink-0 items-center gap-1 rounded-[8px] bg-sand px-2.5 py-1 text-xs font-semibold text-cocoa-light">
                                <Check size={12} strokeWidth={3} className="text-brand" /> heute
                              </span>
                            ) : (
                              <Plus size={16} className="shrink-0 text-cocoa-muted" />
                            )}
                          </button>
                        </li>
                      )
                    })}
                  </ul>
                </div>
              ),
          )}
          {pickerSplit.done.length + pickerSplit.fresh.length === 0 && (
            <p className="px-1 text-sm text-cocoa-light">
              {sheet === 'picker' && q
                ? 'Keine eigene Übung gefunden.'
                : 'Noch keine eigenen Übungen – wähl oben eine aus der Bibliothek.'}
            </p>
          )}
          {sheet === 'picker' && (q || pickerMuscle) && (
            <LibraryResults
              query={pickerQuery}
              muscle={pickerMuscle}
              onPicked={(ex) => {
                setSheet(null)
                setPickerQuery('')
                pickNew(ex.id)
              }}
            />
          )}
        </PremiumSheet>
      )}

      {libOpen && (
        <LibrarySheet
          onClose={() => setLibOpen(false)}
          onAdded={(ex) => {
            setLibOpen(false)
            pickNew(ex.id)
          }}
          existingAction={{
            label: 'Zum Training hinzufügen',
            run: (ex) => {
              setLibOpen(false)
              if (todayExIds.includes(ex.id)) setExerciseId(ex.id)
              else pickExercise(ex.id)
            },
          }}
        />
      )}

      {howToOpen && active && activeHowTo && (
        <PremiumSheet
          title={active.name}
          subtitle="Ausführung"
          onClose={() => setHowToOpen(false)}
          bodyClassName="space-y-3"
        >
          <ExerciseHowTo item={activeHowTo} />
        </PremiumSheet>
      )}

      {sheet === 'alts' && active && (
        <PremiumSheet
          title="Übung tauschen"
          subtitle={`Statt ${active.name} · ${active.muscle_group}`}
          onClose={() => {
            setSheet(null)
            setAltAi(null)
          }}
          bodyClassName="space-y-4"
        >
          <SwapList
            target={{ id: active.id, name: active.name, muscle: active.muscle_group }}
            exclude={todayExIds}
            onPick={(id) => {
              if (exById.has(id)) swapExercise(active.id, id)
              else setLibSwap({ from: active.id, to: id })
            }}
            onSearch={() => {
              setSwapFrom(active.id)
              setSheet('picker')
            }}
          />
          {gate.enabled && (
            <button className="btn h-12 w-full gap-2 bg-cream text-cocoa" onClick={findAltAi} disabled={altBusy}>
              <Sparkles size={16} className="text-brand" />
              {altBusy ? 'Suche …' : 'Beste Alternative finden'}
              {gate.locked && <PlusBadge />}
            </button>
          )}
          {altAi &&
            (altAi.name ? (
              <button
                className="anim-fade w-full rounded-[20px] bg-cream p-4 text-left text-sm ring-1 ring-inset ring-brand/40"
                onClick={() => {
                  const ex = exercises?.find((e) => e.name === altAi.name)
                  if (ex) swapExercise(active.id, ex.id)
                }}
              >
                <span className="flex items-center gap-1 font-semibold text-cocoa">
                  <Sparkles size={14} className="text-brand" />
                  {altAi.name} <ChevronRight size={15} className="ml-auto text-cocoa-muted" />
                </span>
                <span className="mt-0.5 block text-cocoa-light">{altAi.reason}</span>
              </button>
            ) : (
              <p className="text-sm text-cocoa-light">{altAi.reason || 'Keine passende Alternative gefunden.'}</p>
            ))}
        </PremiumSheet>
      )}

      {activityOpen && <ActivitySheet onClose={() => setActivityOpen(false)} />}
      {sheet === 'finish' && (
        <PremiumSheet
          title="Training beenden"
          onClose={() => setSheet(null)}
          bodyClassName="space-y-4"
          hero={
            <SheetHero
              art={<MyBuddy size={104} mood={prName ? 'proud' : doneCount > 0 ? 'cheer' : 'happy'} />}
              title={doneCount > 0 ? 'Training geschafft!' : 'Training beenden?'}
              subtitle={
                prName
                  ? 'Neuer Rekord – ich bin so stolz auf dich!'
                  : doneCount > 0
                    ? 'Geschafft! Das war richtig stark.'
                    : 'Noch kein Satz abgehakt – weiter geht’s?'
              }
            />
          }
          footer={
            <>
              <button className="btn-primary h-[54px] w-full gap-2 text-base" onClick={finishNew}>
                <Check size={18} strokeWidth={3} />
                Training beenden
              </button>
              <button
                className="w-full py-1.5 text-center text-sm font-semibold text-cocoa-light"
                onClick={() => setSheet(null)}
              >
                Weiter trainieren
              </button>
            </>
          }
        >
          {/* Hauptkarte: die große Zahl (meist Volumen), Übungen als Säulen, Sätze als Füllstand */}
          {(() => {
            const doneSets = (workoutSets ?? []).filter((s) => isSetDone(s, isUni(s.exercise_id)))
            const perEx = exerciseSummary(doneSets)
            const total = workoutSets?.length ?? 0
            const mins = plausibleMinutes(minutes, 300)
            return (
              <SummaryHero
                className="anim-rise"
                overline={queuePlan ? queuePlan.name : 'Freies Training'}
                headline={summaryHeadline({ volumeKg: totalVolume(doneSets), minutes: mins, sets: doneCount })}
                bars={perEx.map((e) => e.volume)}
                stats={[
                  { value: mins != null ? String(mins) : '–', label: 'Minuten' },
                  openSets.length > 0
                    ? { value: String(doneCount), label: `von ${total} Sätzen`, pct: total ? doneCount / total : 0 }
                    : { value: String(doneCount), label: doneCount === 1 ? 'Satz' : 'Sätze' },
                  { value: String(perEx.length), label: perEx.length === 1 ? 'Übung' : 'Übungen' },
                ]}
              />
            )
          })()}

          {(todayPrs.length > 0 || prName) && (
            <div className="card anim-rise" style={{ animationDelay: '80ms' }}>
              <span className="flex items-center gap-1.5">
                <Trophy size={14} strokeWidth={2.5} className="text-brand" />
                <Label>{todayPrs.length > 1 ? `${todayPrs.length} neue Rekorde` : 'Neuer Rekord'}</Label>
              </span>
              <ul className="mt-1 divide-y divide-sand">
                {(todayPrs.length ? todayPrs : [{ id: 'pr', name: prName ?? '', e1: 0, gain: 0 }]).map((p) => (
                  <li key={p.id} className="flex items-center justify-between gap-3 py-2.5">
                    <span className="min-w-0 truncate font-semibold text-cocoa">{p.name}</span>
                    {p.e1 > 0 && (
                      <span className="flex shrink-0 items-center gap-2">
                        <span className="tabular text-[17px] font-bold tracking-[-0.02em]">~{Math.round(p.e1)} kg</span>
                        <span className="tabular rounded-[8px] bg-brand px-1.5 py-0.5 text-xs font-bold text-on-brand">
                          +{Math.max(1, Math.round(p.gain))}
                        </span>
                      </span>
                    )}
                  </li>
                ))}
              </ul>
              <p className="text-[11px] text-cocoa-muted">Geschätztes Maximum (1RM)</p>
            </div>
          )}

          {changes && queuePlan && (
            <div className="card space-y-3">
              <div>
                <p className="text-[17px] font-bold tracking-[-0.01em]">In „{queuePlan.name}“ übernehmen?</p>
                <ul className="mt-1 text-sm text-cocoa-light">
                  {changes.swapped.map(([a, b]) => (
                    <li key={a} className="truncate">
                      {exById.get(b)?.name} statt {exById.get(a)?.name}
                    </li>
                  ))}
                  {changes.added.map((id) => (
                    <li key={id} className="truncate">
                      Neu: {exById.get(id)?.name}
                    </li>
                  ))}
                </ul>
              </div>
              <div className={`${SEG_TRACK} grid-cols-2`} role="radiogroup" aria-label="Änderungen übernehmen">
                {[false, true].map((v) => (
                  <button
                    key={String(v)}
                    type="button"
                    role="radio"
                    aria-checked={adopt === v}
                    className={segBtn(adopt === v)}
                    onClick={() => setAdopt(v)}
                  >
                    {v ? 'Ab jetzt immer' : 'Nur heute'}
                  </button>
                ))}
              </div>
            </div>
          )}

          {openSets.length > 0 && (
            <button
              className="flex min-h-[3.25rem] w-full items-center gap-3 rounded-[20px] bg-cream px-4 py-3 text-left text-sm font-medium"
              onClick={() => setDropOpenSets((v) => !v)}
              role="checkbox"
              aria-checked={dropOpenSets}
            >
              <span
                className={`grid h-5 w-5 shrink-0 place-items-center rounded-md transition-colors ${
                  dropOpenSets ? 'bg-cocoa text-cream' : 'bg-sand ring-1 ring-sand-dark'
                }`}
              >
                {dropOpenSets && <Check size={13} strokeWidth={3} />}
              </span>
              <span className="tabular">{openSets.length} nicht abgehakte Sätze entfernen</span>
            </button>
          )}
          {hype && (
            <p className="anim-fade rounded-[20px] bg-cream px-4 py-3 text-center text-[15px] font-semibold text-cocoa">
              {hype}
            </p>
          )}
          <div className="grid grid-cols-2 gap-2">
            <button className="btn h-12 gap-1.5 bg-cream text-sm text-cocoa" onClick={makeHype} disabled={hypeBusy}>
              <Flame size={16} /> {hypeBusy ? '…' : 'Spruch'}
            </button>
            <button className="btn h-12 gap-1.5 bg-cream text-sm text-cocoa" onClick={shareToday}>
              <Share2 size={16} /> Teilen
            </button>
          </div>
        </PremiumSheet>
      )}
      {sheet === 'order' && woId && (
        <ExerciseOrderSheet
          started={todayExIds}
          planned={remainingPlanIds}
          nameOf={(id) => exById.get(id)?.name ?? 'Übung'}
          doneOf={(id) => {
            const list = setsOf(id)
            return list.length > 0 && list.every((x) => isSetDone(x, isUni(id)))
          }}
          activeId={exerciseId}
          onChange={(started, planned) => {
            setOrder(woId, started)
            if (planQueue) setPlanQueue(woId, { ...planQueue, ids: [...started, ...planned] })
            else if (planned.length) setPlanQueue(woId, { planId: '', ids: [...started, ...planned] })
            bump()
          }}
          onStartNow={(id) => addExerciseToday(id)}
          onClose={() => setSheet(null)}
        />
      )}
      {shareContent && (
        <ShareSheet
          content={shareContent}
          mood={prName ? 'proud' : 'cheer'}
          filename={`training-${today}`}
          onClose={() => setShareContent(null)}
        />
      )}
    </div>
  )
}
