// Fremde Übungsnamen („Bench Press (Barbell)“, „Flat Barbell Bench Press“) eigenen Übungen oder der
// Bibliothek zuordnen. Reihenfolge: gleicher Name wie eine eigene Übung → feste Import-Aliase (Strong/Hevy/
// FitNotes) → unscharfe Vorschläge (`suggestLinks`). Gibt es zur Bibliotheks-Übung schon eine eigene,
// wird die eigene genommen. Ausdauer (Laufen, Rad …) wird zur Aktivität statt zu Sätzen.
// Reine Logik – getestet in exerciseMatch.test.ts.

import { findLibraryMatch, normalize, suggestLinks, type LibraryExercise, type LibraryLinks } from '../exerciseLibrary'
import type { MuscleGroup } from '../../types'
import type { ExerciseHint, ImportWorkout } from './types'
import type { Resolved } from './plan'

export type MapTarget =
  | { kind: 'own'; id: string }
  | { kind: 'library'; id: string }
  | { kind: 'new' }
  | { kind: 'cardio'; sport: string }
  | { kind: 'skip' }

export interface ForeignExercise {
  /** Name wie in der Datei */
  name: string
  sets: number
  workouts: number
  /** Sätze mit Wdh. / nur Zeit / mit Strecke */
  withReps: number
  withTime: number
  withDistance: number
  muscle: MuscleGroup | null
  /** Sieht nach Ausdauer aus (Name/Kategorie und keine Wdh.) */
  cardio: string | null
}

/** Ausdauer-Namen → Sportart der App (src/lib/sports.ts). Bewusst ohne „Row“ allein (Rudern am Kabel ist Kraft). */
const CARDIO: [RegExp, string][] = [
  [/\b(treadmill|laufband|running|run|jogging|jog|laufen|joggen|sprint\w*)\b/, 'run'],
  [
    /\b(indoor cycling|spinning|spin bike|stationary bike|exercise bike|ergometer rad|heimtrainer|assault bike|air bike|echo bike)\b/,
    'spinning',
  ],
  [/\b(cycling|bike|biking|bicycle|radfahren|fahrrad|rad)\b/, 'bike'],
  [/\b(rowing|rower|row machine|rowing machine|rudergerat|ruderergometer|concept ?2)\b/, 'row'],
  [/\b(swimming|swim|schwimmen)\b/, 'swim'],
  [/\b(hiking|hike|wandern)\b/, 'hike'],
  [/\b(walking|walk|gehen|spazieren|spaziergang)\b/, 'walk'],
  [
    /\b(elliptical|cross ?trainer|crosstrainer|stair ?master|stairmaster|stair climber|stepper|treppen\w*|jump rope|seilspringen|skipping|ski erg|skierg)\b/,
    'other',
  ],
]

/** Sportart, wenn der Name nach Ausdauer klingt – sonst null. „Farmer’s Walk“ ist Kraft. */
export function cardioSport(name: string): string | null {
  const n = normalize(name)
  if (/\b(farmer|lunge|lunges|ausfallschritt|carry|sled)\b/.test(n)) return null
  for (const [re, sport] of CARDIO) if (re.test(n)) return sport
  return null
}

/**
 * Feste Zuordnungen für häufige englische Namen aus Strong, Hevy und FitNotes (normalisiert, inkl. Klammer-
 * zusatz). Nur wo die unscharfe Suche danebenliegt oder unsicher ist.
 */
