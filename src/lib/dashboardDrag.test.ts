import { describe, expect, it } from 'vitest'
import {
  autoScrollSpeed,
  dropTarget,
  gridSlots,
  movedTooFar,
  reconcileOrder,
  reorder,
  sameOrder,
  withShownOrder,
  type DragItem,
  type GridGeom,
} from './dashboardDrag'
import type { WidgetId } from './dashboard'

const G: GridGeom = { cols: [181, 165], gap: 12 }
const FULL_W = 181 + 12 + 165

// Standard-Heute: Kalorien hoch links, Wasser + Schritte rechts, darunter Schlaf + Serie
const DEFAULT: DragItem[] = [
  { id: 'kcal', h: 240 },
  { id: 'water', h: 114 },
  { id: 'steps', h: 114 },
  { id: 'sleep', h: 100 },
  { id: 'streak', h: 100 },
]
const ids = (items: DragItem[]) => items.map((i) => i.id)
const center = (s: { x: number; y: number; w: number; h: number }) => ({ x: s.x + s.w / 2, y: s.y + s.h / 2 })

describe('gridSlots', () => {
  it('rechnet die Bento-Anordnung wie das CSS-Raster', () => {
    const s = gridSlots(DEFAULT, G)
    expect(s[0]).toEqual({ x: 0, y: 0, w: 181, h: 240 })
    expect(s[1]).toEqual({ x: 193, y: 0, w: 165, h: 114 })
    expect(s[2]).toEqual({ x: 193, y: 126, w: 165, h: 114 })
    expect(s[3]).toEqual({ x: 0, y: 252, w: 181, h: 100 })
    expect(s[4]).toEqual({ x: 193, y: 252, w: 165, h: 100 })
  })

  it('Zeilenhöhe = höchstes Widget der Zeile', () => {
    const s = gridSlots(
      [
        { id: 'water', h: 120 },
        { id: 'steps', h: 90 },
        { id: 'weight', h: 200 },
      ],
      G,
    )
    expect(s[0]!.h).toBe(120)
    expect(s[1]!.h).toBe(120)
    expect(s[2]).toEqual({ x: 0, y: 132, w: FULL_W, h: 200 })
  })

  it('hohe Kachel verteilt Überhang auf ihre zwei Zeilen', () => {
    const s = gridSlots(
      [
        { id: 'kcal', h: 300 },
        { id: 'water', h: 100 },
        { id: 'steps', h: 100 },
      ],
      G,
    )
    expect(s[0]!.h).toBe(300)
    expect(s[1]!.h).toBe(144)
    expect(s[2]!.y).toBe(156)
  })

  it('ausgeblendete Widgets belegen keinen Platz', () => {
    const s = gridSlots(
      [
        { id: 'recovery', h: 0 },
        { id: 'weight', h: 150 },
      ],
      G,
    )
    expect(s[0]).toBeNull()
    expect(s[1]).toEqual({ x: 0, y: 0, w: FULL_W, h: 150 })
  })
})

describe('dropTarget', () => {
  it('ohne Bewegung bleibt alles, wie es ist', () => {
    const slots = gridSlots(DEFAULT, G)
    DEFAULT.forEach((it, i) => expect(dropTarget(DEFAULT, it.id, center(slots[i]!), G)).toBe(i))
  })

  it('halbe Kachel nach links ziehen tauscht mit dem Nachbarn', () => {
    // Serie (rechts unten) über den Schlaf (links unten) ziehen
    const slots = gridSlots(DEFAULT, G)
    expect(dropTarget(DEFAULT, 'streak', center(slots[3]!), G)).toBe(3)
  })

  it('Kalorien nach ganz unten ziehen', () => {
    const t = dropTarget(DEFAULT, 'kcal', { x: 180, y: 420 }, G)
    expect(t).toBe(4)
    // danach sind Wasser + Schritte ein Paar, Schlaf + Serie ein Paar, Kalorien ganz breit
    const next = reorder(ids(DEFAULT), 'kcal', t)
    expect(next).toEqual(['water', 'steps', 'sleep', 'streak', 'kcal'])
  })

  it('erst über der Mitte des Nachbarn umstellen (kein Zittern an der Grenze)', () => {
    const items: DragItem[] = [
      { id: 'weight', h: 150 },
      { id: 'friends', h: 150 },
    ]
    const x = FULL_W / 2
    // Gewicht ein Stück nach unten – noch nicht über der Mitte von „Freunde“
    expect(dropTarget(items, 'weight', { x, y: 75 + 70 }, G)).toBe(0)
    // genau zwischen beiden Plätzen: bleibt (Abstand muss deutlich kleiner sein)
    expect(dropTarget(items, 'weight', { x, y: 75 + 81 }, G)).toBe(0)
    // klar darüber hinaus
    expect(dropTarget(items, 'weight', { x, y: 75 + 120 }, G)).toBe(1)
  })

  it('ist stabil: nach dem Umstellen zeigt dieselbe Position wieder auf dieselbe Stelle', () => {
    const p = { x: 100, y: 300 }
    const t1 = dropTarget(DEFAULT, 'water', p, G)
    const moved = reorder(ids(DEFAULT), 'water', t1)
    const items2 = moved.map((id) => DEFAULT.find((d) => d.id === id)!)
    expect(dropTarget(items2, 'water', p, G)).toBe(t1)
  })

  it('gleich nah: lieber kompakt (zwei halbe bleiben ein Paar)', () => {
    // Gewicht (breit) unter Wasser + Schritte ziehen: „zwischen“ und „nach“ den beiden liegen gleich –
    // „nach“ hält das Paar zusammen
    const items: DragItem[] = [
      { id: 'weight', h: 150 },
      { id: 'water', h: 114 },
      { id: 'steps', h: 114 },
    ]
    expect(dropTarget(items, 'weight', { x: FULL_W / 2, y: 126 + 75 }, G)).toBe(2)
  })

  it('unbekanntes Widget → -1', () => {
    expect(dropTarget(DEFAULT, 'friends', { x: 0, y: 0 }, G)).toBe(-1)
  })
})

