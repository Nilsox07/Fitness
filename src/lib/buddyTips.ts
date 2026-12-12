// Buddy-Hinweise: pro Seite höchstens einer, sofort aus den echten Daten (ohne KI). Jeder Hinweis ist
// ohne Antippen verständlich: fette Kernaussage mit Zahl, eine Unterzeile mit dem Vorschlag und – wo es
// passt – ein Knopf für die Handlung. Gibt es nichts Sinnvolles, kommt nichts (kein Füllsatz).
// Antippen öffnet Buddy mit einer passenden KI-Frage (`ask`) – nötig ist das nicht mehr.
// Reine Logik – getestet in buddyTips.test.ts.

import type { BuddyMood } from './buddyMood'

export type TipPage =
  | 'today'
  | 'training'
  | 'nutrition'
  | 'progress'
  | 'cardio'
  | 'sleep'
  | 'vitals'
  | 'social'
  | 'cycle'
  | 'insights'
  | 'journal'
  | 'hybrid'

/** Lücke bei einer Hauptmuskelgruppe: wie lange her und welcher Plan sie abdeckt. */
export interface MuscleGap {
  muscle: string
  days: number
  planId: string | null
  planName: string | null
}

export interface TipContext {
  hour: number
  kcalEaten: number
  kcalTarget: number
  proteinEaten: number
  proteinTarget: number
  waterMl: number
  waterTarget: number
  trainedToday: boolean
  restDay: boolean
  nextWorkout: string | null
  weekDone: number
  weekGoal: number
  streakWeeks: number
  readiness: number | null
  sleepMin: number | null
  restingHr: number | null
  restingHrNormal: number | null
  friends: number
  showNutrition: boolean
  hasWatch: boolean
  /** Anteil Zeit in Zone 4/5 der letzten Ausdauer-Einheiten (0–1) */
  hardShare: number | null
  /** KI nutzbar (Buddy Plus); false = Tipps ohne KI-Funktionen. Fehlt = ja. */
  aiPlus?: boolean
  /** Empfohlene Zubettgehzeit heute (nur mit Uhr) */
  bedAt?: string | null
  /** Erholung aus den letzten Tagen (0 = erschöpft, 100 = ausgeruht) */
  recovery?: number | null
  /** Wochentag (0 = Mo … 6 = So); fehlt = unbekannt */
  weekday?: number
  /** Tage seit dem letzten Training (null = noch nie, fehlt = unbekannt) */
  daysSinceTraining?: number | null
  /** Größte Lücke bei einer Hauptmuskelgruppe */
  muscleGap?: MuscleGap | null
  /** Ernährungsweise – für passende Essensideen */
  diet?: 'vegan' | 'vegetarian' | null
  /** Tage seit dem letzten Wiegen (null = noch nie, fehlt = unbekannt) */
  daysSinceWeigh?: number | null
}

export interface Tip {
  /** stabiler Schlüssel (zum Ausblenden für heute) */
  key: string
  /** Kernaussage – kurz, fett, mit Zahl */
  text: string
  /** Unterzeile: der konkrete Vorschlag */
  sub?: string
  mood: BuddyMood
  /** Knopf für die Handlung */
  action?: { label: string; to: string }
  /** Frage an die KI beim Antippen */
  ask?: string
}

const fmt = (n: number) => Math.round(n).toLocaleString('de-DE')
const liters = (ml: number) => (ml / 1000).toLocaleString('de-DE', { maximumFractionDigits: 1 })
const plural = (n: number, one: string, many: string) => (n === 1 ? one : many)

/** Ab so vielen Tagen ohne eine Hauptmuskelgruppe meldet sich Buddy. */
export const GAP_DAYS = 8
/** Ab so vielen Tagen ohne Training gibt es den Wiedereinstieg. */
export const COMEBACK_DAYS = 5
/** Ab so viel offenem Eiweiß lohnt eine Essensidee. */
export const PROTEIN_MIN = 25

/** Hauptmuskelgruppen, deren Lücke einen Hinweis wert ist – mit dem Wort fürs Training. */
const GAP_WORD: Record<string, string> = {
  Beine: 'Beintraining',
  Rücken: 'Rückentraining',
  Brust: 'Brusttraining',
  Schultern: 'Schultertraining',
  Gesäß: 'Po-Training',
}

