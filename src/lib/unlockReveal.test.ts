import { describe, expect, it } from 'vitest'
import { pickUnseen, unlocksAtLevel, unlocksForAchievements } from './unlockReveal'

describe('Freischaltungen', () => {
  it('Level 15 bringt die Sonnenbrille, Level 1 nichts', () => {
    expect(unlocksAtLevel(1)).toEqual([])
    const l15 = unlocksAtLevel(15)
    expect(l15.map((i) => i.id)).toContain('sunglasses')
    expect(l15[0].reason).toBe('Level 15')
  })

  it('Figuren aus den Skins zählen mit (Pinguin ab 14) – ohne Doppelung', () => {
    const l14 = unlocksAtLevel(14)
    expect(l14.filter((i) => i.id === 'penguin')).toHaveLength(1)
  })

  it('Erfolgs-Belohnungen', () => {
    const r = unlocksForAchievements(['streak10'], { streak10: '10 Wochen am Stück' })
    expect(r).toEqual([{ kind: 'frame', id: 'flame', label: 'Flammen-Rahmen', reason: '10 Wochen am Stück' }])
  })

  it('erster Start: still merken, danach nur Neues zeigen', () => {
    const items = unlocksAtLevel(15)
    const first = pickUnseen(items, null)
    expect(first.show).toEqual([])
    const again = pickUnseen(items, first.seen)
    expect(again.show).toEqual([])
    const next = pickUnseen(unlocksAtLevel(17), again.seen)
    expect(next.show.map((i) => i.id)).toEqual(['bronze'])
  })
})
