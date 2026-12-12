import { describe, expect, it } from 'vitest'
import {
  coverRect,
  deltaLabel,
  frameAt,
  nearestWeight,
  orderPhotos,
  pickVideoType,
  sinceLabel,
  spanLabel,
  startOf,
  timelapseFrames,
  timing,
  totalDuration,
} from './timelapse'

const scan = (id: string, date: string, photo: string | null, weight: number | null = null, created = 'T08:00') => ({
  id,
  date,
  created_at: `${date}${created}:00Z`,
  photo_path: photo,
  weight_kg: weight,
})

describe('Zeitraffer: Reihenfolge & Gewicht', () => {
  it('sortiert nach Datum und Aufnahmezeit, ohne Messungen ohne Foto', () => {
    const list = [
      scan('c', '2026-03-01', 'c.jpg'),
      scan('a', '2026-01-01', 'a.jpg'),
      scan('x', '2026-02-01', null),
      scan('b2', '2026-02-01', 'b2.jpg', null, 'T19:00'),
      scan('b1', '2026-02-01', 'b1.jpg', null, 'T07:00'),
    ]
    expect(orderPhotos(list).map((s) => s.id)).toEqual(['a', 'b1', 'b2', 'c'])
  })

  it('nimmt das nächste Gewicht, bei Gleichstand das frühere, und nichts bei großer Lücke', () => {
    const w = [
      { date: '2026-01-01', weight_kg: 80 },
      { date: '2026-01-05', weight_kg: 79.46 },
      { date: '2026-01-09', weight_kg: '79,0' as unknown as number },
      { date: '2026-01-09', weight_kg: 79 },
    ]
    expect(nearestWeight('2026-01-04', w)).toBe(79.5)
    expect(nearestWeight('2026-01-03', w)).toBe(80)
    expect(nearestWeight('2026-01-30', w)).toBeNull()
    expect(nearestWeight('2026-01-20', w, 11)).toBe(79)
    expect(nearestWeight('2026-01-01', [])).toBeNull()
  })

  it('baut Bilder mit Gewicht, Veränderung seit dem Start und Tagen', () => {
    const frames = timelapseFrames(
      [
        scan('a', '2026-01-01', 'a.jpg', 90),
        scan('b', '2026-02-01', 'b.jpg'),
        scan('c', '2026-03-01', 'c.jpg', 85.04),
        scan('d', '2026-03-02', null, 70),
      ],
      [
        { date: '2026-01-02', weight_kg: 88.6 },
        { date: '2026-02-03', weight_kg: 87.1 },
      ],
    )
    expect(frames.map((f) => f.id)).toEqual(['a', 'b', 'c'])
    expect(frames.map((f) => f.weightKg)).toEqual([88.6, 87.1, 85])
    expect(frames.map((f) => f.deltaKg)).toEqual([0, -1.5, -3.6])
    expect(frames.map((f) => f.day)).toEqual([0, 31, 59])
    expect(frames[0].path).toBe('a.jpg')
  })

  it('Start ohne Gewicht: Veränderung zählt ab dem ersten Foto mit Gewicht', () => {
    const frames = timelapseFrames([
      scan('a', '2026-01-01', 'a.jpg'),
      scan('b', '2026-02-01', 'b.jpg', 80),
      scan('c', '2026-03-01', 'c.jpg', 79),
    ])
    expect(frames.map((f) => f.deltaKg)).toEqual([null, 0, -1])
  })

  it('Beschriftungen', () => {
    expect(sinceLabel(0)).toBe('Start')
    expect(sinceLabel(1)).toBe('nach 1 Tag')
    expect(sinceLabel(10)).toBe('nach 10 Tagen')
    expect(sinceLabel(28)).toBe('nach 4 Wochen')
    expect(sinceLabel(120)).toBe('nach 4 Monaten')
    expect(spanLabel(118)).toBe('4 Monate')
    expect(spanLabel(21)).toBe('3 Wochen')
    expect(spanLabel(1)).toBe('1 Tag')
    expect(deltaLabel(-3.4)).toBe('−3,4 kg')
    expect(deltaLabel(0.6)).toBe('+0,6 kg')
    expect(deltaLabel(0)).toBe('±0 kg')
  })
})

describe('Zeitraffer: Zeitachse', () => {
  const t = { per: 1000, fade: 400, hold: 800, loop: false }

  it('Gesamtlänge und Startpunkte', () => {
    expect(totalDuration(4, t)).toBe(4800)
    expect(totalDuration(0, t)).toBe(0)
    expect(startOf(2, t)).toBe(2000)
  })

  it('steht erst, blendet dann weich ins nächste Foto', () => {
    expect(frameAt(0, 3, t)).toEqual({ index: 0, next: 1, mix: 0, shown: 0 })
    expect(frameAt(500, 3, t).mix).toBe(0)
    const mid = frameAt(800, 3, t)
    expect(mid.index).toBe(0)
    expect(mid.mix).toBeCloseTo(0.5)
    expect(mid.shown).toBe(1)
    expect(frameAt(1000, 3, t)).toMatchObject({ index: 1, mix: 0 })
  })

  it('ohne Endlos bleibt das letzte Foto stehen', () => {
    const end = frameAt(99999, 3, t)
    expect(end).toEqual({ index: 2, next: 2, mix: 0, shown: 2 })
    expect(frameAt(-50, 3, t).index).toBe(0)
  })

  it('endlos: letztes Foto blendet ins erste, danach geht es von vorn los', () => {
    const loop = { ...t, loop: true }
    const total = totalDuration(3, loop)
    const fading = frameAt(total - 100, 3, loop)
    expect(fading).toMatchObject({ index: 2, next: 0 })
    expect(fading.mix).toBeGreaterThan(0.5)
    expect(frameAt(total + 10, 3, loop)).toMatchObject({ index: 0, mix: 0 })
  })

  it('ein Foto oder „Bewegung reduzieren“', () => {
    expect(frameAt(1234, 1, t)).toEqual({ index: 0, next: 0, mix: 0, shown: 0 })
    const hard = timing('normal', false, true)
    expect(hard.fade).toBe(0)
    expect(frameAt(hard.per - 1, 3, hard).mix).toBe(0)
    expect(timing('fast', true).fade).toBeLessThan(timing('slow', true).fade)
    expect(timing('slow', false).fade).toBeLessThanOrEqual(700)
  })
})

describe('Zeitraffer: Bild & Video', () => {
  it('schneidet wie object-cover mittig zu', () => {
    // Querformat → links/rechts beschnitten
    expect(coverRect(1600, 900, 3, 4)).toEqual({ sx: (1600 - 675) / 2, sy: 0, sw: 675, sh: 900 })
    // sehr hohes Hochformat → oben/unten beschnitten
    expect(coverRect(900, 1600, 3, 4)).toEqual({ sx: 0, sy: (1600 - 1200) / 2, sw: 900, sh: 1200 })
    // passt genau
    expect(coverRect(600, 800, 720, 960)).toEqual({ sx: 0, sy: 0, sw: 600, sh: 800 })
  })

  it('wählt MP4 vor WebM und meldet fehlende Unterstützung', () => {
    expect(pickVideoType((x) => x.startsWith('video/webm') || x === 'video/mp4')).toEqual({
      type: 'video/mp4',
      ext: 'mp4',
    })
    expect(pickVideoType((x) => x === 'video/webm;codecs=vp8')).toEqual({ type: 'video/webm;codecs=vp8', ext: 'webm' })
    expect(pickVideoType(() => false)).toBeNull()
    expect(
      pickVideoType(() => {
        throw new Error('x')
      }),
    ).toBeNull()
  })
})
