import { describe, expect, it } from 'vitest'
import {
  LEGACY_PROGRAM_ID,
  addAndActivate,
  addDayToProgram,
  dayRhythmLabel,
  defaultPerDay,
  describeProgram,
  doneThisWeek,
  materialize,
  nextTraining,
  normalizePrograms,
  pickDay,
  prefillWeekdays,
  programsPatch,
  removeDayFromProgram,
  resolvePrograms,
  setDayFrequency,
  setWeekday,
  spreadOnWeekdays,
  toFlexible,
  toPerDay,
  setWeekTotal,
  freeWeekday,
  toWeekdays,
  restrictSchedule,
  sanitizeProgram,
  suggestDay,
  uniqueProgramName,
  upsertProgram,
  type Program,
} from './programs'
import { normalizePrefs } from './userPrefs'
import { weeklyGoal, type HistoryEntry, type Schedule } from './schedule'

// 2026-10-05 ist ein Montag
const MON = '2026-10-05'
const WED = '2026-10-07'
const h = (date: string, planId: string | null): HistoryEntry => ({ date, planId })
const day = (id: string, n = 3) => ({ id, exercise_ids: Array.from({ length: n }, (_, i) => `${id}-e${i}`) })

const GK = day('gk')
const OK = day('ok')
const UK = day('uk')
const PLANS = [GK, OK, UK]

describe('normalizePrograms', () => {
  it('kein Array → null (noch nie gespeichert)', () => {
    expect(normalizePrograms(undefined)).toBeNull()
    expect(normalizePrograms({})).toBeNull()
    expect(normalizePrograms([])).toEqual([])
  })
  it('verwirft Kaputtes, doppelte IDs und ergänzt Tage aus dem Rhythmus', () => {
    const r = normalizePrograms([
      { id: 'a', name: '  Push Pull  ', dayIds: ['p1', 5, 'p1'], schedule: { type: 'weekdays', days: ['p2'] } },
      { id: 'a', name: 'doppelt' },
      { name: 'ohne id' },
      null,
      { id: 'b', name: '', dayIds: 'x', schedule: { type: 'unbekannt' } },
    ])
    expect(r).toEqual([
      {
        id: 'a',
        name: 'Push Pull',
        dayIds: ['p1', 'p2'],
        schedule: { type: 'weekdays', days: ['p2', null, null, null, null, null, null] },
      },
      { id: 'b', name: 'Plan', dayIds: [], schedule: null },
    ])
  })
  it('flexibel mit Häufigkeit je Trainingstag: Wochenzahl = Summe', () => {
    const [p] = normalizePrograms([
      { id: 'a', name: 'X', dayIds: ['ok'], schedule: { type: 'flexible', perWeek: 5, perDay: { ok: 2, uk: 9 } } },
    ])!
    expect(p.schedule).toEqual({ type: 'flexible', perWeek: 7, perDay: { ok: 2, uk: 7 } })
    expect(p.dayIds).toEqual(['ok', 'uk'])
  })
  it('normalizePrefs: alte Caches ohne neue Felder stürzen nicht ab', () => {
    const p = normalizePrefs({ schedule: { type: 'flexible', perWeek: 3 } })
    expect(p.programs).toBeNull()
    expect(p.activeProgramId).toBeNull()
    expect(normalizePrefs({ programs: 'kaputt', activeProgramId: 42 }).programs).toBeNull()
  })
})