export const IMPORT_ALIASES: Record<string, string> = {
  'bench press': 'Barbell_Bench_Press_-_Medium_Grip',
  'bench press barbell': 'Barbell_Bench_Press_-_Medium_Grip',
  'barbell bench press': 'Barbell_Bench_Press_-_Medium_Grip',
  'flat barbell bench press': 'Barbell_Bench_Press_-_Medium_Grip',
  'bench press dumbbell': 'Dumbbell_Bench_Press',
  'dumbbell bench press': 'Dumbbell_Bench_Press',
  'flat dumbbell bench press': 'Dumbbell_Bench_Press',
  'incline bench press barbell': 'Barbell_Incline_Bench_Press_-_Medium_Grip',
  'incline barbell bench press': 'Barbell_Incline_Bench_Press_-_Medium_Grip',
  'incline bench press dumbbell': 'Incline_Dumbbell_Press',
  'incline dumbbell bench press': 'Incline_Dumbbell_Press',
  'incline dumbbell press': 'Incline_Dumbbell_Press',
  'decline bench press barbell': 'Decline_Barbell_Bench_Press',
  'decline barbell bench press': 'Decline_Barbell_Bench_Press',
  'close grip bench press barbell': 'Close-Grip_Barbell_Bench_Press',
  'close grip barbell bench press': 'Close-Grip_Barbell_Bench_Press',
  'chest press machine': 'Leverage_Chest_Press',
  'squat barbell': 'Barbell_Squat',
  'barbell squat': 'Barbell_Squat',
  'back squat': 'Barbell_Squat',
  'back squat barbell': 'Barbell_Squat',
  squat: 'Barbell_Squat',
  'front squat barbell': 'Front_Barbell_Squat',
  'deadlift barbell': 'Barbell_Deadlift',
  'barbell deadlift': 'Barbell_Deadlift',
  deadlift: 'Barbell_Deadlift',
  'conventional deadlift': 'Barbell_Deadlift',
  'sumo deadlift barbell': 'Sumo_Deadlift',
  'trap bar deadlift': 'Trap_Bar_Deadlift',
  'romanian deadlift barbell': 'Romanian_Deadlift',
  'romanian deadlift': 'Romanian_Deadlift',
  'overhead press barbell': 'Standing_Military_Press',
  'overhead press': 'Standing_Military_Press',
  'standing barbell shoulder press ohp': 'Standing_Military_Press',
  'military press': 'Standing_Military_Press',
  'shoulder press dumbbell': 'Dumbbell_Shoulder_Press',
  'seated dumbbell press': 'Dumbbell_Shoulder_Press',
  'seated dumbbell shoulder press': 'Dumbbell_Shoulder_Press',
  'overhead press dumbbell': 'Dumbbell_Shoulder_Press',
  'shoulder press machine': 'Machine_Shoulder_Military_Press',
  'pull up': 'Pullups',
  'pull ups': 'Pullups',
  pullup: 'Pullups',
  pullups: 'Pullups',
  'pull up weighted': 'Pullups',
  'push up': 'Pushups',
  'push ups': 'Pushups',
  pushup: 'Pushups',
  pushups: 'Pushups',
  'lat pulldown': 'Wide-Grip_Lat_Pulldown',
  'lat pulldown cable': 'Wide-Grip_Lat_Pulldown',
  'lat pulldown machine': 'Wide-Grip_Lat_Pulldown',
  'seated cable row': 'Seated_Cable_Rows',
  'seated row cable': 'Seated_Cable_Rows',
  'seated cable row v grip cable': 'Seated_Cable_Rows',
  'seated cable row v grip': 'Seated_Cable_Rows',
  'cable row': 'Seated_Cable_Rows',
  'bent over row barbell': 'Bent_Over_Barbell_Row',
  'barbell row': 'Bent_Over_Barbell_Row',
  'bent over barbell row': 'Bent_Over_Barbell_Row',
  'bent over row dumbbell': 'One-Arm_Dumbbell_Row',
  'dumbbell row': 'One-Arm_Dumbbell_Row',
  'one arm dumbbell row': 'One-Arm_Dumbbell_Row',
  'bicep curl barbell': 'Barbell_Curl',
  'barbell curl': 'Barbell_Curl',
  'bicep curl dumbbell': 'Dumbbell_Bicep_Curl',
  'dumbbell curl': 'Dumbbell_Bicep_Curl',
  'bicep curl ez bar': 'EZ-Bar_Curl',
  'ez bar curl': 'EZ-Bar_Curl',
  'hammer curl dumbbell': 'Hammer_Curls',
  'hammer curl': 'Hammer_Curls',
  'preacher curl barbell': 'Preacher_Curl',
  'preacher curl ez bar': 'Preacher_Curl',
  'preacher curl dumbbell': 'Two-Arm_Dumbbell_Preacher_Curl',
  'preacher curl machine': 'Machine_Preacher_Curls',
  'triceps pushdown': 'Triceps_Pushdown',
  'triceps pushdown cable straight bar': 'Triceps_Pushdown',
  'triceps pushdown cable': 'Triceps_Pushdown',
  'tricep pushdown': 'Triceps_Pushdown',
  'triceps rope pushdown': 'Triceps_Pushdown_-_Rope_Attachment',
  'triceps pushdown rope': 'Triceps_Pushdown_-_Rope_Attachment',
  'triceps pushdown cable rope': 'Triceps_Pushdown_-_Rope_Attachment',
  'rope pushdown': 'Triceps_Pushdown_-_Rope_Attachment',
  'skullcrusher barbell': 'EZ-Bar_Skullcrusher',
  'skullcrusher ez bar': 'EZ-Bar_Skullcrusher',
  'skull crusher': 'EZ-Bar_Skullcrusher',
  'lying triceps extension barbell': 'Lying_Triceps_Press',
  'triceps extension cable': 'Cable_Rope_Overhead_Triceps_Extension',
  'overhead triceps extension cable': 'Cable_Rope_Overhead_Triceps_Extension',
  'triceps dip': 'Dips_-_Triceps_Version',
  'chest dip': 'Dips_-_Chest_Version',
  dips: 'Dips_-_Triceps_Version',
  'bench dip': 'Bench_Dips',
  'leg press': 'Leg_Press',
  'leg press machine': 'Leg_Press',
  'hack squat machine': 'Hack_Squat',
  'hack squat': 'Hack_Squat',
  'leg extension machine': 'Leg_Extensions',
  'leg extension': 'Leg_Extensions',
  'lying leg curl machine': 'Lying_Leg_Curls',
  'lying leg curl': 'Lying_Leg_Curls',
  'seated leg curl machine': 'Seated_Leg_Curl',
  'seated leg curl': 'Seated_Leg_Curl',
  'leg curl': 'Lying_Leg_Curls',
  'calf raise': 'Standing_Calf_Raises',
  'standing calf raise': 'Standing_Calf_Raises',
  'standing calf raise machine': 'Standing_Calf_Raises',
  'seated calf raise': 'Seated_Calf_Raise',
  'seated calf raise machine': 'Seated_Calf_Raise',
  'chest fly dumbbell': 'Dumbbell_Flyes',
  'dumbbell fly': 'Dumbbell_Flyes',
  'dumbbell flyes': 'Dumbbell_Flyes',
  'incline chest fly dumbbell': 'Incline_Dumbbell_Flyes',
  'chest fly machine': 'Butterfly',
  'pec deck': 'Butterfly',
  'pec deck machine': 'Butterfly',
  'butterfly pec deck': 'Butterfly',
  'reverse fly dumbbell': 'Reverse_Flyes',
  'lateral raise dumbbell': 'Side_Lateral_Raise',
  'lateral raise': 'Side_Lateral_Raise',
  'front raise dumbbell': 'Front_Dumbbell_Raise',
  'shrug barbell': 'Barbell_Shrug',
  'barbell shrug': 'Barbell_Shrug',
  'shrug dumbbell': 'Dumbbell_Shrug',
  'upright row barbell': 'Upright_Barbell_Row',
  'face pull cable': 'Face_Pull',
  'face pull': 'Face_Pull',
  'hip thrust barbell': 'Barbell_Hip_Thrust',
  'hip thrust': 'Barbell_Hip_Thrust',
  'glute bridge barbell': 'Barbell_Glute_Bridge',
  'bulgarian split squat': 'Split_Squat_with_Dumbbells',
  'bulgarian split squat dumbbell': 'Split_Squat_with_Dumbbells',
  'lunge dumbbell': 'Dumbbell_Lunges',
  lunge: 'Dumbbell_Lunges',
  'walking lunge dumbbell': 'Dumbbell_Lunges',
  'lunge barbell': 'Barbell_Lunge',
  'step up dumbbell': 'Dumbbell_Step_Ups',
  'goblet squat kettlebell': 'Goblet_Squat',
  'goblet squat dumbbell': 'Goblet_Squat',
  'goblet squat': 'Goblet_Squat',
  'hip abductor machine': 'Thigh_Abductor',
  'hip adductor machine': 'Thigh_Adductor',
  'back extension': 'Hyperextensions_Back_Extensions',
  'back extension hyperextension': 'Hyperextensions_Back_Extensions',
  hyperextension: 'Hyperextensions_Back_Extensions',
  plank: 'Plank',
  crunch: 'Crunches',
  'crunch machine': 'Ab_Crunch_Machine',
  'cable crunch': 'Cable_Crunch',
  'hanging leg raise': 'Hanging_Leg_Raise',
  'ab wheel': 'Ab_Roller',
  'russian twist': 'Russian_Twist',
  'kettlebell swing': 'One-Arm_Kettlebell_Swings',
  'chin up': 'Chin-Up',
  'straight arm pulldown cable': 'Straight-Arm_Pulldown',
  'cable crossover': 'Cable_Crossover',
  'arnold press dumbbell': 'Arnold_Dumbbell_Press',
}

