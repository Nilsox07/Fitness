import { describe, expect, it } from 'vitest'
import { DEFAULT_ANSWERS } from './onboarding'
import {
  EMPTY_BODY,
  bodyFieldError,
  normalizeAnswers,
  normalizeDraft,
  parseBody,
  parseNum,
  stepOrder,
} from './onboardingFlow'

const BODY = { age: '32', height: '182', weight: '82,5', target: '' }

describe('Einführung – Ablauf', () => {
  it('höchstens 8 Bildschirme; Körperdaten immer dabei', () => {
    const intro = stepOrder(false)
    expect(intro.length).toBeLessThanOrEqual(8)
    expect(intro[0]).toBe('hello')
    expect(intro[intro.length - 1]).toBe('plan')
    expect(intro).toContain('body')
    // Neuer Plan: nur die Plan-Fragen, Alltag nur fürs Kalorienziel
    expect(stepOrder(true)).toEqual(['goal', 'where', 'week', 'fine', 'plan'])
    expect(stepOrder(true, true)).toEqual(['goal', 'where', 'week', 'fine', 'daily', 'plan'])
  })

  it('Zahlen mit Komma oder Punkt, nur in den Grenzen', () => {
    expect(parseNum('82,5', [35, 250])).toBe(82.5)
    expect(parseNum(' 82.5 ', [35, 250])).toBe(82.5)
    expect(parseNum('', [35, 250])).toBeNull()
    expect(parseNum('abc', [35, 250])).toBeNull()
    expect(parseNum('20', [35, 250])).toBeNull()
  })

  it('Körperdaten: Alter, Größe, Gewicht Pflicht – Zielgewicht optional', () => {
    expect(parseBody('m', BODY)).toEqual({ sex: 'm', age: 32, height: 182, weight: 82.5, target: null })
    expect(parseBody('f', { ...BODY, target: '75' })?.target).toBe(75)
    expect(parseBody('m', { ...BODY, weight: '' })).toBeNull()
    expect(parseBody('m', { ...BODY, age: '9' })).toBeNull()
    // Ungültiges Zielgewicht blockiert, leeres nicht
    expect(parseBody('m', { ...BODY, target: '400' })).toBeNull()
    expect(parseBody('m', EMPTY_BODY)).toBeNull()
  })

  it('Fehler nur für ausgefüllte, ungültige Felder', () => {
    expect(bodyFieldError(EMPTY_BODY)).toEqual({})
    expect(bodyFieldError({ ...BODY, age: '9', target: '20' })).toEqual({ age: '14–99', target: '35–250' })
  })

  it('kaputte gespeicherte Antworten bekommen Standardwerte', () => {
    expect(normalizeAnswers(null)).toEqual(DEFAULT_ANSWERS)
    const a = normalizeAnswers({
      goal: 'lose',
      experience: 'quatsch',
      places: ['home', 'mond'],
      gymDays: [4, 0, 9, 0],
      minutes: 77,
      cardio: 'bike',
      cardioPerWeek: 12,
      limits: 'ja',
    })
    expect(a.goal).toBe('lose')
    expect(a.experience).toBe(DEFAULT_ANSWERS.experience)
    expect(a.places).toEqual(['home'])
    expect(a.gymDays).toEqual([0, 4])
    expect(a.minutes).toBe(DEFAULT_ANSWERS.minutes)
    expect(a.cardio).toBe('bike')
    expect(a.cardioPerWeek).toBe(6)
    expect(a.limits).toBe(false)
    expect(normalizeAnswers({ cardio: null, cardioPerWeek: 3 })).toMatchObject({ cardio: null, cardioPerWeek: 0 })
  })

  it('Zwischenstand: nur für denselben Nutzer, sonst von vorn', () => {
    const raw = { uid: 'u1', step: 'week', answers: { goal: 'fit' }, sex: 'f', body: BODY, modules: { watch: true } }
    const d = normalizeDraft(raw, 'u1')!
    expect(d.step).toBe('week')
    expect(d.answers.goal).toBe('fit')
    expect(d.sex).toBe('f')
    expect(d.modules).toEqual({ nutrition: true, watch: true, social: true, cycle: false })
    expect(normalizeDraft(raw, 'u2')).toBeNull()
    expect(normalizeDraft({ ...raw, step: 'unbekannt' }, 'u1')).toBeNull()
    expect(normalizeDraft('kaputt', 'u1')).toBeNull()
  })

  it('Zwischenstand hinter dem Körper-Schritt ohne gültige Körperdaten → zurück zum Körper-Schritt', () => {
    expect(normalizeDraft({ uid: 'u', step: 'plan', body: { ...BODY, weight: '' }, sex: 'm' }, 'u')!.step).toBe('body')
    expect(normalizeDraft({ uid: 'u', step: 'plan', body: BODY }, 'u')!.step).toBe('body') // ohne Geschlecht
    expect(normalizeDraft({ uid: 'u', step: 'plan', body: BODY, sex: 'm' }, 'u')!.step).toBe('plan')
    expect(normalizeDraft({ uid: 'u', step: 'goal' }, 'u')!.step).toBe('goal')
  })
})
