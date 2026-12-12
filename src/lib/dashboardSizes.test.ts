import { describe, expect, it } from 'vitest'
import {
  SIZE_SPAN,
  WIDGETS,
  bentoLayout,
  normalizeSizes,
  placeWidgets,
  readingOrder,
  sizesOf,
  tidyOrder,
  widgetDef,
  withSize,
  type Cell,
  type SizeMap,
  type WidgetId,
  type WidgetSize,
} from './dashboard'
import { dropTarget, gridSlots, nudgeSize, reorder, snapSize, type CellGeom, type DragItem } from './dashboardDrag'
import { normalizePrefs } from './userPrefs'

const ALL_IDS = WIDGETS.map((w) => w.id)

/** Gleichbleibender Zufall (Tests sollen stabil sein) */
function rng(seed: number) {
  let s = seed >>> 0
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0
    return s / 2 ** 32
  }
}
function shuffle<T>(list: readonly T[], r: () => number): T[] {
  const a = [...list]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

/** Raster aus den Plätzen: wirft bei Überlappung, liefert die Zellen je Zeile */
function occupancy(cells: readonly Cell[]): (number | undefined)[][] {
  const g: (number | undefined)[][] = []
  cells.forEach((c, i) => {
    const { cols, rows } = SIZE_SPAN[c.size]
    for (let r = c.row; r < c.row + rows; r++)
      for (let x = c.col; x < c.col + cols; x++) {
        if (x > 1) throw new Error(`Widget ${i} ragt rechts heraus`)
        g[r] ??= []
        if (g[r][x] !== undefined) throw new Error(`Überlappung in Zeile ${r}, Spalte ${x}`)
        g[r][x] = i
      }
  })
  return g
}
const holes = (cells: readonly Cell[]) => {
  const g = occupancy(cells)
  let n = 0
  for (let r = 0; r < g.length; r++) for (const c of [0, 1]) if (g[r]?.[c] === undefined) n++
  return n
}

describe('Größen speichern', () => {
  it('normalizeSizes nimmt nur gültige Größen', () => {
    expect(normalizeSizes(null)).toEqual({})
    expect(normalizeSizes('kaputt')).toEqual({})
    expect(normalizeSizes(['small'])).toEqual({})
    expect(normalizeSizes({ kcal: 'large', water: 'riesig', steps: 3, 'a b': 'small', sleep: 'tall' })).toEqual({
      kcal: 'large',
      sleep: 'tall',
    })
    const many = Object.fromEntries(Array.from({ length: 60 }, (_, i) => [`w${'x'.repeat(i % 5)}${i}`, 'small']))
    expect(Object.keys(normalizeSizes(many)).length).toBeLessThanOrEqual(40)
  })

  it('alte Einstellungen ohne Größen stürzen nicht ab', () => {
    expect(normalizePrefs({ dashboard: ['kcal'] }).dashboardSizes).toEqual({})
    expect(normalizePrefs({ dashboardSizes: 'x' }).dashboardSizes).toEqual({})
    expect(normalizePrefs(undefined).dashboardSizes).toEqual({})
    expect(normalizePrefs({ dashboardSizes: { water: 'tall' } }).dashboardSizes).toEqual({ water: 'tall' })
  })

  it('withSize setzt und entfernt', () => {
    const a = withSize({}, 'kcal', 'large')
    expect(a).toEqual({ kcal: 'large' })
    expect(withSize(a, 'kcal', null)).toEqual({})
  })
})

describe('Widget-Definitionen', () => {
  it('jedes Widget kann breit sein und hat seine automatische Form unter den Größen', () => {
    for (const w of WIDGETS) {
      expect(w.sizes, w.id).toContain('wide')
      if (w.size === 'half') expect(w.sizes, w.id).toContain('small')
      if (w.tall) expect(w.sizes, w.id).toContain('tall')
      if (w.sizes.includes('tall')) expect(w.sizes, w.id).toContain('large')
      expect(new Set(w.sizes).size).toBe(w.sizes.length)
    }
  })
})

describe('placeWidgets', () => {
  const asSize = { full: 'wide', half: 'small', tall: 'tall' } as const

  it('ohne gewählte Größen genau wie bisher (Bento)', () => {
    const r = rng(7)
    for (let n = 0; n < 300; n++) {
      const ids = shuffle(ALL_IDS, r).slice(0, 1 + Math.floor(r() * 10))
      const cells = placeWidgets(ids)
      expect(cells.map((c) => c.size)).toEqual(bentoLayout(ids, widgetDef).map((s) => asSize[s]))
      expect(holes(cells)).toBe(0)
    }
  })

  it('Standard-Heute: Kalorien hoch links, Wasser + Schritte rechts', () => {
    const cells = placeWidgets(['recovery', 'kcal', 'water', 'steps', 'cycle', 'sleep', 'streak'])
    expect(cells).toEqual([
      { size: 'wide', row: 0, col: 0 },
      { size: 'tall', row: 1, col: 0 },
      { size: 'small', row: 1, col: 1 },
      { size: 'small', row: 2, col: 1 },
      { size: 'wide', row: 3, col: 0 },
      { size: 'small', row: 4, col: 0 },
      { size: 'small', row: 4, col: 1 },
    ])
  })

  it('gewählte Größen gelten, wenn das Widget sie kann', () => {
    const cells = placeWidgets(['kcal', 'water', 'steps'], { kcal: 'large' })
    expect(cells).toEqual([
      { size: 'large', row: 0, col: 0 },
      { size: 'small', row: 2, col: 0 },
      { size: 'small', row: 2, col: 1 },
    ])
    // Serie kann nicht „hoch“ → automatisch
    expect(placeWidgets(['streak', 'water'], { streak: 'tall' }).map((c) => c.size)).toEqual(['small', 'small'])
  })

  it('kleines Widget rückt in die Lücke neben einem anderen kleinen', () => {
    // Wasser klein, dann Gewicht (breit), dann Schritte: Schritte rückt neben Wasser
    const cells = placeWidgets(['water', 'weight', 'steps'], { water: 'small', steps: 'small' })
    expect(cells).toEqual([
      { size: 'small', row: 0, col: 0 },
      { size: 'wide', row: 1, col: 0 },
      { size: 'small', row: 0, col: 1 },
    ])
    // auch ein automatisch halbes Widget füllt die Lücke
    expect(placeWidgets(['water', 'weight', 'steps'], { water: 'small' })[2]).toEqual({
      size: 'small',
      row: 0,
      col: 1,
    })
  })

  it('allein stehendes kleines Widget wird breit, hohes groß', () => {
    expect(placeWidgets(['water', 'weight'], { water: 'small' })[0]).toEqual({ size: 'wide', row: 0, col: 0 })
    expect(placeWidgets(['kcal', 'weight'], { kcal: 'tall' })[0]).toEqual({ size: 'large', row: 0, col: 0 })
  })

  it('Lücke unter einem kleinen Widget neben einem hohen: das kleine streckt sich', () => {
    const cells = placeWidgets(['steps', 'water', 'weight'], { steps: 'tall', water: 'small' })
    expect(cells).toEqual([
      { size: 'tall', row: 0, col: 0 },
      { size: 'tall', row: 0, col: 1 },
      { size: 'wide', row: 2, col: 0 },
    ])
  })

  it('hohes Widget neben „Kalorien“: Kalorien bleibt automatisch hoch daneben', () => {
    const cells = placeWidgets(['recovery', 'kcal', 'water', 'streak'], { water: 'tall' })
    expect(cells).toEqual([
      { size: 'wide', row: 0, col: 0 },
      { size: 'tall', row: 1, col: 0 },
      { size: 'tall', row: 1, col: 1 },
      { size: 'wide', row: 3, col: 0 },
    ])
  })

  it('zweizeilige Lücke neben einem hohen Widget füllt „Kalorien“ (automatisch hoch)', () => {
    const cells = placeWidgets(['recovery', 'water', 'kcal', 'streak'], { water: 'tall' })
    expect(cells).toEqual([
      { size: 'wide', row: 0, col: 0 },
      { size: 'tall', row: 1, col: 0 },
      { size: 'tall', row: 1, col: 1 },
      { size: 'wide', row: 3, col: 0 },
    ])
  })

  it('notfalls wird ein hohes Widget klein (Nachbar kann nicht hoch)', () => {
    const cells = placeWidgets(['kcal', 'streak', 'weight'], { kcal: 'tall', streak: 'small' })
    expect(holes(cells)).toBe(0)
    expect(cells).toEqual([
      { size: 'small', row: 0, col: 0 },
      { size: 'small', row: 0, col: 1 },
      { size: 'wide', row: 1, col: 0 },
    ])
  })

  it('großes Widget in der Mitte', () => {
    const cells = placeWidgets(['water', 'steps', 'sleep', 'heart'], { sleep: 'large' })
    expect(cells).toEqual([
      { size: 'small', row: 0, col: 0 },
      { size: 'small', row: 0, col: 1 },
      { size: 'large', row: 1, col: 0 },
      { size: 'wide', row: 3, col: 0 },
    ])
  })

  it('nie Lücken oder Überlappungen – beliebige Reihenfolgen und Größen', () => {
    const r = rng(42)
    for (let n = 0; n < 2000; n++) {
      const ids = shuffle(ALL_IDS, r).slice(0, 1 + Math.floor(r() * ALL_IDS.length))
      const sizes: SizeMap = {}
      for (const id of ids)
        if (r() < 0.7) {
          const all = sizesOf(widgetDef(id))
          sizes[id] = all[Math.floor(r() * all.length)]
        }
      const cells = placeWidgets(ids, sizes)
      expect(holes(cells), JSON.stringify({ ids, sizes })).toBe(0)
      // erlaubte Größe je Widget
      cells.forEach((c, i) => expect(sizesOf(widgetDef(ids[i]))).toContain(c.size))
    }
  })

  it('tidyOrder: Reihenfolge wie gesehen, Anordnung bleibt gleich', () => {
    const r = rng(3)
    let tidied = 0
    for (let n = 0; n < 1000; n++) {
      const ids = shuffle(ALL_IDS, r).slice(0, 2 + Math.floor(r() * 9))
      const sizes: SizeMap = {}
      for (const id of ids)
        if (r() < 0.6) {
          const all = sizesOf(widgetDef(id))
          sizes[id] = all[Math.floor(r() * all.length)]
        }
      const cells = placeWidgets(ids, sizes)
      const tidy = tidyOrder(ids, sizes)
      const again = placeWidgets(tidy, sizes)
      const byId = (list: readonly WidgetId[], cs: readonly Cell[]) =>
        Object.fromEntries(list.map((id, i) => [id, cs[i]]))
      expect(byId(tidy, again), JSON.stringify({ ids, sizes })).toEqual(byId(ids, cells))
      if (tidy.join() === readingOrder(ids, cells).join()) tidied++
    }
    // fast immer klappt die Lesereihenfolge
    expect(tidied).toBeGreaterThan(950)
  })

  it('tidyOrder: nachgerücktes Widget steht danach an seiner sichtbaren Stelle', () => {
    expect(tidyOrder(['water', 'weight', 'steps'], { water: 'small' })).toEqual(['water', 'steps', 'weight'])
  })
})

describe('gridSlots mit Größen', () => {
  const G = { cols: [173, 173] as const, gap: 12 }
  it('großes Widget über zwei Zeilen und ganze Breite', () => {
    const s = gridSlots(
      [
        { id: 'kcal', h: 252, size: 'large' },
        { id: 'water', h: 120 },
        { id: 'steps', h: 120 },
      ],
      G,
    )
    expect(s[0]).toEqual({ x: 0, y: 0, w: 358, h: 252 })
    expect(s[1]).toEqual({ x: 0, y: 264, w: 173, h: 120 })
    expect(s[2]).toEqual({ x: 185, y: 264, w: 173, h: 120 })
  })

  it('Ziehen mit Größen bleibt stabil', () => {
    const items: DragItem[] = [
      { id: 'water', h: 120, size: 'small' },
      { id: 'kcal', h: 252, size: 'large' },
      { id: 'steps', h: 120, size: 'small' },
    ]
    // Dense: Schritte steht neben Wasser
    const slots = gridSlots(items, G)
    expect(slots[2]).toEqual({ x: 185, y: 0, w: 173, h: 120 })
    // ohne Bewegung bleibt alles
    items.forEach((it, i) => {
      const s = slots[i]!
      expect(dropTarget(items, it.id, { x: s.x + s.w / 2, y: s.y + s.h / 2 }, G)).toBe(i)
    })
    // Kalorien nach oben ziehen
    const k = dropTarget(items, 'kcal', { x: 179, y: 126 }, G)
    expect(reorder(['water', 'kcal', 'steps'], 'kcal', k)[0]).toBe('kcal')
  })
})

describe('Größe ändern', () => {
  const g: CellGeom = { col: 173, row: 120, gap: 12 }
  const KCAL: WidgetSize[] = ['small', 'wide', 'tall', 'large']

  it('rastet erst über der Mitte zwischen zwei Stufen ein', () => {
    // Mitte zwischen 173 und 358 ist 265,5 – plus Spielraum
    expect(snapSize({ w: 260, h: 120 }, g, KCAL, 'small', 'small')).toBe('small')
    expect(snapSize({ w: 275, h: 120 }, g, KCAL, 'small', 'small')).toBe('small')
    expect(snapSize({ w: 285, h: 120 }, g, KCAL, 'small', 'small')).toBe('wide')
    // zurück: erst deutlich unter der Mitte
    expect(snapSize({ w: 258, h: 120 }, g, KCAL, 'small', 'wide')).toBe('wide')
    expect(snapSize({ w: 245, h: 120 }, g, KCAL, 'small', 'wide')).toBe('small')
    // Ecke: beides
    expect(snapSize({ w: 340, h: 240 }, g, KCAL, 'small', 'small')).toBe('large')
    expect(snapSize({ w: 170, h: 240 }, g, KCAL, 'small', 'small')).toBe('tall')
  })

  it('Griff an der Seite ändert nur die Breite, unten nur die Höhe', () => {
    expect(snapSize({ w: 340, h: 300 }, g, KCAL, 'small', 'small', 'x')).toBe('wide')
    expect(snapSize({ w: 340, h: 300 }, g, KCAL, 'small', 'small', 'y')).toBe('tall')
  })

  it('nicht erlaubte Größe → nächste passende', () => {
    // Serie: nur klein und breit – nach unten ziehen ändert nichts
    expect(snapSize({ w: 173, h: 260 }, g, ['small', 'wide'], 'small', 'small', 'y')).toBe('small')
    // kann nicht hoch, aber groß: nach unten ziehen macht es groß …
    const noTall: WidgetSize[] = ['small', 'wide', 'large']
    expect(snapSize({ w: 173, h: 260 }, g, noTall, 'small', 'small', 'y')).toBe('large')
    // … und wieder hoch ziehen klein (wie am Anfang)
    expect(snapSize({ w: 173, h: 120 }, g, noTall, 'small', 'large', 'y')).toBe('small')
  })

  it('Pfeiltasten', () => {
    expect(nudgeSize(KCAL, 'small', 'x', 1)).toBe('wide')
    expect(nudgeSize(KCAL, 'wide', 'y', 1)).toBe('large')
    expect(nudgeSize(KCAL, 'large', 'x', -1)).toBe('tall')
    expect(nudgeSize(KCAL, 'small', 'x', -1)).toBe('small')
    expect(nudgeSize(['small', 'wide'], 'small', 'y', 1)).toBe('small')
    expect(nudgeSize(['small', 'wide', 'large'], 'small', 'y', 1)).toBe('large')
  })
})