/** Bibliotheks-Vorschlag für einen fremden Namen (feste Aliase zuerst, dann unscharf). */
export function libraryGuess(
  name: string,
  muscle: MuscleGroup | null,
  list: readonly LibraryExercise[],
  n = 1,
): LibraryExercise[] {
  const key = normalize(name)
  const aliased = IMPORT_ALIASES[key]
  const hit = aliased ? list.find((e) => e.id === aliased) : undefined
  const fuzzy = suggestLinks(name, muscle, list as LibraryExercise[], n + 1)
  const out = hit ? [hit, ...fuzzy.filter((e) => e.id !== hit.id)] : fuzzy
  return out.slice(0, n)
}

/** Alle Übungen der Datei mit Kennzahlen, die häufigsten zuerst. */
export function collectExercises(
  workouts: readonly ImportWorkout[],
  hints: Readonly<Record<string, ExerciseHint>> = {},
): ForeignExercise[] {
  const map = new Map<string, ForeignExercise & { ws: Set<number> }>()
  workouts.forEach((w, wi) => {
    for (const s of w.sets) {
      let f = map.get(s.exercise)
      if (!f) {
        f = {
          name: s.exercise,
          sets: 0,
          workouts: 0,
          withReps: 0,
          withTime: 0,
          withDistance: 0,
          muscle: hints[s.exercise]?.muscle ?? null,
          cardio: null,
          ws: new Set(),
        }
        map.set(s.exercise, f)
      }
      f.sets++
      f.ws.add(wi)
      if ((s.reps ?? 0) > 0) f.withReps++
      else if ((s.seconds ?? 0) > 0) f.withTime++
      if ((s.meters ?? 0) > 0) f.withDistance++
    }
  })
  return [...map.values()]
    .map(({ ws, ...f }) => {
      const sport = cardioSport(f.name) ?? (hints[f.name]?.cardio ? 'other' : null)
      // Ausdauer nur, wenn kaum Wiederholungen dabei sind (Seilspringen mit Wdh. bleibt Kraft)
      const cardio = sport && f.withReps * 2 < f.sets && f.withTime + f.withDistance > 0 ? sport : null
      return { ...f, workouts: ws.size, cardio }
    })
    .sort((a, b) => b.sets - a.sets || a.name.localeCompare(b.name, 'de'))
}

