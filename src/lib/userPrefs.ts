// Persönliche Einstellungen der neuen App (Trainingsrhythmus, Kalorien-Bonus,
// Mahlzeiten-Aufteilung, Tageswechsel). Gespeichert in `profiles.prefs` (jsonb,
// Migration 0028); fehlt die Spalte noch, lokal als Fallback. Reine Logik hier.

import type { Meal } from '../types'
import { DAY_CUTOFF_H } from './day'
import { normalizeSchedule, type Schedule } from './schedule'
import { normalizePrograms, type Program } from './programs'
import { NOTIFY_DEFAULTS, normalizeNotify, type NotifyPrefs } from './notify'
import { normalizePrestige, type PrestigeState } from './unlocks'
import { normalizeSetPlans, type SetPlans } from './setPlan'
import { DEFAULT_SET_SCHEME, normalizeSetScheme, type SetScheme } from './setScheme'
import type { CardioKind, CardioPlan, CardioType, FitGoal } from './onboarding'
import { normalizeConsent, type Consent } from './consent'
import { normalizeRuns, type HybridRun } from './hybridSessions'
import type { BonusMode } from './trainingKcal'
import type { TargetMode } from './energy'
import { normalizeActivePlan, type ActivePlan } from './activePlan'
import { normalizeSizes, type SizeMap } from './dashboard'

/** Prozent je Mahlzeit (Summe = 100). */
export type MealSplit = Record<Meal, number>

export interface UserPrefs {
  schedule: Schedule | null
  /** Zusätzliche kcal an Trainingstagen (0–600). */
  kcalBonus: number
  mealSplit: MealSplit
  /** Stunde (0–6), ab der ein neuer Trainings-Tag beginnt. */
  dayCutoff: number
  /** Push-Erinnerungen je Art (Profil → Benachrichtigungen) */
  notify: NotifyPrefs
  /** Zeitzone des Geräts – der Server rechnet die Uhrzeiten damit um */
  tz: string | null
  /** Prestige-Runden ab Level 50 */
  prestige: PrestigeState
  /** jemals erreichte Erfolge (bleiben, auch wenn z. B. die Serie reißt) */
  achievements: string[]
  /** Reihenfolge der Widgets auf „Heute“ (null = Standard je nach Modulen) */
  dashboard: string[] | null
  /** Selbst gewählte Größen der Widgets auf „Heute“ (fehlt ein Widget = automatische Form) */
  dashboardSizes: SizeMap
  /** Intro beim ersten Start durchlaufen (oder übersprungen) */
  onboarded: boolean
  /** Ziel aus dem Intro */
  fitGoal: FitGoal | null
  /** Ausdauer-Plan aus dem Intro (null = keiner) */
  cardioPlan: CardioPlan | null
  /** Tage (YYYY-MM-DD), an denen die Ausdauer-Einheit abgehakt wurde */
  cardioDone: string[]
  /** Cheat-Meals den Freunden melden (nur mit Community) – Standard aus */
  shareCheat: boolean
  /** Eiweiß/kcal heute mit Freunden teilen (Ernährungs-Duell, Rangliste) – Standard aus */
  shareNutrition: boolean
  /** Neue Rekorde (Übung + geschätztes Maximum) im Freundes-Feed – Standard an */
  shareRecords: boolean
  /** Spiel-Elemente (Quests, XP, Level-Feiern) zeigen – Standard an, abschaltbar */
  playful: boolean
  /** Lieblingsrezepte (IDs) – erscheinen auf Ernährung zum Eintragen mit einem Tipp */
  favoriteRecipes: string[]
  /** Pausen geräteübergreifend: Standard (Sekunden) und je Übung – überlebt Neuinstallation und Gerätewechsel */
  rest: RestPrefs
  /** Eingeschaltete Module (für den Server, z. B. Erinnerungen); null = noch nie gespeichert */
  modules: Modules | null
  /** Zuletzt gesehene „Was ist neu?“-Version (geräteübergreifend) */
  seenVersion: string | null
  /** Einwilligung Gesundheitsdaten + 18+ (Version + Zeitpunkt); null = noch keine */
  consent: Consent | null
  /** Zucker immer sichtbar statt hinter „Mehr“ (z. B. bei Diabetes) */
  showSugar: boolean
  /** Salz immer sichtbar statt hinter „Mehr“ (z. B. bei Bluthochdruck) */
  showSalt: boolean
  /** Zielgewicht in kg (null = keins) – für den „ungefähren Weg“ unter Körper */
  targetWeight: number | null
  /** Seit wann das Zielgewicht gilt (YYYY-MM-DD) – Start für den Fortschrittsbalken */
  targetWeightSince: string | null
  /** Sätze für neue Übungen (bekannte übernehmen das letzte Mal) */
  setScheme: SetScheme
  /** Satz-Vorgaben je Übung im Trainingstag (Dropsätze, Supersatz …), siehe setPlan.ts */
  setPlans: SetPlans
  /** „Mag ich nicht“: Übungsnamen (normalisiert), die nicht mehr vorgeschlagen werden */
  dislikes: string[]
  /** Journal: abgefragte Gewohnheiten (null = Standardauswahl) */
  journalHabits: string[] | null
  /** Grund-Schlafbedarf in Minuten (360–600); dazu kommen Belastung und Schlafschuld */
  sleepGoalMin: number
  /** Gewünschte Aufstehzeit „HH:MM“ (null = aus den letzten Nächten) */
  wakeTime: string | null
  /** Ergebnisse der Hybrid-Einheiten (höchstens 40) */
  hybridRuns: HybridRun[]
  /** Kalorien-Bonus an Trainingstagen: pauschal (kcalBonus) oder nach geschätztem Verbrauch (halb) */
  kcalBonusMode: BonusMode
  /** Kalorienziel: fest (Profil + Bonus) oder täglich nach Aktivität (Schritte + Training) */
  kcalTargetMode: TargetMode
  /** Welche Fassung des Heute-Standards zuletzt gegolten hat (alte volle Layouts einmal zurücksetzen) */
  dashboardVersion: number
  /** Aktiver Essensplan (Wochenplan ↔ Tagebuch ↔ Rezepte ↔ Einkauf); null = keiner */
  activeMealPlan: ActivePlan | null
  /**
   * Trainingspläne (Name + Trainingstage + Rhythmus). null = noch nie gespeichert → zur Laufzeit
   * aus allen Trainingstagen und `schedule` abgeleitet („Mein Plan“), siehe `resolvePrograms`.
   */
  programs: Program[] | null
  /** Der eine aktive Trainingsplan; `schedule` spiegelt dessen Rhythmus (für ältere App-Versionen und den Server). */
  activeProgramId: string | null
  /** Android: App-Icon passt sich der App-Farbe an – Standard an; aus = Standard-Icon */
  iconFollowsAccent: boolean
}

