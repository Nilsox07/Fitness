/**
 * Varianten einer Übung: verwandte Ausführungen (anderes Gerät, anderer Griff,
 * andere Position), je mit einer kurzen Notiz, was sich ändert, und einer
 * Stufe (Einstieg / Mittel / Fortgeschritten).
 *
 * Jede Variante ist ein Eintrag der Übungsbibliothek (public/exercise-library.json),
 * damit sie mit der bestehenden Logik als eigene Übung angelegt bzw. verknüpft
 * werden kann. Reine Logik – getestet in exerciseVariants.test.ts.
 */
import { figureForLibraryId } from './figure/catalog'

/** 1 = Einstieg, 2 = Mittel, 3 = Fortgeschritten */
export type VariantLevel = 1 | 2 | 3

export interface ExerciseVariant {
  /** Bibliotheks-ID */
  id: string
  /** Kurzname innerhalb der Gruppe, z. B. „Kurzhantel“ */
  label: string
  /** Was sich ändert (Fokus, Gerät, Schwierigkeit) – eine kurze Zeile */
  note: string
  level: VariantLevel
}

export interface VariantGroup {
  id: string
  /** Name der Übungsfamilie, z. B. „Bankdrücken“ */
  name: string
  variants: ExerciseVariant[]
}

export const LEVEL_LABEL: Record<VariantLevel, string> = {
  1: 'Einstieg',
  2: 'Mittel',
  3: 'Fortgeschritten',
}

const v = (id: string, label: string, level: VariantLevel, note: string): ExerciseVariant => ({
  id,
  label,
  level,
  note,
})