/**
 * Welche Hauptmuskelgruppe wurde am längsten nicht trainiert? Nur Gruppen, die man überhaupt trainiert
 * (schon mal trainiert und in den eigenen Übungen), ab `GAP_DAYS`. Dazu der Plan mit den meisten Übungen dafür.
 */
export function findMuscleGap(
  last: readonly { muscle: string; daysAgo: number }[],
  plans: readonly { id: string; name: string; muscles: readonly string[] }[],
  own: ReadonlySet<string>,
): MuscleGap | null {
  const worst = last
    .filter((r) => GAP_WORD[r.muscle] && own.has(r.muscle) && r.daysAgo >= GAP_DAYS)
    .sort((a, b) => b.daysAgo - a.daysAgo)[0]
  if (!worst) return null
  let best: { id: string; name: string; n: number } | null = null
  for (const p of plans) {
    const n = p.muscles.filter((m) => m === worst.muscle).length
    if (n > 0 && (!best || n > best.n)) best = { id: p.id, name: p.name, n }
  }
  return { muscle: worst.muscle, days: worst.daysAgo, planId: best?.id ?? null, planName: best?.name ?? null }
}

/** Konkrete Eiweiß-Idee (Menge, Eiweiß, kcal) – passend zur Ernährungsweise und zur offenen Menge. */
export function proteinFood(
  left: number,
  diet: TipContext['diet'] = null,
): { portion: string; protein: number; kcal: number } {
  if (diet === 'vegan') return { portion: '200 g Tofu', protein: 30, kcal: 290 }
  if (diet === 'vegetarian' || left < 45) return { portion: '250 g Magerquark', protein: 30, kcal: 170 }
  return { portion: '150 g Hähnchenbrust', protein: 35, kcal: 165 }
}

/** Alle passenden Hinweise einer Seite, das Wichtigste zuerst (leer = Buddy schweigt). */
export function pageTips(page: TipPage, c: TipContext): Tip[] {
  const out: Tip[] = []
  const add = (t: Tip | null | false | undefined) => {
    if (t) out.push(t)
  }
  switch (page) {
    case 'today':
      add(lowReadiness(c))
      add(notRecovered(c))
      add(comeback(c))
      add(muscleGapTip(c))
      add(streakAtRisk(c))
      add(weekTight(c))
      add(highReadiness(c))
      if (c.showNutrition && c.hour >= 17) add(proteinTip(c))
      break
    case 'training':
      add(lowReadiness(c))
      add(notRecovered(c))
      add(comeback(c))
      add(muscleGapTip(c))
      add(streakAtRisk(c))
      add(weekTight(c))
      break
    case 'nutrition':
      if (!c.showNutrition) break
      add(kcalOver(c))
      if (c.hour >= 15) add(proteinTip(c))
      add(waterTip(c))
      break
    case 'progress':
      add(weekGoalDone(c))
      add(weighTip(c))
      add(muscleGapTip(c))
      break
    case 'cardio':
      if (c.hardShare != null && c.hardShare > 0.4)
        add({
          key: 'cardio-hard',
          mood: 'focus',
          text: `${Math.round(c.hardShare * 100)} % der Zeit in Zone 4–5`,
          sub: 'Mach die meisten Einheiten locker (Zone 2) – das baut mehr Ausdauer auf.',
          ask: 'Wie baue ich mit Zone-2-Training meine Ausdauer auf?',
        })
      break
    case 'sleep':
      if (c.bedAt && c.hour >= 18)
        add({
          key: 'sleep-bedtime',
          mood: 'sleepy',
          text: `Heute um ${c.bedAt} ins Bett`,
          sub: 'Dann holst du deinen Schlafbedarf rein.',
          ask: 'Wie schlafe ich schneller ein und tiefer durch?',
        })
      if (c.sleepMin != null && c.sleepMin < 390)
        add({
          key: 'sleep-short',
          mood: 'sleepy',
          text: `Nur ${Math.floor(c.sleepMin / 60)}:${String(Math.round(c.sleepMin % 60)).padStart(2, '0')} h geschlafen`,
          sub: 'Heute früher ins Bett – und nach 14 Uhr kein Koffein mehr.',
          ask: 'Wie schlafe ich schneller ein und tiefer durch?',
        })
      break
    case 'vitals':
      if (c.restingHr != null && c.restingHrNormal != null && c.restingHr - c.restingHrNormal >= 4)
        add({
          key: 'vitals-rhr',
          mood: 'tired',
          text: `Ruhepuls ${c.restingHr} statt ~${Math.round(c.restingHrNormal)}`,
          sub: 'Oft Stress, wenig Schlaf oder ein Infekt im Anflug – heute ruhig angehen.',
          ask: `Mein Ruhepuls ist heute ${c.restingHr} statt sonst ~${Math.round(c.restingHrNormal)}. Soll ich trainieren?`,
        })
      break
    // Übersichten mit eigenen Hinweisen – allgemeine Sprüche gibt es hier nicht mehr
    case 'insights':
    case 'hybrid':
    case 'journal':
    case 'cycle':
    case 'social':
      break
  }
  return out
}

