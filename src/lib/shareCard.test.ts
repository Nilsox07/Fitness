import { describe, expect, it } from 'vitest'
import {
  HERO_MIN,
  STORY_SAFE,
  levelCard,
  mondayOf,
  monthCard,
  monthDays,
  shareFilename,
  stickerNote,
  stickerStats,
  shareLayout,
  sharePalette,
  shareSize,
  volumeParts,
  volumeStat,
  weekShape,
  workoutCard,
  workoutHeadline,
  workoutShare,
  wrapTwoLines,
  type Box,
  type WorkoutShareInput,
} from './shareCard'

const base: WorkoutShareInput = {
  title: 'Pull',
  date: new Date(2026, 10, 2),
  volumeKg: 6480,
  sets: 16,
  exercises: 5,
  minutes: 25,
  weekStreak: 1,
  record: null,
}

describe('Teilen-Bild', () => {
  it('Volumen in Tonnen bzw. kg', () => {
    expect(volumeStat(6480)).toEqual({ value: '6,5', label: 'Tonnen' })
    expect(volumeStat(850)).toEqual({ value: '850', label: 'kg bewegt' })
    expect(volumeStat(-3).value).toBe('0')
  })

  it('drei Kennzahlen, Minuten nur wenn plausibel', () => {
    expect(workoutShare(base).stats.map((s) => s.label)).toEqual(['Tonnen', 'Minuten', 'Sätze'])
    expect(workoutShare({ ...base, minutes: null }).stats.map((s) => s.label)).toEqual(['Tonnen', 'Sätze', 'Übungen'])
    expect(workoutShare({ ...base, minutes: 900 }).stats).toHaveLength(3)
  })

  it('Siegel: Rekord vor Serie, Serie erst ab 2 Wochen', () => {
    expect(workoutShare(base).seal).toBeNull()
    expect(workoutShare({ ...base, weekStreak: 8 }).seal).toEqual({ value: '8', label: 'Wochen' })
    expect(workoutShare({ ...base, weekStreak: 8, record: 'Klimmzug' }).seal?.label).toBe('Rekord')
  })

  it('Schlagzeile passt zur Lage und bleibt stabil', () => {
    expect(workoutHeadline({ ...base, record: 'Bank' })).toMatch(/Rekord|Stärker/)
    expect(workoutHeadline(base)).toBe(workoutHeadline(base))
  })

  it('Rohwerte für die Karte', () => {
    expect(workoutShare(base).facts).toEqual({
      day: '2026-11-02',
      volumeKg: 6480,
      sets: 16,
      exercises: 5,
      minutes: 25,
      weekStreak: 1,
    })
  })

  it('ohne Titel heißt es „Training“', () => {
    expect(workoutShare({ ...base, title: '  ' }).title).toBe('Training')
  })

  it('bricht auf höchstens zwei Zeilen um', () => {
    const m = (s: string) => s.length * 10
    expect(wrapTwoLines('Haken dran.', 500, m)).toEqual(['Haken dran.'])
    expect(wrapTwoLines('Dranbleiben zahlt sich aus.', 150, m)).toEqual(['Dranbleiben', 'zahlt sich aus.'])
    expect(wrapTwoLines('a b c d e f', 10, m)).toHaveLength(2)
  })
})