export const VARIANT_GROUPS: VariantGroup[] = [
  {
    id: 'bench',
    name: 'Bankdrücken',
    variants: [
      v('Barbell_Bench_Press_-_Medium_Grip', 'Langhantel', 2, 'Klassiker – am meisten Gewicht'),
      v('Dumbbell_Bench_Press', 'Kurzhantel', 2, 'Tieferer Weg, jede Seite für sich'),
      v('Machine_Bench_Press', 'Maschine', 1, 'Geführt und sicher – zum Einstieg'),
      v('Smith_Machine_Bench_Press', 'Multipresse', 1, 'Geführte Stange, ohne Partner sicher'),
      v('Barbell_Incline_Bench_Press_-_Medium_Grip', 'Schrägbank', 2, 'Mehr obere Brust und Schulter'),
      v('Incline_Dumbbell_Press', 'Schrägbank Kurzhantel', 2, 'Obere Brust, großer Bewegungsweg'),
      v('Decline_Barbell_Bench_Press', 'Negativbank', 2, 'Mehr untere Brust, schont die Schulter'),
      v('Close-Grip_Barbell_Bench_Press', 'Enger Griff', 2, 'Mehr Trizeps, Ellbogen am Körper'),
      v('X_Paused_Bench_Press', 'Mit Pause', 3, 'Kurz halten – Kraft aus der Tiefe'),
    ],
  },
  {
    id: 'push-up',
    name: 'Liegestütze',
    variants: [
      v('X_Kneeling_Push_Up', 'Auf den Knien', 1, 'Leichteste Stufe – gut zum Lernen'),
      v('Incline_Push-Up', 'Hände erhöht', 1, 'Leichter, je höher die Hände'),
      v('Pushups', 'Klassisch', 2, 'Körper als Brett, Brust zum Boden'),
      v('Push-Up_Wide', 'Breit', 2, 'Mehr Brust, weniger Trizeps'),
      v('Push-Ups_-_Close_Triceps_Position', 'Eng', 2, 'Mehr Trizeps, Ellbogen am Körper'),
      v('Decline_Push-Up', 'Füße erhöht', 2, 'Schwerer, mehr obere Brust'),
      v('X_Deficit_Push_Up', 'Defizit', 3, 'Tiefer runter, mehr Dehnung'),
      v('X_Archer_Push_Up', 'Archer', 3, 'Ein Arm arbeitet – fast einarmig'),
    ],
  },
  {
    id: 'fly',
    name: 'Fliegende',
    variants: [
      v('Butterfly', 'Butterfly-Maschine', 1, 'Geführt, leicht zu lernen'),
      v('Dumbbell_Flyes', 'Kurzhantel', 2, 'Starke Dehnung unten'),
      v('Incline_Dumbbell_Flyes', 'Schrägbank', 2, 'Fokus obere Brust'),
      v('Cable_Crossover', 'Kabel von oben', 2, 'Spannung auf dem ganzen Weg'),
      v('Low_Cable_Crossover', 'Kabel von unten', 2, 'Hände ziehen hoch – obere Brust'),
      v('X_Cable_Fly_Mid', 'Kabel auf Brusthöhe', 2, 'Gleichmäßig, mittlere Brust'),
    ],
  },
  {
    id: 'dips',
    name: 'Dips',
    variants: [
      v('X_Assisted_Dip_Machine', 'Mit Gegengewicht', 1, 'Maschine hilft – zum Einstieg'),
      v('Bench_Dips', 'An der Bank', 1, 'Leichter, vor allem Trizeps'),
      v('Dip_Machine', 'Dip-Maschine', 1, 'Sitzend, Gewicht frei wählbar'),
      v('Dips_-_Triceps_Version', 'Aufrecht', 2, 'Oberkörper senkrecht – Trizeps'),
      v('Dips_-_Chest_Version', 'Vorgelehnt', 3, 'Oberkörper nach vorn – mehr Brust'),
    ],
  },
  {
    id: 'shoulder-press',
    name: 'Schulterdrücken',
    variants: [
      v('Standing_Military_Press', 'Langhantel stehend', 2, 'Ganzer Körper stabilisiert mit'),
      v('Seated_Barbell_Military_Press', 'Langhantel sitzend', 2, 'Mit Lehne – Fokus Schulter'),
      v('Dumbbell_Shoulder_Press', 'Kurzhantel sitzend', 2, 'Freier Weg, jede Seite für sich'),
      v('Standing_Dumbbell_Press', 'Kurzhantel stehend', 2, 'Braucht mehr Rumpfspannung'),
      v('Arnold_Dumbbell_Press', 'Arnold Press', 2, 'Mit Drehung – mehr vordere Schulter'),
      v('Machine_Shoulder_Military_Press', 'Maschine', 1, 'Geführt und sicher – zum Einstieg'),
      v('Smith_Machine_Overhead_Shoulder_Press', 'Multipresse', 1, 'Geführte Stange, schwer und sicher'),
      v('X_Half_Kneeling_Landmine_Press', 'Landmine', 1, 'Schräg nach vorn – schulterschonend'),
      v('X_Barbell_Push_Press', 'Push Press', 3, 'Schwung aus den Beinen, mehr Gewicht'),
    ],
  },
  {
    id: 'lateral-raise',
    name: 'Seitheben',
    variants: [
      v('Side_Lateral_Raise', 'Kurzhantel', 1, 'Der Standard für breite Schultern'),
      v('Seated_Side_Lateral_Raise', 'Sitzend', 1, 'Kein Schwung aus den Beinen'),
      v('Standing_Low-Pulley_Deltoid_Raise', 'Kabelzug', 2, 'Einarmig, Spannung auch unten'),
      v('X_Lateral_Raise_Machine', 'Maschine', 1, 'Geführt – gut zum Ausbelasten'),
      v('X_Lean_Away_Lateral_Raise', 'Seitlich gelehnt', 2, 'Mehr Spannung im unteren Teil'),
      v('Lateral_Raise_-_With_Bands', 'Band', 1, 'Für zu Hause, oben am schwersten'),
    ],
  },
  {
    id: 'rear-delt',
    name: 'Hintere Schulter',
    variants: [
      v('Face_Pull', 'Face Pulls', 2, 'Zum Gesicht – auch die Rotatoren'),
      v('Reverse_Machine_Flyes', 'Reverse Butterfly', 1, 'Geführt an der Maschine'),
      v('Reverse_Flyes', 'Auf der Schrägbank', 1, 'Brust aufgelegt – kein Schwung'),
      v('Seated_Bent-Over_Rear_Delt_Raise', 'Sitzend vorgebeugt', 2, 'Kurzhanteln, Brust an den Knien'),
      v('Cable_Rear_Delt_Fly', 'Kabelzug', 2, 'Spannung auf dem ganzen Weg'),
      v('Band_Pull_Apart', 'Band', 1, 'Für zu Hause und zum Aufwärmen'),
    ],
  },
  {
    id: 'vertical-pull',
    name: 'Klimmzug & Latzug',
    variants: [
      v('X_Assisted_Pull_Up_Machine', 'Mit Gegengewicht', 1, 'Maschine hilft – Vorstufe zum Klimmzug'),
      v('Band_Assisted_Pull-Up', 'Mit Band', 1, 'Band hilft unten am meisten'),
      v('X_Negative_Pull_Up', 'Negativ', 2, 'Nur langsam ablassen – baut Kraft auf'),
      v('Chin-Up', 'Untergriff (Chin-up)', 2, 'Mehr Bizeps, meist etwas leichter'),
      v('Pullups', 'Klimmzug', 3, 'Breiter Obergriff, ganzer Rücken'),
      v('Wide-Grip_Lat_Pulldown', 'Latzug breit', 1, 'Gewicht frei wählbar, breiter Rücken'),
      v('V-Bar_Pulldown', 'Latzug eng (V-Griff)', 1, 'Ellbogen eng – längerer Weg'),
      v('Underhand_Cable_Pulldowns', 'Latzug Untergriff', 1, 'Mehr Bizeps beteiligt'),
    ],
  },
  {
    id: 'row',
    name: 'Rudern',
    variants: [
      v('Seated_Cable_Rows', 'Kabelzug sitzend', 1, 'Geführt und rückenfreundlich'),
      v('Leverage_Iso_Row', 'Maschine', 1, 'Brust am Polster – kein Abfälschen'),
      v('One-Arm_Dumbbell_Row', 'Kurzhantel einarmig', 1, 'Abgestützt – großer Bewegungsweg'),
      v('Dumbbell_Incline_Row', 'Auf der Schrägbank', 1, 'Brust aufgelegt – schont den Rücken'),
      v('Bent_Over_Barbell_Row', 'Langhantel vorgebeugt', 2, 'Schwer, auch unterer Rücken arbeitet'),
      v('Bent_Over_Two-Dumbbell_Row', 'Kurzhantel vorgebeugt', 2, 'Beidarmig, freier Weg'),
      v('T-Bar_Row_with_Handle', 'T-Bar', 2, 'Enger Griff, mittlerer Rücken'),
      v('X_Pendlay_Row', 'Pendlay Row', 3, 'Jede Wiederholung vom Boden'),
      v('Inverted_Row', 'Im Hang', 1, 'Körpergewicht – flacher ist schwerer'),
    ],
  },
  {
    id: 'squat',
    name: 'Kniebeuge',
    variants: [
      v('Bodyweight_Squat', 'Ohne Gewicht', 1, 'Technik lernen und aufwärmen'),
      v('Goblet_Squat', 'Goblet', 1, 'Gewicht vorn – leicht zu lernen'),
      v('Dumbbell_Squat', 'Kurzhantel', 1, 'Hanteln hängen neben dem Körper'),
      v('Barbell_Squat', 'Langhantel', 2, 'Klassiker – Stange im Nacken'),
      v('Front_Barbell_Squat', 'Frontkniebeuge', 3, 'Stange vorn – aufrechter Oberkörper'),
      v('Box_Squat', 'Auf die Box', 2, 'Feste Tiefe – gut für die Technik'),
      v('Smith_Machine_Squat', 'Multipresse', 1, 'Geführte Stange, Füße weiter vorn'),
      v('Hack_Squat', 'Hackenschmidt', 1, 'Rücken am Polster – Oberschenkel vorn'),
      v('Leg_Press', 'Beinpresse', 1, 'Rücken entlastet, viel Gewicht'),
    ],
  },
  {
    id: 'deadlift',
    name: 'Kreuzheben',
    variants: [
      v('Barbell_Deadlift', 'Klassisch', 2, 'Vom Boden – Rücken und ganze Beine'),
      v('Sumo_Deadlift', 'Sumo', 2, 'Breiter Stand – aufrechter Oberkörper'),
      v('Trap_Bar_Deadlift', 'Trap Bar', 1, 'Griffe seitlich – rückenfreundlich'),
      v('X_Kettlebell_Deadlift', 'Kettlebell', 1, 'Leichter Einstieg ins Heben'),
      v('Romanian_Deadlift', 'Rumänisch', 2, 'Von oben, Fokus Beinbeuger'),
      v('Stiff-Legged_Dumbbell_Deadlift', 'Rumänisch Kurzhantel', 1, 'Leicht zu lernen, gut für zu Hause'),
      v('Kettlebell_One-Legged_Deadlift', 'Einbeinig', 2, 'Balance, jede Seite für sich'),
      v('Rack_Pulls', 'Rack Pull', 2, 'Von erhöht – oberer Rücken, schwer'),
      v('Deficit_Deadlift', 'Defizit', 3, 'Auf Erhöhung – längerer Weg'),
    ],
  },
  {
    id: 'lunge',
    name: 'Ausfallschritte',
    variants: [
      v('X_Split_Squat', 'Split Squat', 1, 'Füße bleiben stehen – am leichtesten'),
      v('Dumbbell_Rear_Lunge', 'Rückwärts', 1, 'Knieschonend, leichter in Balance'),
      v('Dumbbell_Lunges', 'Nach vorn', 2, 'Klassisch, vorn abbremsen'),
      v('Bodyweight_Walking_Lunge', 'Gehend', 2, 'Schritt für Schritt – mehr Balance'),
      v('Dumbbell_Step_Ups', 'Step-ups', 1, 'Auf eine Box steigen – viel Gesäß'),
      v('Split_Squat_with_Dumbbells', 'Bulgarisch', 3, 'Hinterer Fuß auf der Bank – intensiv'),
    ],
  },
  {
    id: 'hip-thrust',
    name: 'Hip Thrust & Brücke',
    variants: [
      v('Butt_Lift_Bridge', 'Glute Bridge', 1, 'Am Boden ohne Gewicht – Einstieg'),
      v('Single_Leg_Glute_Bridge', 'Einbeinig', 2, 'Ohne Gerät deutlich schwerer'),
      v('Barbell_Glute_Bridge', 'Brücke mit Langhantel', 2, 'Am Boden, kurzer Weg, viel Gewicht'),
      v('Barbell_Hip_Thrust', 'Hip Thrust', 2, 'Rücken an der Bank – großer Weg'),
      v('X_Hip_Thrust_Machine', 'Maschine', 1, 'Schnell eingestellt, bequem'),
      v('X_Single_Leg_Hip_Thrust', 'Einbeiniger Hip Thrust', 3, 'Jede Seite für sich, viel Balance'),
    ],
  },
  {
    id: 'leg-curl',
    name: 'Beinbeuger',
    variants: [
      v('Lying_Leg_Curls', 'Liegend', 1, 'Der Klassiker an der Maschine'),
      v('Seated_Leg_Curl', 'Sitzend', 1, 'Hüfte gebeugt – mehr Dehnung'),
      v('Standing_Leg_Curl', 'Stehend', 1, 'Jedes Bein für sich'),
      v('Ball_Leg_Curl', 'Gymnastikball', 2, 'Für zu Hause, Hüfte bleibt oben'),
      v('Floor_Glute-Ham_Raise', 'Nordic Curls', 3, 'Nur Körpergewicht – sehr intensiv'),
    ],
  },
  {
    id: 'leg-extension',
    name: 'Beinstrecker',
    variants: [
      v('Leg_Extensions', 'Beidbeinig', 1, 'Isoliert den vorderen Oberschenkel'),
      v('Single-Leg_Leg_Extension', 'Einbeinig', 1, 'Jede Seite für sich'),
      v('X_Sissy_Squat_Bench', 'Sissy Squat', 2, 'Knie vor, Körper zurück – Dehnung'),
      v('X_Reverse_Nordic', 'Reverse Nordic', 3, 'Kniend zurücklehnen, ohne Gerät'),
    ],
  },
  {
    id: 'calf',
    name: 'Wadenheben',
    variants: [
      v('Standing_Calf_Raises', 'Stehend', 1, 'Knie gestreckt – großer Wadenmuskel'),
      v('Seated_Calf_Raise', 'Sitzend', 1, 'Knie gebeugt – tiefer Wadenmuskel'),
      v('Calf_Press_On_The_Leg_Press_Machine', 'An der Beinpresse', 1, 'Bequem schwer, Rücken entlastet'),
      v('Standing_Dumbbell_Calf_Raise', 'Mit Kurzhanteln', 1, 'Für zu Hause'),
      v('X_Single_Leg_Calf_Raise_Step', 'Einbeinig an der Stufe', 2, 'Ohne Gerät, voller Weg'),
    ],
  },
  {
    id: 'curl',
    name: 'Bizepscurls',
    variants: [
      v('Dumbbell_Bicep_Curl', 'Kurzhantel', 1, 'Mit Drehung – volle Bizepsarbeit'),
      v('Barbell_Curl', 'Langhantel', 1, 'Beide Arme, am meisten Gewicht'),
      v('EZ-Bar_Curl', 'SZ-Stange', 1, 'Schont die Handgelenke'),
      v('Hammer_Curls', 'Hammer', 1, 'Neutraler Griff – mehr Unterarm'),
      v('Standing_Biceps_Cable_Curl', 'Kabelzug', 1, 'Spannung auch ganz unten'),
      v('Concentration_Curls', 'Konzentration', 1, 'Ellbogen am Bein – voller Fokus'),
      v('Preacher_Curl', 'Scott-Bank', 2, 'Oberarm aufgelegt – kein Schwung'),
      v('Incline_Dumbbell_Curl', 'Schrägbank', 2, 'Arme hinter dem Körper – Dehnung'),
      v('X_Bayesian_Curl', 'Bayesian', 2, 'Kabel von hinten – viel Dehnung'),
    ],
  },
  {
    id: 'triceps',
    name: 'Trizeps',
    variants: [
      v('Triceps_Pushdown', 'Kabel mit Stange', 1, 'Ellbogen fest – einfach und schwer'),
      v('Triceps_Pushdown_-_Rope_Attachment', 'Kabel mit Seil', 1, 'Unten auseinanderziehen'),
      v('Cable_Rope_Overhead_Triceps_Extension', 'Über Kopf am Kabel', 2, 'Arme oben – langer Trizepskopf'),
      v('Standing_Dumbbell_Triceps_Extension', 'Über Kopf mit Kurzhantel', 1, 'Starke Dehnung, gut für zu Hause'),
      v('EZ-Bar_Skullcrusher', 'Stirndrücken', 2, 'Liegend mit SZ-Stange'),
      v('Tricep_Dumbbell_Kickback', 'Kickbacks', 1, 'Vorgebeugt, oben voll anspannen'),
    ],
  },
  {
    id: 'shrug',
    name: 'Shrugs',
    variants: [
      v('Barbell_Shrug', 'Langhantel', 1, 'Stange vor dem Körper, viel Gewicht'),
      v('Dumbbell_Shrug', 'Kurzhantel', 1, 'Arme neben dem Körper, freier Weg'),
      v('X_Trap_Bar_Shrug', 'Trap Bar', 1, 'Griffe seitlich – natürliche Haltung'),
      v('Leverage_Shrug', 'Maschine', 1, 'Geführt, schnell eingestellt'),
    ],
  },
  {
    id: 'abs',
    name: 'Bauch',
    variants: [
      v('Crunches', 'Crunch', 1, 'Nur Schultern heben – kurzer Weg'),
      v('Sit-Up', 'Sit-up', 1, 'Ganz aufrichten – mehr Hüftbeuger'),
      v('Air_Bike', 'Fahrrad-Crunch', 1, 'Mit Drehung – auch seitlicher Bauch'),
      v('Reverse_Crunch', 'Reverse Crunch', 1, 'Becken rollt ein – unterer Bauch'),
      v('Ab_Crunch_Machine', 'Maschine', 1, 'Geführt, Gewicht einstellbar'),
      v('Cable_Crunch', 'Kabel kniend', 2, 'Mit Gewicht – gut zum Steigern'),
      v('Hanging_Leg_Raise', 'Beinheben im Hang', 3, 'Sehr intensiv, auch Griffkraft'),
    ],
  },
  {
    id: 'plank',
    name: 'Stütz',
    variants: [
      v('Plank', 'Unterarmstütz', 1, 'Körper als Brett, Bauch fest'),
      v('Side_Bridge', 'Seitstütz', 2, 'Seitlicher Bauch und Hüfte'),
      v('X_Plank_Shoulder_Tap', 'Mit Schultertippen', 2, 'Hoher Stütz, Hüfte bleibt ruhig'),
      v('X_RKC_Plank', 'RKC-Plank', 3, 'Alles maximal anspannen – kurz'),
    ],
  },
]

