import { describe, expect, it } from 'vitest'
import { LEVEL_LABEL, VARIANT_GROUPS, levelHint, variantGroupFor, variantOptions } from './exerciseVariants'
import { figureForLibraryId } from './figure/catalog'

import libraryJson from '../../public/exercise-library.json'

const lib = libraryJson as { exercises: { id: string; name_de: string }[] }
const libIds = new Set(lib.exercises.map((e) => e.id))
const labels = (groupId: string) => VARIANT_GROUPS.find((g) => g.id === groupId)!.variants.map((x) => x.label)

describe('Übungsvarianten – Katalog', () => {
  it('verweist nur auf existierende Bibliotheksübungen, jede genau einmal', () => {
    const seen = new Set<string>()
    for (const g of VARIANT_GROUPS) {
      for (const x of g.variants) {
        expect(libIds.has(x.id), `${g.id}: ${x.id}`).toBe(true)
        expect(seen.has(x.id), `doppelt: ${x.id}`).toBe(false)
        seen.add(x.id)
      }
    }
    expect(new Set(VARIANT_GROUPS.map((g) => g.id)).size).toBe(VARIANT_GROUPS.length)
  })

  it('hat kurze, deutsche Notizen und eindeutige Kurznamen je Familie', () => {
    for (const g of VARIANT_GROUPS) {
      expect(g.variants.length, g.id).toBeGreaterThanOrEqual(4)
      expect(new Set(g.variants.map((x) => x.label)).size, g.id).toBe(g.variants.length)
      for (const x of g.variants) {
        expect(x.note.length, x.id).toBeGreaterThan(8)
        expect(x.note.length, `${x.id}: ${x.note}`).toBeLessThanOrEqual(40)
        expect(x.note, x.id).not.toMatch(/\.$/)
        expect(x.label.length, x.id).toBeLessThanOrEqual(24)
        expect(LEVEL_LABEL[x.level], x.id).toBeTruthy()
      }
    }
  })

  it('jede Variante hat eine eigene Zeichnung', () => {
    for (const g of VARIANT_GROUPS) for (const x of g.variants) expect(figureForLibraryId(x.id), x.id).not.toBeNull()
  })

  it('enthält die gängigen Familien mit ihren typischen Ausführungen', () => {
    expect(labels('bench')).toEqual(
      expect.arrayContaining(['Langhantel', 'Kurzhantel', 'Maschine', 'Schrägbank', 'Enger Griff']),
    )
    expect(labels('squat')).toEqual(
      expect.arrayContaining(['Langhantel', 'Frontkniebeuge', 'Goblet', 'Multipresse', 'Hackenschmidt']),
    )
    expect(labels('deadlift')).toEqual(expect.arrayContaining(['Klassisch', 'Sumo', 'Trap Bar', 'Rumänisch']))
    for (const id of ['row', 'shoulder-press', 'curl', 'vertical-pull', 'lunge']) {
      expect(
        VARIANT_GROUPS.some((g) => g.id === id),
        id,
      ).toBe(true)
    }
  })
})

describe('Übungsvarianten – Zuordnung', () => {
  it('findet die Familie über die Bibliotheks-ID', () => {
    expect(variantGroupFor('Barbell_Bench_Press_-_Medium_Grip')?.id).toBe('bench')
    expect(variantGroupFor('Hack_Squat')?.id).toBe('squat')
    expect(variantGroupFor('Chin-Up')?.id).toBe('vertical-pull')
    expect(variantGroupFor('Hammer_Curls')?.id).toBe('curl')
  })

  it('nimmt für nicht gelistete Einträge die Familie mit derselben Figur', () => {
    // Breites Bankdrücken ist nicht gelistet, nutzt aber die Bankdrück-Figur.
    expect(variantGroupFor('Wide-Grip_Barbell_Bench_Press')?.id).toBe('bench')
    expect(variantGroupFor('Narrow_Stance_Leg_Press')?.id).toBe('squat')
  })

  it('liefert nichts für unbekannte oder leere IDs', () => {
    expect(variantGroupFor('Gibt_es_nicht')).toBeNull()
    expect(variantGroupFor(null)).toBeNull()
    expect(variantOptions(undefined)).toBeNull()
  })

  it('zeigt alle anderen Varianten, leichtere zuerst', () => {
    const o = variantOptions('Barbell_Squat')!
    expect(o.group.name).toBe('Kniebeuge')
    expect(o.current?.label).toBe('Langhantel')
    expect(o.options.some((x) => x.id === 'Barbell_Squat')).toBe(false)
    expect(o.options).toHaveLength(o.group.variants.length - 1)
    const levels = o.options.map((x) => x.level)
    expect([...levels].sort((a, b) => a - b)).toEqual(levels)
  })

  it('ohne gelistete aktuelle Variante werden alle angeboten', () => {
    const o = variantOptions('Wide-Grip_Barbell_Bench_Press')!
    expect(o.current).toBeNull()
    expect(o.options).toHaveLength(o.group.variants.length)
  })

  it('vergleicht die Schwierigkeit mit der aktuellen Variante', () => {
    const g = VARIANT_GROUPS.find((x) => x.id === 'vertical-pull')!
    const pull = g.variants.find((x) => x.id === 'Pullups')!
    const assisted = g.variants.find((x) => x.id === 'X_Assisted_Pull_Up_Machine')!
    const chin = g.variants.find((x) => x.id === 'Chin-Up')!
    expect(levelHint(pull, assisted)).toBe('leichter')
    expect(levelHint(assisted, pull)).toBe('schwerer')
    expect(levelHint(chin, { ...chin, id: 'x' })).toBeNull()
    expect(levelHint(null, pull)).toBeNull()
  })
})