export interface Modules {
  nutrition: boolean
  social: boolean
  watch: boolean
  /** Zyklus-Bereich (optional, nur Frauen angeboten) */
  cycle?: boolean
  /** Hybrid (Kraft + Ausdauer); fehlt bei älteren Ständen */
  hybrid?: boolean
}

export const DEFAULT_KCAL_BONUS = 250
export const DEFAULT_MEAL_SPLIT: MealSplit = { breakfast: 25, lunch: 35, dinner: 30, snack: 10 }

export const DEFAULT_PREFS: UserPrefs = {
  schedule: null,
  kcalBonus: DEFAULT_KCAL_BONUS,
  mealSplit: DEFAULT_MEAL_SPLIT,
  dayCutoff: DAY_CUTOFF_H,
  notify: NOTIFY_DEFAULTS,
  tz: null,
  prestige: { count: 0, xpOffset: 0 },
  achievements: [],
  dashboard: null,
  dashboardSizes: {},
  onboarded: false,
  fitGoal: null,
  cardioPlan: null,
  cardioDone: [],
  shareCheat: false,
  shareNutrition: false,
  shareRecords: true,
  playful: true,
  favoriteRecipes: [],
  rest: { seconds: null, perExercise: {} },
  modules: null,
  seenVersion: null,
  consent: null,
  showSugar: false,
  showSalt: false,
  targetWeight: null,
  targetWeightSince: null,
  setScheme: DEFAULT_SET_SCHEME,
  setPlans: {},
  dislikes: [],
  journalHabits: null,
  sleepGoalMin: 480,
  wakeTime: null,
  hybridRuns: [],
  kcalBonusMode: 'auto',
  kcalTargetMode: 'fixed',
  dashboardVersion: 0,
  activeMealPlan: null,
  programs: null,
  activeProgramId: null,
  iconFollowsAccent: true,
}