/** Der wichtigste Hinweis einer Seite (null = Buddy schweigt). */
export function pageTip(page: TipPage, c: TipContext): Tip | null {
  return pageTips(page, c)[0] ?? null
}

// ---------------------------------------------------------------------------
// Training
// ---------------------------------------------------------------------------

const canTrain = (c: TipContext) => !c.trainedToday && !c.restDay

function lowReadiness(c: TipContext): Tip | null {
  if (c.readiness == null || c.readiness >= 50) return null
  return {
    key: 'today-low',
    mood: 'tired',
    text: `Tagesform ${c.readiness} – heute locker`,
    sub: 'Leichtes Training oder ein Spaziergang. Morgen geht wieder mehr.',
    action: c.hasWatch ? { label: 'Warum?', to: '/sleep' } : undefined,
    ask: `Meine Tagesform ist heute ${c.readiness}/100. Was soll ich heute trainieren und worauf achten?`,
  }
}

function notRecovered(c: TipContext): Tip | null {
  if (c.readiness != null || c.recovery == null || c.recovery >= 30 || !canTrain(c)) return null
  return {
    key: 'train-recover',
    mood: 'tired',
    text: 'Noch nicht ganz erholt',
    sub: 'Die letzten Tage waren hart – heute leichter oder andere Muskeln.',
    ask: 'Ich bin noch nicht erholt. Was trainiere ich heute am besten?',
  }
}

function comeback(c: TipContext): Tip | null {
  const d = c.daysSinceTraining
  if (d == null || d < COMEBACK_DAYS || !canTrain(c)) return null
  return {
    key: 'train-comeback',
    mood: 'focus',
    text: `Seit ${d} Tagen kein Training`,
    sub: c.nextWorkout
      ? `Heute steht ${c.nextWorkout} an – der erste Satz ist der schwerste.`
      : 'Schon 20 Minuten bringen dich zurück in den Rhythmus.',
  }
}

function muscleGapTip(c: TipContext): Tip | null {
  const g = c.muscleGap
  if (!g || g.days < GAP_DAYS || !canTrain(c) || !GAP_WORD[g.muscle]) return null
  // Lange gar kein Training? Dann sagt das der Wiedereinstieg besser.
  if (c.daysSinceTraining != null && c.daysSinceTraining >= COMEBACK_DAYS) return null
  return {
    key: `train-gap-${g.muscle}`,
    mood: 'focus',
    text: `Seit ${g.days} Tagen kein ${GAP_WORD[g.muscle]}`,
    sub: g.planName ? `${g.planName} holt das heute nach.` : 'Nimm heute eine Übung dafür mit rein.',
    action: g.planId ? { label: 'Für heute wählen', to: `/?pick=${g.planId}` } : undefined,
    ask: `Ich habe ${g.muscle} seit ${g.days} Tagen nicht trainiert. Wie baue ich das sinnvoll wieder ein?`,
  }
}

function streakAtRisk(c: TipContext): Tip | null {
  if (c.weekday == null || c.weekday < 4 || c.weekDone > 0 || c.streakWeeks < 2 || c.trainedToday) return null
  const left = 7 - c.weekday
  return {
    key: 'train-streak',
    mood: 'focus',
    text: `Deine ${c.streakWeeks}-Wochen-Serie wackelt`,
    sub: `Ein Training in den nächsten ${left} ${plural(left, 'Tag', 'Tagen')} hält sie.`,
  }
}