describe('Teilen-Karte (F2)', () => {
  const content = workoutShare({ ...base, weekStreak: 8, record: 'Klimmzug' })
  const week = weekShape('2026-11-02', ['2026-11-02', '2026-11-04', '2026-10-30'])

  it('Volumen als große Zahl mit Einheit', () => {
    expect(volumeParts(6480)).toEqual({ value: '6,5', unit: 't' })
    expect(volumeParts(850)).toEqual({ value: '850', unit: 'kg' })
  })

  it('Woche Mo–So rund um den Tag, nur Trainings dieser Woche', () => {
    expect(mondayOf('2026-11-08')).toBe('2026-11-02') // Sonntag → Montag davor
    expect(mondayOf('2026-11-02')).toBe('2026-11-02')
    expect(week.map((d) => d.label)).toEqual(['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'])
    expect(week.map((d) => d.done)).toEqual([true, false, true, false, false, false, false])
    expect(week.findIndex((d) => d.today)).toBe(0)
  })

  it('Training: Volumen groß, Woche als Säulen, Rekord als Notiz', () => {
    const c = workoutCard(content, week)
    expect(c.big).toEqual({ label: 'Bewegt', value: '6,5', unit: 't' })
    expect(c.stats.map((s) => s.label)).toEqual(['Minuten', 'Sätze', 'Übungen'])
    expect(c.shape?.kind).toBe('week')
    expect(c.shapeNote).toBe('8 Wochen in Folge')
    expect(c.notes).toEqual([{ label: 'Rekord', value: 'Klimmzug' }])
    expect(c.kicker).toMatch(/^Training · /)
    expect(c.buddy).toBe(true)
  })

  it('Training ohne Serie zählt die Woche, ohne Titel kein doppeltes „Training“', () => {
    const c = workoutCard(workoutShare({ ...base, title: null, minutes: null }), week)
    expect(c.shapeNote).toBe('2 Trainings in dieser Woche')
    expect(c.kicker).not.toMatch(/Training/)
    expect(c.stats.map((s) => s.label)).toEqual(['Sätze', 'Übungen'])
    expect(workoutCard(workoutShare(base), null).shape).toBeNull()
  })

  it('Monat: jeder Tag ein Segment, laufender Monat endet heute', () => {
    const days = monthDays('2026-11', ['2026-11-01', '2026-11-03', '2026-10-31'], '2026-11-03')
    expect(days).toHaveLength(30)
    expect(days.slice(0, 4)).toEqual(['done', 'open', 'done', 'later'])
    expect(monthDays('2026-02', [])).toHaveLength(28)
  })

  it('Monat: Kennzahlen mit und ohne Ernährung, Notizen', () => {
    const r = {
      monthName: 'November 2026',
      sessions: 13,
      volume: 48250,
      prs: 1,
      weekStreak: 8,
      topExercise: 'Bankdrücken',
      loggedDays: 21,
      proteinDays: 14,
      weightChange: -1.4,
      days: monthDays('2026-11', []),
    }
    const c = monthCard(r, true)
    expect(c.title).toBe('November')
    expect(c.kicker).toBe('Mein Monat · 2026')
    expect(c.big).toEqual({ label: 'Trainings', value: '13' })
    expect(c.stats.map((s) => s.value)).toEqual(['48,3 t', '1', '8', '21', '14×'])
    expect(c.stats[1].label).toBe('Rekord')
    expect(monthCard(r, false).stats).toHaveLength(3)
    expect(c.notes).toEqual([
      { label: 'Lieblingsübung', value: 'Bankdrücken' },
      { label: 'Gewicht', value: '−1,4 kg' },
    ])
    expect(c.shape?.kind === 'days' && c.shape.labels.map((l) => l.text)).toEqual(['1.', '15.', '30.'])
  })

  it('Level: Treppe aus höchstens 8 Stufen, die neue zuletzt', () => {
    const c = levelCard({ level: 12, sessions: 48, xp: 7340, rank: 'Eisen-Athlet' })
    expect(c.big.value).toBe('12')
    expect(c.shape?.kind === 'bars' && c.shape.values).toEqual([1, 2, 3, 4, 5, 6, 7, 8])
    expect(c.shape?.kind === 'bars' && c.shape.labels?.[c.shape.labels.length - 1]).toBe('12')
    expect(c.stats.map((s) => s.label)).toEqual(['Trainings', 'XP', 'Rang'])
    expect(levelCard({ level: 1, sessions: 1, xp: 10 }).shape).toBeNull()
  })

  it('Formate und Dateinamen', () => {
    expect(shareSize('story')).toEqual({ w: 1080, h: 1920 })
    expect(shareSize('square')).toEqual({ w: 1080, h: 1080 })
    expect(shareFilename('Rückblick 2026-11', 'square')).toBe('rueckblick-2026-11-square.png')
    expect(shareFilename('***', 'story')).toBe('fitness-story.png')
  })

  it('Farben wie in der App: hell = grauer Grund + schwarze Hauptkarte, dunkel = drei Stufen', () => {
    const light = sharePalette('light', '163 230 53', '18 22 20')
    const dark = sharePalette('dark', '225 29 72')
    expect(light.ground).toBe('rgb(242, 242, 244)')
    expect(light.hero).toBe('rgb(17, 17, 19)')
    expect(light.accent).toBe('rgb(163, 230, 53)')
    expect(light.onAccent).toBe('rgb(18, 22, 20)')
    expect(dark.ground).toBe('rgb(0, 0, 0)')
    expect(dark.card).toBe('rgb(22, 22, 24)')
    expect(dark.hero).toBe('rgb(50, 50, 56)')
    expect(dark.onAccent).toBe('rgb(255, 255, 255)')
  })
})