describe('Übergang für Bestandsnutzer', () => {
  const schedule: Schedule = { type: 'flexible', perWeek: 3 }
  it('ohne gespeicherte Pläne: „Mein Plan“ aus allen Trainingstagen + bisherigem Rhythmus', () => {
    const st = resolvePrograms({ programs: null, activeProgramId: null, schedule }, PLANS)
    expect(st.derived).toBe(true)
    expect(st.programs).toHaveLength(1)
    expect(st.active).toEqual({ id: LEGACY_PROGRAM_ID, name: 'Mein Plan', dayIds: ['gk', 'ok', 'uk'], schedule })
  })
  it('Verhalten bleibt gleich: Vorschlag = am längsten nicht dran (wie bisher)', () => {
    const st = resolvePrograms({ programs: null, activeProgramId: null, schedule }, PLANS)
    const lastDone = new Map([
      ['gk', '2026-08-01'],
      ['ok', '2026-10-03'],
      ['uk', '2026-10-01'],
    ])
    const days = st.active!.dayIds.map((id) => PLANS.find((p) => p.id === id)!)
    expect(suggestDay({ days, schedule: st.active!.schedule, history: [], lastDone, day: MON })?.id).toBe('gk')
  })
  it('gelöschte Trainingstage fallen aus dem abgeleiteten Rhythmus', () => {
    const st = resolvePrograms(
      { programs: null, activeProgramId: null, schedule: { type: 'weekdays', days: ['gk', 'weg', null] } },
      PLANS,
    )
    expect(st.active!.schedule).toEqual({ type: 'weekdays', days: ['gk', null, null, null, null, null, null] })
  })
  it('neue Nutzer ohne Trainingstage: kein Plan', () => {
    const st = resolvePrograms({ programs: null, activeProgramId: null, schedule: null }, [])
    expect(st).toEqual({ programs: [], active: null, derived: true })
    expect(materialize(st)).toEqual([])
  })
  it('Trainingstage laden noch: abgeleiteter Rhythmus ist trotzdem da', () => {
    const st = resolvePrograms(
      { programs: null, activeProgramId: null, schedule: { type: 'weekdays', days: ['gk'] } },
      undefined,
    )
    expect(st.active?.schedule?.type).toBe('weekdays')
    expect(st.active?.dayIds).toEqual(['gk'])
  })
  it('erstes Speichern übernimmt „Mein Plan“ mit fester ID – zweimal ergibt nichts doppelt', () => {
    const prefs = { programs: null, activeProgramId: null, schedule }
    const p: Program = { id: 'neu', name: 'Oberkörper', dayIds: ['ok'], schedule: null }
    const once = addAndActivate(prefs, PLANS, p)
    expect(once.programs.map((x) => x.id)).toEqual([LEGACY_PROGRAM_ID, 'neu'])
    expect(once.activeProgramId).toBe('neu')
    // anderes Gerät (noch abgeleitet) speichert auch → wieder genau ein „Mein Plan“
    const other = materialize(resolvePrograms(prefs, PLANS))
    expect(other.map((x) => x.id)).toEqual([LEGACY_PROGRAM_ID])
    // auf dem gespeicherten Stand: kein zweiter „Mein Plan“
    const again = materialize(resolvePrograms(once, PLANS))
    expect(again.filter((x) => x.id === LEGACY_PROGRAM_ID)).toHaveLength(1)
  })
})

describe('Pläne mit gespeichertem Stand', () => {
  const programs: Program[] = [
    { id: 'all', name: 'Mein Plan', dayIds: ['gk', 'ok'], schedule: { type: 'flexible', perWeek: 3 } },
    {
      id: 'upper',
      name: 'Oberkörper',
      dayIds: ['ok', 'uk'],
      schedule: { type: 'flexible', perWeek: 3, perDay: { ok: 2, uk: 1 } },
    },
  ]
  it('genau ein Plan ist aktiv (unbekannte ID → der erste)', () => {
    expect(resolvePrograms({ programs, activeProgramId: 'upper', schedule: null }, PLANS).active?.id).toBe('upper')
    expect(resolvePrograms({ programs, activeProgramId: 'weg', schedule: null }, PLANS).active?.id).toBe('all')
    expect(resolvePrograms({ programs: [], activeProgramId: 'x', schedule: null }, PLANS).active).toBeNull()
  })
  it('gelöschter Trainingstag fällt aus Tagen, Häufigkeiten und Wochenziel', () => {
    const st = resolvePrograms({ programs, activeProgramId: 'upper', schedule: null }, [GK, OK])
    expect(st.active).toEqual({
      id: 'upper',
      name: 'Oberkörper',
      dayIds: ['ok'],
      schedule: { type: 'flexible', perWeek: 2, perDay: { ok: 2 } },
    })
    expect(weeklyGoal(st.active!.schedule)).toBe(2)
  })
  it('alle Trainingstage gelöscht: Wochenzahl bleibt', () => {
    const p = sanitizeProgram(programs[1], new Set())
    expect(p.dayIds).toEqual([])
    expect(p.schedule).toEqual({ type: 'flexible', perWeek: 3 })
  })
  it('Wechsel des aktiven Plans spiegelt dessen Rhythmus in `schedule`', () => {
    const patch = programsPatch(programs, 'upper')
    expect(patch.activeProgramId).toBe('upper')
    expect(patch.schedule).toEqual(programs[1].schedule)
    const back = programsPatch(programs, 'all')
    expect(back.schedule).toEqual({ type: 'flexible', perWeek: 3 })
    // aktiver Plan gelöscht → der erste übrige wird aktiv
    expect(programsPatch([programs[0]], null).activeProgramId).toBe('all')
    expect(programsPatch([], null)).toEqual({ programs: [], activeProgramId: null, schedule: null })
  })
  it('Wechsel: pausierte Trainingstage werden nicht mehr vorgeschlagen', () => {
    const lastDone = new Map([
      ['gk', '2026-06-01'],
      ['ok', '2026-10-03'],
      ['uk', '2026-10-02'],
    ])
    const pickFor = (activeProgramId: string) => {
      const st = resolvePrograms({ programs, activeProgramId, schedule: null }, PLANS)
      const days = st.active!.dayIds.map((id) => PLANS.find((p) => p.id === id)!)
      return pickDay({ days, schedule: st.active!.schedule, history: [], lastDone, day: MON }).planId
    }
    expect(pickFor('all')).toBe('gk')
    expect(pickFor('upper')).toBe('ok')
  })
  it('Trainingstag darf in mehreren Plänen vorkommen', () => {
    const st = resolvePrograms({ programs, activeProgramId: 'all', schedule: null }, PLANS)
    expect(st.programs.filter((p) => p.dayIds.includes('ok'))).toHaveLength(2)
  })
  it('upsertProgram ersetzt bzw. hängt an', () => {
    const changed = { ...programs[0], name: 'Alt' }
    expect(upsertProgram(programs, changed).map((p) => p.name)).toEqual(['Alt', 'Oberkörper'])
    expect(upsertProgram(programs, { ...changed, id: 'x' })).toHaveLength(3)
  })
})