function weekTight(c: TipContext): Tip | null {
  if (c.weekday == null || !canTrain(c) || c.weekGoal <= 0) return null
  const left = Math.max(0, c.weekGoal - c.weekDone)
  const days = 7 - c.weekday // inklusive heute
  // Nur wenn es eng wird (aber noch machbar) – sonst kein Druck
  if (left === 0 || left > days || left < days - 1) return null
  return {
    key: 'train-week',
    mood: 'focus',
    text: `Noch ${left} ${plural(left, 'Training', 'Trainings')} bis Sonntag`,
    sub:
      left === days
        ? 'Ab heute jeden Tag eins – dann steht dein Wochenziel.'
        : 'Heute eins, dann bleibt dir noch ein Ruhetag.',
  }
}

function highReadiness(c: TipContext): Tip | null {
  if (c.readiness == null || c.readiness < 80 || !canTrain(c)) return null
  return {
    key: 'today-high',
    mood: 'cheer',
    text: `Tagesform ${c.readiness} – du bist fit`,
    sub: 'Guter Tag für schwere Sätze oder einen neuen Rekord.',
  }
}

function weekGoalDone(c: TipContext): Tip | null {
  if (c.weekGoal <= 0 || c.weekDone < c.weekGoal) return null
  return {
    key: 'prog-goal',
    mood: 'proud',
    text: `Wochenziel geschafft – ${c.weekDone}/${c.weekGoal}`,
    sub:
      c.streakWeeks >= 2
        ? `${c.streakWeeks} Wochen in Folge dabei. Jetzt zählt auch Erholung.`
        : 'Alles Weitere diese Woche ist Bonus.',
  }
}

function weighTip(c: TipContext): Tip | null {
  if (c.daysSinceWeigh === undefined) return null
  if (c.daysSinceWeigh === null)
    return {
      key: 'prog-weigh-first',
      mood: 'focus',
      text: 'Noch kein Gewicht eingetragen',
      sub: 'Einmal pro Woche wiegen reicht für einen klaren Trend.',
      action: { label: 'Eintragen', to: '/body?weigh=1' },
    }
  if (c.daysSinceWeigh < 8) return null
  return {
    key: 'prog-weigh',
    mood: 'focus',
    text: `Zuletzt vor ${c.daysSinceWeigh} Tagen gewogen`,
    sub: 'Morgens vor dem Frühstück wiegen – dann stimmt dein Trend.',
    action: { label: 'Eintragen', to: '/body?weigh=1' },
  }
}

// ---------------------------------------------------------------------------
// Ernährung
// ---------------------------------------------------------------------------

function proteinTip(c: TipContext): Tip | null {
  if (!c.showNutrition || c.proteinTarget <= 0) return null
  const left = Math.max(0, c.proteinTarget - c.proteinEaten)
  if (left < PROTEIN_MIN) return null
  const kcalLeft = c.kcalTarget - c.kcalEaten
  const f = proteinFood(left, c.diet)
  return {
    key: 'food-protein',
    mood: 'hungry',
    text: `Noch ${fmt(left)} g Eiweiß offen`,
    sub: `${f.portion} bringen ${f.protein} g (${f.kcal} kcal).`,
    action: { label: 'Eintragen', to: '/nutrition?add=search' },
    ask: `Ich brauche heute noch ${fmt(left)} g Eiweiß und habe ${fmt(Math.max(0, kcalLeft))} kcal übrig. Was soll ich essen?`,
  }
}

/** Trinken im Plan? Erwartet linear von 7 bis 21 Uhr. */
function waterBehindMl(c: TipContext): number {
  const share = Math.min(1, Math.max(0, (c.hour - 7) / 14))
  return Math.max(0, Math.round(c.waterTarget * share - c.waterMl))
}

function waterTip(c: TipContext): Tip | null {
  if (c.waterTarget <= 0 || c.hour < 11 || waterBehindMl(c) < 500) return null
  return {
    key: 'food-water',
    mood: 'tired',
    text: `Erst ${liters(c.waterMl)} von ${liters(c.waterTarget)} l getrunken`,
    sub: 'Ein großes Glas jetzt bringt dich wieder in den Plan.',
    action: { label: '+ 250 ml', to: '/nutrition?addwater=250' },
  }
}

function kcalOver(c: TipContext): Tip | null {
  if (c.kcalTarget <= 0 || c.kcalEaten - c.kcalTarget <= 200) return null
  return {
    key: 'food-over',
    mood: 'happy',
    text: `${fmt(c.kcalEaten - c.kcalTarget)} kcal über dem Ziel`,
    sub: 'Kein Drama – morgen normal weiteressen, nicht hungern.',
    ask: 'Ich bin heute über meinem Kalorienziel. Wie gehe ich morgen am besten damit um?',
  }
}
