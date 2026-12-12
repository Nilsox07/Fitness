import { describe, expect, it } from 'vitest'
import { findMuscleGap, pageTip, pageTips, proteinFood, type TipContext, type TipPage } from './buddyTips'

const base: TipContext = {
  hour: 12,
  kcalEaten: 1200,
  kcalTarget: 2200,
  proteinEaten: 80,
  proteinTarget: 150,
  waterMl: 1500,
  waterTarget: 2500,
  trainedToday: false,
  restDay: false,
  nextWorkout: 'Push',
  weekDone: 1,
  weekGoal: 3,
  streakWeeks: 2,
  readiness: null,
  sleepMin: null,
  restingHr: null,
  restingHrNormal: null,
  friends: 2,
  showNutrition: true,
  hasWatch: false,
  hardShare: null,
}

const ALL: TipPage[] = [
  'today',
  'training',
  'nutrition',
  'progress',
  'cardio',
  'sleep',
  'vitals',
  'social',
  'cycle',
  'insights',
  'journal',
  'hybrid',
]

describe('Buddy-Hinweise', () => {
  it('niedrige Tagesform hat Vorrang und bietet eine KI-Frage', () => {
    const t = pageTip('today', { ...base, readiness: 40, hasWatch: true })!
    expect(t.key).toBe('today-low')
    expect(t.text).toMatch(/40/)
    expect(t.ask).toMatch(/40\/100/)
    expect(t.action?.to).toBe('/sleep')
  })

  it('kein Füllsatz: ohne Anlass schweigt Buddy', () => {
    // Montagmittag, Woche läuft, alles im Plan
    const calm: TipContext = { ...base, weekday: 0, daysSinceTraining: 1, muscleGap: null, daysSinceWeigh: 2 }
    for (const p of ALL) expect(pageTip(p, calm), p).toBeNull()
  })

  it('jeder Hinweis hat Kernaussage und Unterzeile', () => {
    const busy: TipContext = {
      ...base,
      hour: 19,
      weekday: 5,
      weekDone: 0,
      streakWeeks: 4,
      readiness: 40,
      hasWatch: true,
      sleepMin: 300,
      bedAt: '22:30',
      restingHr: 62,
      restingHrNormal: 55,
      hardShare: 0.6,
      kcalEaten: 2600,
      proteinEaten: 60,
      waterMl: 500,
      daysSinceTraining: 3,
      muscleGap: { muscle: 'Beine', days: 9, planId: 'p2', planName: 'Unterkörper' },
      daysSinceWeigh: 12,
    }
    let n = 0
    for (const p of ALL)
      for (const t of pageTips(p, busy)) {
        n++
        expect(t.text.length, t.key).toBeLessThanOrEqual(40)
        expect(t.sub, t.key).toBeTruthy()
      }
    expect(n).toBeGreaterThan(8)
  })

  it('abends fehlendes Eiweiß → konkrete Menge und Knopf zum Eintragen', () => {
    const t = pageTip('nutrition', { ...base, hour: 19, proteinEaten: 60 })!
    expect(t.key).toBe('food-protein')
    expect(t.text).toBe('Noch 90 g Eiweiß offen')
    expect(t.sub).toMatch(/Hähnchenbrust bringen 35 g/)
    expect(t.action).toEqual({ label: 'Eintragen', to: '/nutrition?add=search' })
  })

  it('Eiweiß-Idee passt zur Ernährungsweise', () => {
    expect(proteinFood(60, 'vegan').portion).toMatch(/Tofu/)
    expect(proteinFood(60, 'vegetarian').portion).toMatch(/Magerquark/)
    expect(proteinFood(30).portion).toMatch(/Magerquark/)
    expect(proteinFood(60).portion).toMatch(/Hähnchen/)
    const t = pageTip('nutrition', { ...base, hour: 19, proteinEaten: 60, diet: 'vegan' })!
    expect(t.sub).toMatch(/Tofu/)
  })

  it('wenig Eiweiß offen → kein Eiweiß-Hinweis', () => {
    expect(pageTip('nutrition', { ...base, hour: 19, proteinEaten: 130, waterMl: 2500 })).toBeNull()
  })

  it('zu wenig getrunken → Knopf trägt direkt 250 ml ein', () => {
    const t = pageTip('nutrition', { ...base, hour: 16, waterMl: 600, proteinEaten: 140 })!
    expect(t.key).toBe('food-water')
    expect(t.text).toBe('Erst 0,6 von 2,5 l getrunken')
    expect(t.action?.to).toBe('/nutrition?addwater=250')
  })

  it('über dem Kalorienziel geht vor der Eiweiß-Idee', () => {
    expect(pageTip('nutrition', { ...base, hour: 19, kcalEaten: 2600, proteinEaten: 60 })!.key).toBe('food-over')
  })

  it('ohne Ernährungsmodul kein Ernährungstipp – auch nicht auf „Heute“', () => {
    expect(pageTip('nutrition', { ...base, showNutrition: false })).toBeNull()
    expect(pageTip('today', { ...base, hour: 20, showNutrition: false, proteinEaten: 0 })).toBeNull()
  })

  it('Muskel-Lücke → „Seit 9 Tagen kein Beintraining“ mit Start des passenden Plans', () => {
    const t = pageTip('today', {
      ...base,
      daysSinceTraining: 2,
      muscleGap: { muscle: 'Beine', days: 9, planId: 'p2', planName: 'Unterkörper' },
    })!
    expect(t.text).toBe('Seit 9 Tagen kein Beintraining')
    expect(t.sub).toMatch(/Unterkörper/)
    expect(t.action).toEqual({ label: 'Für heute wählen', to: '/?pick=p2' })
  })

  it('Muskel-Lücke: schon trainiert oder Ruhetag → kein Hinweis', () => {
    const gap = { muscle: 'Beine', days: 9, planId: 'p2', planName: 'Unterkörper' }
    expect(pageTip('today', { ...base, muscleGap: gap, trainedToday: true })).toBeNull()
    expect(pageTip('today', { ...base, muscleGap: gap, restDay: true })).toBeNull()
  })

  it('lange kein Training → Wiedereinstieg statt Muskel-Lücke', () => {
    const t = pageTip('today', {
      ...base,
      daysSinceTraining: 7,
      muscleGap: { muscle: 'Beine', days: 12, planId: 'p2', planName: 'Unterkörper' },
    })!
    expect(t.key).toBe('train-comeback')
    expect(t.text).toBe('Seit 7 Tagen kein Training')
    expect(t.sub).toMatch(/Push/)
  })

  it('findMuscleGap: nur eigene Hauptmuskeln ab 8 Tagen, mit dem besten Plan', () => {
    const last = [
      { muscle: 'Bizeps', daysAgo: 20 },
      { muscle: 'Beine', daysAgo: 9 },
      { muscle: 'Brust', daysAgo: 2 },
      { muscle: 'Rücken', daysAgo: 11 },
    ]
    const plans = [
      { id: 'a', name: 'Oberkörper', muscles: ['Brust', 'Rücken', 'Schultern'] },
      { id: 'b', name: 'Rücken & Bizeps', muscles: ['Rücken', 'Rücken', 'Bizeps'] },
      { id: 'c', name: 'Beine', muscles: ['Beine'] },
    ]
    const own = new Set(['Bizeps', 'Beine', 'Brust', 'Rücken'])
    expect(findMuscleGap(last, plans, own)).toEqual({
      muscle: 'Rücken',
      days: 11,
      planId: 'b',
      planName: 'Rücken & Bizeps',
    })
    // Rücken gehört nicht zu den eigenen Übungen → Beine
    expect(findMuscleGap(last, plans, new Set(['Beine', 'Brust']))?.muscle).toBe('Beine')
    // Kein Plan deckt es ab → ohne Plan
    expect(findMuscleGap([{ muscle: 'Schultern', daysAgo: 10 }], [], new Set(['Schultern']))).toEqual({
      muscle: 'Schultern',
      days: 10,
      planId: null,
      planName: null,
    })
    expect(findMuscleGap([{ muscle: 'Beine', daysAgo: 7 }], plans, own)).toBeNull()
  })

  it('Woche wird eng → Hinweis ab dem Punkt, an dem es knapp wird', () => {
    // Samstag, 1 von 3 → 2 Trainings in 2 Tagen
    const sat = pageTip('today', { ...base, weekday: 5, weekDone: 1, weekGoal: 3 })!
    expect(sat.key).toBe('train-week')
    expect(sat.text).toBe('Noch 2 Trainings bis Sonntag')
    expect(sat.sub).toMatch(/jeden Tag/)
    // Montag: kein Druck
    expect(pageTip('today', { ...base, weekday: 0, weekDone: 0, streakWeeks: 0 })).toBeNull()
    // Nicht mehr zu schaffen: kein Hinweis
    expect(pageTip('today', { ...base, weekday: 6, weekDone: 0, weekGoal: 3, streakWeeks: 0 })).toBeNull()
  })

  it('Serie in Gefahr (Freitag, noch kein Training)', () => {
    const t = pageTip('today', { ...base, weekday: 4, weekDone: 0, streakWeeks: 5 })!
    expect(t.key).toBe('train-streak')
    expect(t.text).toBe('Deine 5-Wochen-Serie wackelt')
    expect(t.sub).toMatch(/3 Tagen/)
  })

  it('ohne Uhr: wenig Erholung → leichter trainieren', () => {
    expect(pageTip('today', { ...base, recovery: 20 })!.key).toBe('train-recover')
    expect(pageTip('today', { ...base, recovery: 80 })).toBeNull()
  })

  it('Fortschritt: Wochenziel geschafft, sonst Erinnerung ans Wiegen', () => {
    expect(pageTip('progress', { ...base, weekDone: 3 })!.key).toBe('prog-goal')
    const w = pageTip('progress', { ...base, daysSinceWeigh: 12 })!
    expect(w.text).toBe('Zuletzt vor 12 Tagen gewogen')
    expect(w.action?.to).toBe('/body?weigh=1')
    expect(pageTip('progress', { ...base, daysSinceWeigh: null })!.key).toBe('prog-weigh-first')
    expect(pageTip('progress', { ...base, daysSinceWeigh: 3 })).toBeNull()
  })

  it('Ruhepuls deutlich erhöht → Hinweis mit Zahlen', () => {
    const t = pageTip('vitals', { ...base, restingHr: 60, restingHrNormal: 54 })!
    expect(t.key).toBe('vitals-rhr')
    expect(t.text).toBe('Ruhepuls 60 statt ~54')
  })

  it('Schlaf: kurze Nacht mit Stunden', () => {
    expect(pageTip('sleep', { ...base, sleepMin: 340 })!.text).toBe('Nur 5:40 h geschlafen')
    expect(pageTip('sleep', { ...base, hour: 20, bedAt: '22:30', sleepMin: 340 })!.key).toBe('sleep-bedtime')
  })
})