/** Zielgewicht: 30–300 kg, auf 0,1 kg gerundet; sonst null. */
function normalizeTargetWeight(v: unknown): number | null {
  if (v === null || v === undefined || v === '') return null
  const n = typeof v === 'number' ? v : Number(v)
  return Number.isFinite(n) && n >= 30 && n <= 300 ? Math.round(n * 10) / 10 : null
}

const num = (v: unknown, lo: number, hi: number, fallback: number): number => {
  const n = typeof v === 'number' ? v : Number(v)
  return Number.isFinite(n) ? Math.min(hi, Math.max(lo, Math.round(n))) : fallback
}

/** Summe der Mahlzeiten-Anteile in Prozent. */
export function mealSplitSum(m: MealSplit): number {
  return m.breakfast + m.lunch + m.dinner + m.snack
}

const FIT_GOALS: FitGoal[] = ['muscle', 'lose', 'fit', 'strength', 'endurance']
const CARDIO_KINDS: CardioKind[] = ['run', 'bike', 'walk', 'any']
const CARDIO_TYPES: CardioType[] = ['easy', 'interval', 'long']

function normalizeCardioPlan(v: unknown): CardioPlan | null {
  if (!v || typeof v !== 'object') return null
  const p = v as Record<string, unknown>
  if (!CARDIO_KINDS.includes(p.kind as CardioKind) || !Array.isArray(p.sessions)) return null
  const sessions = (p.sessions as unknown[])
    .filter((x): x is Record<string, unknown> => !!x && typeof x === 'object')
    .map((x) => ({
      day: num(x.day, 0, 6, 0),
      kind: CARDIO_KINDS.includes(x.kind as CardioKind) ? (x.kind as CardioKind) : (p.kind as CardioKind),
      type: CARDIO_TYPES.includes(x.type as CardioType) ? (x.type as CardioType) : 'easy',
      minutes: num(x.minutes, 5, 240, 30),
    }))
    .slice(0, 7)
  return sessions.length ? { kind: p.kind as CardioKind, sessions } : null
}

function normalizeModules(v: unknown): Modules | null {
  if (!v || typeof v !== 'object') return null
  const m = v as Record<string, unknown>
  if (typeof m.nutrition !== 'boolean' || typeof m.social !== 'boolean' || typeof m.watch !== 'boolean') return null
  return {
    nutrition: m.nutrition,
    social: m.social,
    watch: m.watch,
    cycle: m.cycle === true,
    ...(typeof m.hybrid === 'boolean' ? { hybrid: m.hybrid } : {}),
  }
}

export const sameModules = (a: Modules | null, b: Modules | null): boolean =>
  !!a &&
  !!b &&
  a.nutrition === b.nutrition &&
  a.social === b.social &&
  a.watch === b.watch &&
  !!a.cycle === !!b.cycle &&
  !!a.hybrid === !!b.hybrid

/**
 * Module mit dem Konto abgleichen: Auf einem neuen Gerät die gespeicherten übernehmen
 * ('adopt'), sonst die Geräte-Einstellung ins Konto schreiben ('push').
 */
export function modulesSyncAction(
  local: Modules,
  remote: Modules | null,
  deviceSynced: boolean,
): 'adopt' | 'push' | 'none' {
  if (!remote) return 'push'
  if (sameModules(local, remote)) return 'none'
  return deviceSynced ? 'push' : 'adopt'
}

