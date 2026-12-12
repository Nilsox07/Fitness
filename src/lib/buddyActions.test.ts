import { describe, expect, it } from 'vitest'
import { buddyActions, buddyArea, buddyGreeting, buddySuggestions } from './buddyActions'

describe('Buddy-Knopf je Seite', () => {
  it('erkennt den Bereich', () => {
    expect(buddyArea('/today')).toBe('today')
    expect(buddyArea('/today', '?view=fortschritt')).toBe('progress')
    expect(buddyArea('/')).toBe('training')
    expect(buddyArea('/', '?view=verlauf')).toBe('progress')
    expect(buddyArea('/exercises/abc')).toBe('training')
    expect(buddyArea('/recipes')).toBe('nutrition')
    expect(buddyArea('/sleep')).toBe('progress')
    expect(buddyArea('/feed')).toBe('social')
    expect(buddyArea('/profile')).toBe('other')
  })
  it('zeigt auf Ernährung Essens-Aktionen, höchstens vier', () => {
    const ids = buddyActions('nutrition', true).map((a) => a.id)
    expect(ids).toEqual(['photo', 'scan', 'search', 'water'])
  })
  it('ohne Ernährungsmodul keine Essens-Aktionen', () => {
    for (const area of ['today', 'nutrition', 'progress', 'other'] as const) {
      const ids = buddyActions(area, false).map((a) => a.id)
      expect(ids).not.toContain('photo')
      expect(ids).not.toContain('water')
      expect(ids.length).toBeGreaterThan(0)
    }
  })
  it('Vorschläge ohne Ernährung erwähnen kein Essen', () => {
    for (const area of ['today', 'nutrition', 'training', 'progress', 'social', 'other'] as const) {
      const s = buddySuggestions(area, false).join(' ')
      expect(s).not.toMatch(/Kalorien|Eiweiß|essen|Logg/i)
      expect(buddySuggestions(area, false).length).toBeGreaterThan(0)
    }
  })
  it('höchstens drei Vorschläge je Bereich', () => {
    for (const area of ['today', 'nutrition', 'training', 'progress', 'social', 'other'] as const) {
      expect(buddySuggestions(area, true).length).toBeLessThanOrEqual(3)
    }
  })
  it('begrüßt mit Vornamen', () => {
    expect(buddyGreeting('Anna Schmidt').hi).toBe('Hi Anna!')
    expect(buddyGreeting('  ').hi).toBe('Hi!')
    expect(buddyGreeting(null)).toEqual({ hi: 'Hi!', ask: 'Was kann ich für dich tun?' })
  })
})