describe('flexibler Vorschlag mit Häufigkeiten', () => {
  const schedule: Schedule = { type: 'flexible', perWeek: 3, perDay: { ok: 2, uk: 1 } }
  const days = [OK, UK]
  const lastDone = new Map<string, string | null>([
    ['ok', '2026-10-03'],
    ['uk', '2026-09-20'],
  ])
  it('größtes offenes Wochen-Soll gewinnt', () => {
    // Woche frisch: OK 2 offen, UK 1 offen → OK (obwohl UK länger her ist)
    expect(suggestDay({ days, schedule, history: [], lastDone, day: MON })?.id).toBe('ok')
  })
  it('nach einem OK diese Woche: Gleichstand → der länger nicht gemachte', () => {
    const history = [h(MON, 'ok')]
    expect(doneThisWeek(history, WED).get('ok')).toBe(1)
    expect(suggestDay({ days, schedule, history, lastDone, day: WED })?.id).toBe('uk')
  })
  it('Trainings der Vorwoche zählen nicht', () => {
    const history = [h('2026-10-04', 'ok'), h('2026-10-03', 'ok')]
    expect(doneThisWeek(history, MON).size).toBe(0)
    expect(suggestDay({ days, schedule, history, lastDone, day: MON })?.id).toBe('ok')
  })
  it('heutiges Training zählt erst ab morgen', () => {
    expect(doneThisWeek([h(WED, 'ok')], WED).size).toBe(0)
  })
  it('Wochensoll erfüllt: trotzdem ein Vorschlag (der länger nicht gemachte)', () => {
    const history = [h(MON, 'ok'), h('2026-10-06', 'ok'), h(WED, 'uk')]
    expect(suggestDay({ days, schedule, history, lastDone, day: '2026-10-09' })?.id).toBe('uk')
  })
  it('Tage ohne Übungen nur, wenn es nichts anderes gibt', () => {
    const empty = { id: 'leer', exercise_ids: [] }
    expect(suggestDay({ days: [empty, UK], schedule: null, history: [], lastDone: new Map(), day: MON })?.id).toBe('uk')
    expect(suggestDay({ days: [empty], schedule: null, history: [], lastDone: new Map(), day: MON })?.id).toBe('leer')
    expect(suggestDay({ days: [], schedule: null, history: [], lastDone: new Map(), day: MON })).toBeNull()
  })
  it('nie trainiert kommt vor lange her', () => {
    const ld = new Map<string, string | null>([['ok', '2026-01-01']])
    expect(suggestDay({ days, schedule: null, history: [], lastDone: ld, day: MON })?.id).toBe('uk')
  })
  it('defaultPerDay verteilt die Wochenzahl', () => {
    expect(defaultPerDay(['ok', 'uk'], 3)).toEqual({ ok: 2, uk: 1 })
    expect(defaultPerDay(['a', 'b', 'c'], 2)).toEqual({ a: 1, b: 1, c: 1 })
    expect(defaultPerDay([], 3)).toEqual({})
  })
})