export interface OwnExercise {
  id: string
  name: string
}

/** Bibliotheks-ID → eigene Übung (über gespeicherte Verknüpfung oder Namen) – einmal je Import berechnen. */
export function ownByLibrary(
  own: readonly OwnExercise[],
  list: readonly LibraryExercise[] | null,
  links: LibraryLinks = {},
): Map<string, string> {
  const map = new Map<string, string>()
  if (!list?.length) return map
  for (const e of own) {
    const m = findLibraryMatch(e, list as LibraryExercise[], links)
    if (m && !map.has(m.id)) map.set(m.id, e.id)
  }
  return map
}

/**
 * Vorgeschlagenes Ziel für eine fremde Übung:
 * Ausdauer → Aktivität; gleicher Name wie eine eigene Übung → diese; Bibliotheks-Treffer → eigene Übung,
 * die damit verknüpft ist, sonst die Bibliotheks-Übung (wird beim Import angelegt); sonst neu anlegen.
 */
export function suggestTarget(
  fx: ForeignExercise,
  own: readonly OwnExercise[],
  list: readonly LibraryExercise[] | null,
  byLibrary: ReadonlyMap<string, string> = new Map(),
): MapTarget {
  if (fx.cardio) return { kind: 'cardio', sport: fx.cardio }
  const key = normalize(fx.name)
  const same = own.find((e) => normalize(e.name) === key)
  if (same) return { kind: 'own', id: same.id }
  if (!list?.length) return { kind: 'new' }
  const [lib] = libraryGuess(fx.name, fx.muscle, list)
  if (!lib) return { kind: 'new' }
  const owned = byLibrary.get(lib.id)
  return owned ? { kind: 'own', id: owned } : { kind: 'library', id: lib.id }
}