// ---------------------------------------------------------------------------
// Zuordnung
// ---------------------------------------------------------------------------

let byVariant: Map<string, { group: VariantGroup; variant: ExerciseVariant }> | null = null
let byFigure: Map<string, VariantGroup> | null = null

function index() {
  if (byVariant && byFigure) return
  byVariant = new Map()
  byFigure = new Map()
  for (const group of VARIANT_GROUPS) {
    for (const variant of group.variants) {
      byVariant.set(variant.id, { group, variant })
      // Ersatz für nicht gelistete Bibliotheks-Einträge: gleiche Figur → gleiche Familie
      const fig = figureForLibraryId(variant.id)
      if (fig && !byFigure.has(fig.id)) byFigure.set(fig.id, group)
    }
  }
}

/** Familie einer Bibliotheksübung: direkt gelistet oder über dieselbe Bewegungsfigur. */
export function variantGroupFor(libraryId: string | null | undefined): VariantGroup | null {
  if (!libraryId) return null
  index()
  const hit = byVariant!.get(libraryId)
  if (hit) return hit.group
  const fig = figureForLibraryId(libraryId)
  return fig ? (byFigure!.get(fig.id) ?? null) : null
}

export interface VariantOptions {
  group: VariantGroup
  /** Die Variante, die gerade gemacht wird (falls sie in der Familie gelistet ist). */
  current: ExerciseVariant | null
  /** Alle anderen Varianten: leichtere zuerst, sonst in Katalog-Reihenfolge. */
  options: ExerciseVariant[]
}

/** Varianten zu einer Bibliotheksübung (ohne sie selbst). */
export function variantOptions(libraryId: string | null | undefined): VariantOptions | null {
  const group = variantGroupFor(libraryId)
  if (!group) return null
  const current = group.variants.find((x) => x.id === libraryId) ?? null
  const options = group.variants
    .map((x, i) => ({ x, i }))
    .filter(({ x }) => x.id !== libraryId)
    .sort((a, b) => a.x.level - b.x.level || a.i - b.i)
    .map(({ x }) => x)
  return options.length ? { group, current, options } : null
}

/** „leichter“/„schwerer“ im Vergleich zur aktuellen Variante (sonst null). */
export function levelHint(current: ExerciseVariant | null, other: ExerciseVariant): 'leichter' | 'schwerer' | null {
  if (!current || current.level === other.level) return null
  return other.level < current.level ? 'leichter' : 'schwerer'
}