describe('pickDay / nextTraining', () => {
  const weekdays: Schedule = { type: 'weekdays', days: ['ok', null, 'uk', null, null, null, null] }
  it('feste Wochentage: Plan laut Rhythmus, sonst Ruhetag mit Vorschlag', () => {
    expect(pickDay({ days: [OK, UK], schedule: weekdays, history: [], lastDone: new Map(), day: MON })).toEqual({
      planId: 'ok',
      fromRhythm: true,
      rest: false,
    })
    const tue = pickDay({ days: [OK, UK], schedule: weekdays, history: [], lastDone: new Map(), day: '2026-10-06' })
    expect(tue.rest).toBe(true)
    expect(tue.fromRhythm).toBe(false)
  })
  it('nächstes Training: heute schon trainiert → ab morgen', () => {
    const base = { days: [OK, UK], schedule: weekdays, history: [h(MON, 'ok')], lastDone: new Map(), today: MON }
    expect(nextTraining({ ...base, trainedToday: false })).toEqual({ planId: 'ok', offset: 0 })
    expect(nextTraining({ ...base, trainedToday: true })).toEqual({ planId: 'uk', offset: 2 })
  })
  it('flexibel: nächstes Training nach Häufigkeiten', () => {
    const schedule: Schedule = { type: 'flexible', perWeek: 3, perDay: { ok: 1, uk: 1 } }
    const r = nextTraining({
      days: [OK, UK],
      schedule,
      history: [h(MON, 'ok')],
      lastDone: new Map([['ok', MON]]),
      today: MON,
      trainedToday: true,
    })
    expect(r).toEqual({ planId: 'uk', offset: 1 })
  })
})

describe('Bearbeiten & Texte', () => {
  it('Trainingstag hinzufügen: flexibel 1× pro Woche', () => {
    const p: Program = {
      id: 'a',
      name: 'A',
      dayIds: ['ok'],
      schedule: { type: 'flexible', perWeek: 2, perDay: { ok: 2 } },
    }
    expect(addDayToProgram(p, 'uk')).toEqual({
      ...p,
      dayIds: ['ok', 'uk'],
      schedule: { type: 'flexible', perWeek: 3, perDay: { ok: 2, uk: 1 } },
    })
    expect(addDayToProgram(p, 'ok')).toBe(p)
  })
  it('Trainingstag hinzufügen: nur Wochenzahl bleibt unverändert', () => {
    const p: Program = { id: 'a', name: 'A', dayIds: ['ok'], schedule: { type: 'flexible', perWeek: 3 } }
    expect(addDayToProgram(p, 'uk')).toEqual({ ...p, dayIds: ['ok', 'uk'] })
  })
  it('Trainingstag hinzufügen: feste Tage → freier Tag mit Abstand, volle Woche bleibt', () => {
    expect(freeWeekday(['a', null, 'b', null, 'a', null, null])).toBe(5)
    expect(freeWeekday(['a', null, null, 'b', null, null, null])).toBe(5)
    expect(freeWeekday(Array(7).fill('a'))).toBeNull()
    const p: Program = {
      id: 'a',
      name: 'A',
      dayIds: ['ok'],
      schedule: { type: 'weekdays', days: ['ok', null, null, null, null, null, null] },
    }
    expect(addDayToProgram(p, 'uk').schedule).toEqual({
      type: 'weekdays',
      days: ['ok', null, null, 'uk', null, null, null],
    })
    const full: Program = { ...p, schedule: { type: 'weekdays', days: Array(7).fill('ok') } }
    expect(addDayToProgram(full, 'uk')).toEqual({ ...full, dayIds: ['ok', 'uk'] })
  })
  it('Trainingstag hinzufügen: Reihenfolge → ans Ende vor die Ruhe, Stand zieht mit', () => {
    const p: Program = {
      id: 'a',
      name: 'A',
      dayIds: ['ok', 'uk'],
      schedule: { type: 'rotation', steps: ['ok', 'uk', null], anchor: { stepIndex: 2, date: MON } },
    }
    expect(addDayToProgram(p, 'gk').schedule).toEqual({
      type: 'rotation',
      steps: ['ok', 'uk', 'gk', null],
      anchor: { stepIndex: 3, date: MON },
    })
  })
  it('restrictSchedule: abgewählte Tage fallen aus dem Rhythmus', () => {
    expect(restrictSchedule({ type: 'rotation', steps: ['ok', 'uk', null] }, ['ok'])).toEqual({
      type: 'rotation',
      steps: ['ok', null],
      anchor: null,
    })
  })
  it('feste Tage vorbelegen: nach Häufigkeit abwechselnd, gut verteilt', () => {
    expect(prefillWeekdays(['ok', 'uk'], { ok: 2, uk: 1 }, 3)).toEqual(['ok', null, 'uk', null, 'ok', null, null])
    expect(prefillWeekdays(['gk'], {}, 2)).toEqual(['gk', null, null, 'gk', null, null, null])
    expect(prefillWeekdays([], {}, 3).every((d) => d === null)).toBe(true)
  })
  it('eindeutige Namen', () => {
    expect(uniqueProgramName('Ganzkörper 3×', ['ganzkörper 3×'])).toBe('Ganzkörper 3× (2)')
    expect(uniqueProgramName('  ', [])).toBe('Plan')
    expect(uniqueProgramName('Neu', ['Alt'])).toBe('Neu')
  })
  it('Beschreibungen', () => {
    expect(describeProgram(null)).toBe('Ohne festen Rhythmus')
    expect(describeProgram({ id: 'a', name: 'A', dayIds: [], schedule: { type: 'flexible', perWeek: 3 } })).toBe(
      'Flexibel · 3× pro Woche',
    )
    const wd: Schedule = { type: 'weekdays', days: ['ok', null, null, 'ok', 'uk', null, null] }
    expect(dayRhythmLabel(wd, 'ok')).toBe('Mo · Do')
    expect(dayRhythmLabel(wd, 'gk')).toBeNull()
    expect(dayRhythmLabel({ type: 'rotation', steps: ['ok', 'uk', 'ok'] }, 'ok')).toBe('Schritt 1, 3')
    expect(dayRhythmLabel({ type: 'flexible', perWeek: 2, perDay: { ok: 2 } }, 'ok')).toBe('2× pro Woche')
  })
})