// ---------------------------------------------------------------------------
// Vom Ziel zur Übungs-ID
// ---------------------------------------------------------------------------

export interface ExerciseToCreate {
  /** `lib:<Bibliotheks-ID>` bzw. `new:<normalisierter Name>` – mehrere fremde Namen teilen sich eine Übung */
  key: string
  name: string
  libraryId: string | null
  muscle: MuscleGroup | null
}

function targetKey(
  fx: ForeignExercise,
  t: MapTarget,
  own: readonly OwnExercise[],
  byLibrary: ReadonlyMap<string, string>,
): { ownId: string } | { key: string } | null {
  if (t.kind === 'own') return { ownId: t.id }
  if (t.kind === 'library') {
    const o = byLibrary.get(t.id)
    return o ? { ownId: o } : { key: `lib:${t.id}` }
  }
  if (t.kind === 'new') {
    const n = normalize(fx.name)
    const same = own.find((e) => normalize(e.name) === n)
    return same ? { ownId: same.id } : { key: `new:${n}` }
  }
  return null
}

/** Welche eigenen Übungen müssen vor dem Import angelegt werden? (je Bibliotheks-ID bzw. Name nur einmal) */
export function exercisesToCreate(
  foreign: readonly ForeignExercise[],
  mapping: Readonly<Record<string, MapTarget>>,
  own: readonly OwnExercise[],
  byLibrary: ReadonlyMap<string, string>,
  list: readonly LibraryExercise[] | null,
): ExerciseToCreate[] {
  const out = new Map<string, ExerciseToCreate>()
  for (const fx of foreign) {
    const t = mapping[fx.name]
    if (!t) continue
    const k = targetKey(fx, t, own, byLibrary)
    if (!k || !('key' in k) || out.has(k.key)) continue
    const lib = t.kind === 'library' ? (list?.find((e) => e.id === t.id) ?? null) : null
    out.set(k.key, {
      key: k.key,
      name: lib?.name_de ?? fx.name,
      libraryId: lib?.id ?? null,
      muscle:
        lib?.muscle ?? fx.muscle ?? (list?.length ? (libraryGuess(fx.name, null, list)[0]?.muscle ?? null) : null),
    })
  }
  return [...out.values()]
}

/** Auflösung „fremder Name → Übungs-ID / Ausdauer / weglassen“. `created`: Schlüssel → ID der neuen Übung. */
export function makeResolver(
  foreign: readonly ForeignExercise[],
  mapping: Readonly<Record<string, MapTarget>>,
  own: readonly OwnExercise[],
  byLibrary: ReadonlyMap<string, string>,
  created: ReadonlyMap<string, string>,
): (name: string) => Resolved {
  const byName = new Map(foreign.map((f) => [f.name, f]))
  return (name) => {
    const t = mapping[name]
    const fx = byName.get(name)
    if (!t || !fx || t.kind === 'skip') return { kind: 'skip' }
    if (t.kind === 'cardio') return { kind: 'cardio', sport: t.sport }
    const k = targetKey(fx, t, own, byLibrary)
    if (!k) return { kind: 'skip' }
    const id = 'ownId' in k ? k.ownId : created.get(k.key)
    return id ? { kind: 'exercise', id } : { kind: 'skip' }
  }
}