describe('autoScrollSpeed', () => {
  it('in der Mitte kein Scrollen, am Rand schneller', () => {
    expect(autoScrollSpeed(400, 0, 800)).toBe(0)
    expect(autoScrollSpeed(70, 0, 800)).toBeLessThan(0)
    expect(autoScrollSpeed(730, 0, 800)).toBeGreaterThan(0)
    expect(autoScrollSpeed(10, 0, 800)).toBeLessThan(autoScrollSpeed(60, 0, 800))
    expect(autoScrollSpeed(2000, 0, 800)).toBe(18)
    expect(autoScrollSpeed(-50, 0, 800)).toBe(-18)
  })
})

describe('movedTooFar', () => {
  it('kleines Zittern ist kein Scrollen', () => {
    expect(movedTooFar(3, 4)).toBe(false)
    expect(movedTooFar(0, 9)).toBe(true)
  })
})

describe('withShownOrder', () => {
  const all: WidgetId[] = ['recovery', 'bedtime', 'kcal', 'water', 'sleep', 'streak']
  // Schlafenszeit (vor 16 Uhr) und Schlaf (kein Wert) sind gerade ausgeblendet
  const shown: WidgetId[] = ['recovery', 'kcal', 'water', 'streak']

  it('ausgeblendete Widgets behalten ihren Platz', () => {
    expect(withShownOrder(all, shown, ['kcal', 'recovery', 'streak', 'water'])).toEqual([
      'kcal',
      'bedtime',
      'recovery',
      'streak',
      'sleep',
      'water',
    ])
  })

  it('Entfernen nimmt nur das Widget heraus', () => {
    expect(withShownOrder(all, shown, ['recovery', 'water', 'streak'])).toEqual([
      'recovery',
      'bedtime',
      'water',
      'sleep',
      'streak',
    ])
  })

  it('Neues kommt ans Ende', () => {
    expect(withShownOrder(all, shown, [...shown, 'friends'])).toEqual([...all, 'friends'])
  })
})

describe('reconcileOrder', () => {
  it('behält die eigene Reihenfolge, lässt Verschwundenes weg, setzt Neues hinter seinen Vorgänger', () => {
    expect(reconcileOrder(['water', 'kcal', 'sleep'], ['kcal', 'water', 'steps'])).toEqual(['water', 'steps', 'kcal'])
    // Uhr-Werte kommen dazu, Erholung fällt weg (steht dann in der Tagesform)
    expect(
      reconcileOrder(['recovery', 'kcal', 'water', 'streak'], ['kcal', 'water', 'steps', 'sleep', 'streak']),
    ).toEqual(['kcal', 'water', 'steps', 'sleep', 'streak'])
    expect(reconcileOrder(['kcal'], ['steps', 'kcal'])).toEqual(['steps', 'kcal'])
  })
  it('sameOrder', () => {
    expect(sameOrder(['a', 'b'], ['a', 'b'])).toBe(true)
    expect(sameOrder(['a', 'b'], ['b', 'a'])).toBe(false)
  })
})