describe('Trainingstag aus dem Plan nehmen', () => {
  it('fällt auch aus dem Rhythmus, der Rest bleibt', () => {
    const p: Program = {
      id: 'x',
      name: 'X',
      dayIds: ['a', 'b'],
      schedule: { type: 'flexible', perWeek: 3, perDay: { a: 2, b: 1 } },
    }
    const r = removeDayFromProgram(p, 'b')
    expect(r.dayIds).toEqual(['a'])
    expect(r.schedule).toEqual({ type: 'flexible', perWeek: 2, perDay: { a: 2 } })
  })
})

describe('Woche direkt ändern', () => {
  const p: Program = {
    id: 'x',
    name: 'X',
    dayIds: ['o', 'u'],
    schedule: { type: 'flexible', perWeek: 3, perDay: { o: 2, u: 1 } },
  }
  it('flexibel → feste Tage → zurück behält die Wochenzahl, ohne Soll je Training', () => {
    const w = toWeekdays(p)
    expect(w.schedule).toEqual({ type: 'weekdays', days: ['o', null, 'u', null, 'o', null, null] })
    expect(toFlexible(w).schedule).toEqual({ type: 'flexible', perWeek: 3 })
    expect(toPerDay(toFlexible(w)).schedule).toEqual(p.schedule)
    expect(setWeekTotal(p, 9).schedule).toEqual({ type: 'flexible', perWeek: 7 })
    expect(setWeekday(w, 4, null).schedule).toEqual({
      type: 'weekdays',
      days: ['o', null, 'u', null, null, null, null],
    })
  })
  it('ohne Rhythmus: so oft, wie es Trainingstage gibt', () => {
    expect(weeklyGoal(toWeekdays({ ...p, schedule: null }).schedule)).toBe(2)
  })
  it('Häufigkeit: zusammen höchstens 7', () => {
    expect(setDayFrequency(p, 'u', 9).schedule).toMatchObject({ perWeek: 7, perDay: { o: 2, u: 5 } })
    expect(setDayFrequency({ ...p, schedule: { type: 'flexible', perWeek: 3 } }, 'u', 2).schedule).toMatchObject({
      perWeek: 4,
      perDay: { o: 2, u: 2 },
    })
  })
  it('Wechsel auf angetippte Tage', () => {
    expect(spreadOnWeekdays([true, false, true, false, true], ['o', 'u'])).toEqual([
      'o',
      null,
      'u',
      null,
      'o',
      null,
      null,
    ])
  })
})