describe('Aufteilung des Bildes', () => {
  const inside = (b: Box, w: number, h: number) => b.x >= 0 && b.y >= 0 && b.x + b.w <= w && b.y + b.h <= h
  const stats = (n: number) => Array.from({ length: n }, (_, i) => ({ value: `${i}`, label: 'x' }))
  const notes = (n: number) => Array.from({ length: n }, () => ({ value: 'v', label: 'l' }))

  it('Quadrat: höchstens drei Kennzahlen, keine Notizen, alles im Bild', () => {
    const L = shareLayout('square', { stats: stats(5), notes: notes(2), subtitle: 'x' })
    expect(L.stats).toHaveLength(1)
    expect(L.stats[0]).toHaveLength(3)
    expect(L.notes).toBeNull()
    expect(L.subtitle).toBe(false)
    for (const b of [L.head, L.hero, L.brand, ...L.stats[0]]) expect(inside(b, 1080, 1080)).toBe(true)
    expect(L.hero.y).toBeGreaterThan(L.head.y + L.head.h)
    expect(L.stats[0][0].y).toBeGreaterThan(L.hero.y + L.hero.h)
  })

  it('Story: alles im sicheren Bereich, untereinander ohne Überlappung', () => {
    const L = shareLayout('story', { stats: stats(3), notes: notes(1), subtitle: 'Haken dran.' })
    const boxes = [L.head, L.hero, ...L.stats.flat().slice(0, 1), ...(L.notes ? [L.notes] : []), L.brand]
    for (const b of boxes) {
      expect(b.y).toBeGreaterThanOrEqual(STORY_SAFE.top)
      expect(b.y + b.h).toBeLessThanOrEqual(STORY_SAFE.bottom)
    }
    for (let i = 1; i < boxes.length; i++) expect(boxes[i].y).toBeGreaterThanOrEqual(boxes[i - 1].y + boxes[i - 1].h)
    expect(L.noteCount).toBe(1)
    expect(L.hero.h).toBeGreaterThanOrEqual(HERO_MIN)
  })

  it('Story: fünf Kennzahlen in zwei Reihen, Notizen nur solange die Hauptkarte groß genug bleibt', () => {
    const L = shareLayout('story', { stats: stats(5), notes: notes(3), subtitle: null })
    expect(L.stats.map((r) => r.length)).toEqual([3, 2])
    expect(L.noteCount).toBeLessThan(3)
    expect(L.hero.h).toBeGreaterThanOrEqual(HERO_MIN)
    const few = shareLayout('story', { stats: stats(2), notes: [], subtitle: null })
    expect(few.stats.map((r) => r.length)).toEqual([2])
    expect(few.hero.h).toBeLessThanOrEqual(860)
  })
})

describe('durchsichtiges Bild (Sticker)', () => {
  const card = {
    big: { label: 'Bewegt', value: '12,4', unit: 't' },
    stats: [
      { label: 'Minuten', value: '58' },
      { label: 'Sätze', value: '16' },
      { label: 'Übungen', value: '5' },
      { label: 'Extra', value: '1' },
    ],
  }
  it('große Zahl zuerst mit Einheit, höchstens 4 Spalten', () => {
    expect(stickerStats(card).map((s) => s.value)).toEqual(['12,4 t', '58', '16', '5'])
    expect(stickerStats({ big: { label: 'Tage', value: '12' }, stats: [{ label: 'x', value: ' ' }] })).toEqual([
      { label: 'Tage', value: '12' },
    ])
  })
  it('Zeile darunter: erst die Notiz, sonst die Zeile zur Form', () => {
    expect(stickerNote({ notes: [{ label: 'Rekord', value: 'Bankdrücken 100 kg' }], shapeNote: 'x' })).toBe(
      'Rekord · Bankdrücken 100 kg',
    )
    expect(stickerNote({ notes: [], shapeNote: '8 Wochen in Folge' })).toBe('8 Wochen in Folge')
    expect(stickerNote({ notes: [], shapeNote: null })).toBeNull()
  })
  it('Dateiname', () => {
    expect(shareFilename('Training 2026-12-18', 'durchsichtig')).toBe('training-2026-12-18-durchsichtig.png')
  })
})
