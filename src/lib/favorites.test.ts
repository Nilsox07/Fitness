import { describe, expect, it } from 'vitest'
import { favoriteRecipes, toggleFavorite } from './favorites'
import { normalizePrefs } from './userPrefs'
import type { SavedRecipe } from '../types'

const r = (id: string) => ({ id, title: id }) as SavedRecipe

describe('Lieblingsrezepte', () => {
  it('schaltet um, Neueste zuerst', () => {
    expect(toggleFavorite(['a'], 'b')).toEqual(['b', 'a'])
    expect(toggleFavorite(['b', 'a'], 'b')).toEqual(['a'])
  })
  it('begrenzt auf 50', () => {
    const many = Array.from({ length: 50 }, (_, i) => `r${i}`)
    expect(toggleFavorite(many, 'neu')).toHaveLength(50)
  })
  it('behält Reihenfolge und lässt gelöschte weg', () => {
    expect(favoriteRecipes([r('a'), r('b')], ['b', 'x', 'a']).map((x) => x.id)).toEqual(['b', 'a'])
  })
  it('normalizePrefs: alte Caches ohne Feld und Müll', () => {
    expect(normalizePrefs({}).favoriteRecipes).toEqual([])
    expect(normalizePrefs({ favoriteRecipes: ['a', 3, 'a', null] }).favoriteRecipes).toEqual(['a'])
  })
})