/** Beliebiges (DB-/localStorage-)Objekt → gültige Einstellungen mit Standardwerten. */
export function normalizePrefs(raw: unknown): UserPrefs {
  const r = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {}
  let mealSplit = DEFAULT_MEAL_SPLIT
  const m = r.mealSplit as Record<string, unknown> | undefined
  if (m && typeof m === 'object') {
    const cand: MealSplit = {
      breakfast: num(m.breakfast, 0, 100, -1),
      lunch: num(m.lunch, 0, 100, -1),
      dinner: num(m.dinner, 0, 100, -1),
      snack: num(m.snack, 0, 100, -1),
    }
    if (Object.values(cand).every((x) => x >= 0) && mealSplitSum(cand) === 100) mealSplit = cand
  }
  return {
    schedule: normalizeSchedule(r.schedule),
    kcalBonus: num(r.kcalBonus, 0, 600, DEFAULT_KCAL_BONUS),
    mealSplit,
    dayCutoff: num(r.dayCutoff, 0, 6, DAY_CUTOFF_H),
    notify: normalizeNotify(r.notify),
    tz: typeof r.tz === 'string' && r.tz.length < 64 ? r.tz : null,
    prestige: normalizePrestige(r.prestige),
    achievements: Array.isArray(r.achievements)
      ? [...new Set(r.achievements.filter((a): a is string => typeof a === 'string' && a.length < 40))]
      : [],
    dashboard: Array.isArray(r.dashboard)
      ? [...new Set(r.dashboard.filter((a): a is string => typeof a === 'string' && a.length < 40))].slice(0, 40)
      : null,
    dashboardSizes: normalizeSizes(r.dashboardSizes),
    onboarded: r.onboarded === true,
    fitGoal: FIT_GOALS.includes(r.fitGoal as FitGoal) ? (r.fitGoal as FitGoal) : null,
    cardioPlan: normalizeCardioPlan(r.cardioPlan),
    cardioDone: Array.isArray(r.cardioDone)
      ? [...new Set(r.cardioDone.filter((d): d is string => typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d)))]
          .sort()
          .slice(-60)
      : [],
    shareCheat: r.shareCheat === true,
    shareNutrition: r.shareNutrition === true,
    shareRecords: r.shareRecords !== false,
    playful: r.playful !== false,
    rest: normalizeRest(r.rest),
    favoriteRecipes: Array.isArray(r.favoriteRecipes)
      ? [...new Set(r.favoriteRecipes.filter((x): x is string => typeof x === 'string' && x.length < 64))].slice(0, 50)
      : [],
    modules: normalizeModules(r.modules),
    seenVersion: typeof r.seenVersion === 'string' && r.seenVersion.length < 20 ? r.seenVersion : null,
    consent: normalizeConsent(r.consent),
    showSugar: r.showSugar === true,
    showSalt: r.showSalt === true,
    targetWeight: normalizeTargetWeight(r.targetWeight),
    targetWeightSince:
      typeof r.targetWeightSince === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(r.targetWeightSince)
        ? r.targetWeightSince
        : null,
    setScheme: normalizeSetScheme(r.setScheme),
    setPlans: normalizeSetPlans(r.setPlans),
    dislikes: Array.isArray(r.dislikes)
      ? [...new Set(r.dislikes.filter((x): x is string => typeof x === 'string' && !!x && x.length < 80))].slice(0, 200)
      : [],
    journalHabits: Array.isArray(r.journalHabits)
      ? [...new Set(r.journalHabits.filter((a): a is string => typeof a === 'string' && a.length < 30))].slice(0, 20)
      : null,
    sleepGoalMin: Math.round(num(r.sleepGoalMin, 360, 600, 480) / 15) * 15,
    wakeTime: typeof r.wakeTime === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(r.wakeTime) ? r.wakeTime : null,
    hybridRuns: normalizeRuns(r.hybridRuns),
    kcalBonusMode: r.kcalBonusMode === 'fixed' ? 'fixed' : 'auto',
    kcalTargetMode: r.kcalTargetMode === 'activity' ? 'activity' : 'fixed',
    dashboardVersion: num(r.dashboardVersion, 0, 99, 0),
    activeMealPlan: normalizeActivePlan(r.activeMealPlan),
    programs: normalizePrograms(r.programs),
    activeProgramId:
      typeof r.activeProgramId === 'string' && r.activeProgramId && r.activeProgramId.length < 64
        ? r.activeProgramId
        : null,
    iconFollowsAccent: r.iconFollowsAccent !== false,
  }
}

export interface RestPrefs {
  /** Standardpause in Sekunden (null = App-Standard 2:00) */
  seconds: number | null
  /** Eigene Pause je Übung (Übungs-ID → Sekunden) */
  perExercise: Record<string, number>
}

const okRest = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v) && v >= 15 && v <= 900

export function normalizeRest(raw: unknown): RestPrefs {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>
  const per: Record<string, number> = {}
  if (r.perExercise && typeof r.perExercise === 'object') {
    for (const [k, v] of Object.entries(r.perExercise as Record<string, unknown>).slice(0, 300))
      if (k.length < 64 && okRest(v)) per[k] = Math.round(v)
  }
  return { seconds: okRest(r.seconds) ? Math.round(r.seconds) : null, perExercise: per }
}
