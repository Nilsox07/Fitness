import { describe, expect, it } from 'vitest'
import type { SetType, SetWithDate } from '../types'
import {
  balanceStats,
  estimate1RM,
  frequencyStats,
  isoWeekKey,
  lastTrainedPerMuscle,
  muscleVolume,
  onlyWorking,
  personalRecords,
  progressionSuggestion,
  isPerformed,
  sessionDates,
  summarizeSessions,
  totalVolume,
  weeklyMuscleSets,
  weeklyVolume,
  isTimedSet,
} from './analytics'
import type { Exercise } from '../types'

let counter = 0
function mkSet(
  date: string,
  reps: number,
  weight: number,
  set_number = 1,
  set_type: SetType = 'working',
  to_failure = false,
): SetWithDate {
  counter += 1
  return {
    id: `s${counter}`,
    user_id: 'u1',
    workout_id: `w-${date}`,
    exercise_id: 'e1',
    set_number,
    reps,
    weight,
    reps_right: null,
    weight_right: null,
    set_type,
    to_failure,
    created_at: `${date}T10:00:00Z`,
    date,
  }
}

function mkEx(
  id: string,
  muscle_group: Exercise['muscle_group'],
  secondary: Exercise['muscle_group'][] = [],
): Pick<Exercise, 'id' | 'muscle_group' | 'secondary_muscles'> {
  return { id, muscle_group, secondary_muscles: secondary }
}
function withEx(set: SetWithDate, exercise_id: string): SetWithDate {
  return { ...set, exercise_id }
}

describe('muscleVolume (Sekundär-Anteil)', () => {
  it('verteilt Volumen primär voll, sekundär halb', () => {
    const exs = [mkEx('row', 'Rücken', ['Schultern', 'Bizeps'])]
    const sets = [withEx(mkSet('2026-09-01', 10, 50), 'row')] // Volumen 500
    const mv = muscleVolume(sets, exs)
    const byMuscle = Object.fromEntries(mv.map((m) => [m.muscle, m.value]))
    expect(byMuscle['Rücken']).toBe(500)
    expect(byMuscle['Schultern']).toBe(250)
    expect(byMuscle['Bizeps']).toBe(250)
  })
})

describe('weeklyMuscleSets (Ampel)', () => {
  it('zählt effektive Sätze und markiert zu wenig', () => {
    const today = new Date('2026-09-03T12:00:00Z')
    const exs = [mkEx('lat', 'Rücken', ['Bizeps'])]
    const sets = [withEx(mkSet('2026-09-01', 8, 50, 1), 'lat'), withEx(mkSet('2026-09-02', 8, 50, 1), 'lat')]
    const res = weeklyMuscleSets(sets, exs, today)
    const back = res.find((r) => r.muscle === 'Rücken')!
    expect(back.sets).toBe(2) // 2 Arbeitssätze primär
    expect(back.status).toBe('low')
    const bi = res.find((r) => r.muscle === 'Bizeps')!
    expect(bi.sets).toBe(1) // 2 × 0,5 sekundär
  })
})

describe('balanceStats', () => {
  it('summiert Volumen nach Bewegungsmuster', () => {
    const exs = [mkEx('bench', 'Brust'), mkEx('row', 'Rücken')]
    const sets = [
      withEx(mkSet('2026-09-01', 10, 50), 'bench'), // push 500
      withEx(mkSet('2026-09-01', 10, 40), 'row'), // pull 400
    ]
    const b = balanceStats(sets, exs)
    expect(b.push).toBe(500)
    expect(b.pull).toBe(400)
    expect(b.upper).toBe(900)
    expect(b.lower).toBe(0)
  })
})

describe('lastTrainedPerMuscle', () => {
  it('findet das jüngste Datum je Muskel und Tage-Abstand', () => {
    const today = new Date('2026-09-10T12:00:00Z')
    const exs = [mkEx('row', 'Rücken', ['Schultern'])]
    const sets = [withEx(mkSet('2026-09-05', 10, 50), 'row')]
    const rec = lastTrainedPerMuscle(sets, exs, today)
    const back = rec.find((r) => r.muscle === 'Rücken')!
    expect(back.lastDate).toBe('2026-09-05')
    expect(back.daysAgo).toBe(5)
    expect(rec.some((r) => r.muscle === 'Schultern')).toBe(true)
  })
})

describe('estimate1RM (Epley)', () => {
  it('gibt das Gewicht bei 1 Wdh zurück', () => {
    expect(estimate1RM(100, 1)).toBe(100)
  })
  it('berechnet 1RM nach Epley für mehrere Wdh', () => {
    // 100 * (1 + 10/30) = 133.33
    expect(estimate1RM(100, 10)).toBeCloseTo(133.33, 1)
  })
  it('ist 0 bei 0 Wdh oder 0 Gewicht', () => {
    expect(estimate1RM(100, 0)).toBe(0)
    expect(estimate1RM(0, 5)).toBe(0)
  })
})

describe('Volumen', () => {
  it('summiert Wdh × Gewicht', () => {
    expect(
      totalVolume([
        { reps: 10, weight: 50 },
        { reps: 8, weight: 60 },
      ]),
    ).toBe(980)
  })
  it('zählt bei einseitigen Sätzen beide Seiten', () => {
    expect(totalVolume([{ reps: 8, weight: 40, reps_right: 8, weight_right: 40 }])).toBe(640)
  })
})

describe('summarizeSessions', () => {
  it('gruppiert nach Datum, sortiert aufsteigend, ermittelt Top-Werte', () => {
    const sets = [mkSet('2026-01-10', 10, 50, 1), mkSet('2026-01-10', 8, 55, 2), mkSet('2026-01-03', 12, 40, 1)]
    const sessions = summarizeSessions(sets)
    expect(sessions.map((s) => s.date)).toEqual(['2026-01-03', '2026-01-10'])
    const last = sessions[1]
    expect(last.topWeight).toBe(55)
    expect(last.volume).toBe(10 * 50 + 8 * 55)
  })
})

describe('personalRecords', () => {
  it('findet Max-Gewicht, Max-Wdh und bestes 1RM', () => {
    const sets = [mkSet('2026-01-01', 5, 100), mkSet('2026-01-08', 12, 80)]
    const pr = personalRecords(sets)
    expect(pr.maxWeight).toBe(100)
    expect(pr.maxReps).toBe(12)
    // 80 * (1 + 12/30) = 112 vs 100 * (1 + 5/30) = 116.67 -> 116.7
    expect(pr.maxEstimated1RM).toBeCloseTo(116.7, 1)
  })
})

describe('weeklyVolume & isoWeekKey', () => {
  it('aggregiert Volumen pro ISO-Woche', () => {
    const sets = [mkSet('2026-01-05', 10, 50), mkSet('2026-01-06', 10, 50)]
    const wv = weeklyVolume(sets)
    expect(wv).toHaveLength(1)
    expect(wv[0].volume).toBe(1000)
    expect(wv[0].week).toBe(isoWeekKey('2026-01-05'))
  })
})

describe('frequencyStats', () => {
  it('zählt Sessions und aktuelle Wochen-Streak', () => {
    const today = new Date('2026-01-15T12:00:00Z')
    const dates = ['2026-01-14', '2026-01-07', '2025-12-31']
    const stats = frequencyStats(dates, today)
    expect(stats.totalSessions).toBe(3)
    expect(stats.weekStreak).toBe(3)
  })
  it('ist leer ohne Daten', () => {
    expect(frequencyStats([]).totalSessions).toBe(0)
  })
  it('Montag ohne Training: Serie der Vorwochen bleibt stehen', () => {
    const monday = new Date('2026-01-19T08:00:00')
    const dates = ['2026-01-14', '2026-01-07', '2025-12-31']
    expect(frequencyStats(dates, monday).weekStreak).toBe(3)
    // eine ganze Woche ausgelassen → vorbei
    expect(frequencyStats(['2026-01-07'], monday).weekStreak).toBe(0)
  })
})

describe('Satz-Typen', () => {
  it('onlyWorking filtert Aufwärm- und Dropsätze heraus', () => {
    const sets = [
      mkSet('2026-01-10', 10, 40, 1, 'warmup'),
      mkSet('2026-01-10', 5, 80, 2, 'working'),
      mkSet('2026-01-10', 12, 55, 3, 'drop'),
    ]
    expect(onlyWorking(sets)).toHaveLength(1)
    expect(onlyWorking(sets)[0].weight).toBe(80)
  })

  it('PRs ignorieren Aufwärm-/Dropsätze (nur Arbeitssatz zählt)', () => {
    const sets = [
      mkSet('2026-01-10', 10, 40, 1, 'warmup'),
      mkSet('2026-01-10', 5, 80, 2, 'working'),
      mkSet('2026-01-10', 20, 60, 3, 'drop'),
    ]
    const pr = personalRecords(sets)
    expect(pr.maxWeight).toBe(80) // nicht das leichtere Aufwärm-/Dropgewicht
    expect(pr.maxReps).toBe(5) // nicht die 20 Drop-Wdh
  })

  it('progressionSuggestion bewertet nur den Arbeitssatz', () => {
    const ex = { target_rep_min: 8, target_rep_max: 12, increment: 2.5 }
    const sets = [
      mkSet('2026-01-10', 12, 30, 1, 'warmup'), // leicht, 12 Wdh
      mkSet('2026-01-10', 9, 60, 2, 'working'), // echter Arbeitssatz, im Bereich
      mkSet('2026-01-10', 15, 45, 3, 'drop'),
    ]
    const s = progressionSuggestion(ex, sets)
    expect(s.action).toBe('hold')
    expect(s.suggestedWeight).toBe(60)
  })
})

describe('progressionSuggestion (Double Progression)', () => {
  const ex = { target_rep_min: 8, target_rep_max: 12, increment: 2.5 }

  it('empfiehlt Steigerung, wenn alle Sätze das obere Ziel erreichen', () => {
    const sets = [mkSet('2026-01-10', 12, 50, 1), mkSet('2026-01-10', 12, 50, 2), mkSet('2026-01-10', 12, 50, 3)]
    const s = progressionSuggestion(ex, sets)
    expect(s.action).toBe('increase')
    expect(s.suggestedWeight).toBe(52.5)
  })

  it('empfiehlt mehrere Stufen zu überspringen, wenn man klar über dem Ziel liegt', () => {
    const ex48 = { target_rep_min: 4, target_rep_max: 8, increment: 2.5 }
    const sets = [mkSet('2026-01-10', 14, 50, 1, 'working', true)] // 14 Wdh, Ziel 8
    const s = progressionSuggestion(ex48, sets)
    expect(s.action).toBe('increase')
    expect(s.suggestedWeight).toBeGreaterThan(52.5) // mehr als eine Stufe
    expect(s.reason).toContain('Überspring')
  })

  it('empfiehlt Halten innerhalb des Bereichs', () => {
    const sets = [mkSet('2026-01-10', 10, 50, 1), mkSet('2026-01-10', 9, 50, 2)]
    const s = progressionSuggestion(ex, sets)
    expect(s.action).toBe('hold')
    expect(s.suggestedWeight).toBe(50)
  })

  it('Plateau im Wdh.-Bereich: Gewicht halten statt zurücksetzen', () => {
    const sets = ['01', '08', '15', '22', '29'].map((d) => mkSet(`2026-01-${d}`, 9, 50, 1))
    const s = progressionSuggestion(ex, sets)
    expect(s.action).toBe('hold')
    expect(s.suggestedWeight).toBe(50)
    expect(s.reason).toContain('Wochen gleich')
  })

  it('Deload nur bei echtem Rücksetzer (Leistung sinkt 2× in Folge)', () => {
    const sets = [mkSet('2026-01-01', 10, 50, 1), mkSet('2026-01-08', 9, 50, 1), mkSet('2026-01-15', 7, 50, 1)]
    const s = progressionSuggestion(ex, sets)
    expect(s.action).toBe('deload')
    expect(s.suggestedWeight).toBe(45)
  })

  it('weniger Wdh. wegen Vorermüdung sind kein Rücksetzer', () => {
    const sets = [mkSet('2026-01-01', 10, 50, 1), mkSet('2026-01-08', 9, 50, 1), mkSet('2026-01-15', 8, 50, 1)]
    // an den späteren Tagen kam die Übung nach 6 bzw. 10 Sätzen für denselben Muskel
    const fatigue = new Map([
      ['2026-01-01', 0],
      ['2026-01-08', 6],
      ['2026-01-15', 10],
    ])
    expect(progressionSuggestion(ex, sets).action).toBe('deload')
    expect(progressionSuggestion(ex, sets, { fatigue }).action).toBe('hold')
  })

  it('heute vorbelastet → Startgewicht etwas niedriger, mit Hinweis', () => {
    const sets = [mkSet('2026-01-10', 10, 50, 1)]
    const fatigue = new Map([['2026-01-10', 0]])
    const s = progressionSuggestion(ex, sets, { fatigue, todayFatigue: 8 })
    expect(s.suggestedWeight).toBeLessThan(50)
    expect(s.reason).toContain('davor')
    // kaum Unterschied → nichts ändern
    expect(progressionSuggestion(ex, sets, { fatigue, todayFatigue: 1 }).suggestedWeight).toBe(50)
    // 3 Sätze Rudern vor dem Latzug (gleicher Muskel) reichen jetzt für eine Anpassung
    expect(progressionSuggestion(ex, sets, { fatigue, todayFatigue: 3 }).suggestedWeight).toBeLessThan(50)
  })

  it('kein Deload, wenn die Wdh. beim gleichen Gewicht steigen (Double Progression)', () => {
    const sets = [
      mkSet('2026-01-01', 8, 50, 1),
      mkSet('2026-01-08', 9, 50, 1),
      mkSet('2026-01-15', 10, 50, 1),
      mkSet('2026-01-22', 11, 50, 1),
    ]
    expect(progressionSuggestion(ex, sets).action).toBe('hold')
  })

  it('kein Deload nach nur 3 Sessions oder in kurzer Zeit', () => {
    const three = [mkSet('2026-01-01', 9, 50, 1), mkSet('2026-01-08', 9, 50, 1), mkSet('2026-01-15', 9, 50, 1)]
    expect(progressionSuggestion(ex, three).action).toBe('hold')
    const fast = [
      mkSet('2026-01-01', 9, 50, 1),
      mkSet('2026-01-03', 9, 50, 1),
      mkSet('2026-01-05', 9, 50, 1),
      mkSet('2026-01-07', 9, 50, 1),
    ]
    expect(progressionSuggestion(ex, fast).action).toBe('hold')
  })

  it('gibt Start-Hinweis ohne Daten', () => {
    expect(progressionSuggestion(ex, []).action).toBe('start')
  })

  it('weist im Bereich auf Reserve hin, wenn NICHT bis Versagen', () => {
    const sets = [mkSet('2026-01-10', 9, 50, 1, 'working', false)]
    const s = progressionSuggestion(ex, sets)
    expect(s.action).toBe('hold')
    expect(s.reason).toContain('Reserve')
  })

  it('erkennt "bis Versagen" im Bereich (kein Reserve-Hinweis)', () => {
    const sets = [mkSet('2026-01-10', 9, 50, 1, 'working', true)]
    const s = progressionSuggestion(ex, sets)
    expect(s.action).toBe('hold')
    expect(s.reason).not.toContain('Reserve')
  })
})

describe('Nicht ausgefüllte Sätze (0 Wdh)', () => {
  it('isPerformed erkennt ausgeführte Sätze (auch nur rechte Seite)', () => {
    expect(isPerformed({ reps: 0, reps_right: null })).toBe(false)
    expect(isPerformed({ reps: 0, reps_right: 0 })).toBe(false)
    expect(isPerformed({ reps: 8 })).toBe(true)
    expect(isPerformed({ reps: 0, reps_right: 6 })).toBe(true)
  })

  it('zählen nicht als Session, Arbeitssatz oder Rekord', () => {
    const sets = [
      mkSet('2026-01-10', 8, 60),
      mkSet('2026-01-12', 0, 100), // Vorlage, nie ausgefüllt
    ]
    expect(sessionDates(sets)).toEqual(['2026-01-10'])
    expect(onlyWorking(sets)).toHaveLength(1)
    expect(summarizeSessions(sets).map((s) => s.date)).toEqual(['2026-01-10'])
    expect(personalRecords(sets).maxWeight).toBe(60)
  })

  it('Tipp ignoriert eine abgebrochene Session mit leeren Sätzen', () => {
    const ex = { target_rep_min: 8, target_rep_max: 12, increment: 2.5 }
    const sets = [mkSet('2026-01-10', 12, 60, 1), mkSet('2026-01-10', 12, 60, 2), mkSet('2026-01-14', 0, 62.5, 1)]
    const s = progressionSuggestion(ex, sets)
    expect(s.action).toBe('increase')
  })
})

describe('Einseitige Rekorde', () => {
  it('personalRecords nimmt die stärkere Seite', () => {
    const set = { ...mkSet('2026-02-01', 5, 20), reps_right: 10, weight_right: 22 }
    const pr = personalRecords([set])
    expect(pr.maxWeight).toBe(22)
    expect(pr.maxReps).toBe(10)
    expect(pr.maxEstimated1RM).toBeCloseTo(estimate1RM(22, 10), 1)
  })
})

describe('Vorschlag auf echten Maschinen-Stufen', () => {
  // Bizeps-Maschine: Stufen 9, 18, 27, 36, 45, 54, 59, 63 – 56,5 gibt es nicht
  const ex = { target_rep_min: 8, target_rep_max: 9, increment: 2.5, weight_steps: '9 18 27 36 45 54 59 63' }
  const last = [mkSet('2026-11-10', 10, 54, 1), mkSet('2026-11-10', 9, 54, 2)]

  it('mehr = nächste Stufe über dem letzten Gewicht, Text und Wert stimmen überein', () => {
    const s = progressionSuggestion(ex, last)
    expect(s.action).toBe('increase')
    expect(s.suggestedWeight).toBe(59)
    expect(s.reason).toContain('59 kg')
    expect(s.reason).not.toContain('56')
    expect(s.reason).toContain('10 + 9 Wdh.')
  })

  it('ohne Stufen bleibt es bei der Steigerung in Schritten – mit Komma im Text', () => {
    const s = progressionSuggestion({ ...ex, weight_steps: null }, last)
    expect(s.suggestedWeight).toBe(56.5)
    expect(s.reason).toContain('56,5 kg')
  })

  it('gleiche Wdh. → „2×10“', () => {
    const s = progressionSuggestion({ ...ex, weight_steps: null }, [
      mkSet('2026-11-10', 10, 54, 1),
      mkSet('2026-11-10', 10, 54, 2),
    ])
    expect(s.reason).toContain('2×10 @ 54 kg')
  })
})

describe('Vorbelastung: kein Widerspruch, keine ganze Stufe für wenig Vorermüdung', () => {
  // Butterfly an der Maschine (Stufen 7 kg), letztes Mal 2×5 @ 95 kg bis Versagen, Ziel 5–8
  const fly = { target_rep_min: 5, target_rep_max: 8, increment: 7, weight_steps: '60 67 74 81 88 95 102' }
  const sets = [mkSet('2026-11-28', 5, 95, 1, 'working', true), mkSet('2026-11-28', 5, 95, 2, 'working', true)]
  const fatigue = new Map([['2026-11-28', 0]])

  it('leichte Vorbelastung → Gewicht bleibt, ein Satz statt „bleib“ + „weniger“', () => {
    const s = progressionSuggestion(fly, sets, { fatigue, todayFatigue: 1.5 })
    expect(s.suggestedWeight).toBe(95)
    expect(s.reason).toMatch(/^Letztes Mal 2×5 @ 95 kg\. Bleib bei 95 kg – der Muskel ist heute leicht vorbelastet/)
    expect(s.reason).not.toContain('starte mit')
  })

  it('deutliche Vorbelastung → eine Stufe runter, ohne „Bleib beim Gewicht“ davor', () => {
    const s = progressionSuggestion(fly, sets, { fatigue, todayFatigue: 4 })
    expect(s.suggestedWeight).toBe(88)
    expect(s.reason).not.toMatch(/Bleib/)
    expect(s.reason).toContain('starte mit ~88 kg statt 95 kg')
  })
})

describe('Vorbelastung beim letzten Mal: Vorschlag nicht nach unten ziehen', () => {
  const ex = { target_rep_min: 8, target_rep_max: 12, increment: 2.5 }
  // früher frisch 3×9 @ 60 kg, letztes Mal nach 8 Sätzen Schrägbank nur 3×9 @ 50 kg
  const sets = [
    mkSet('2026-11-01', 9, 60, 1),
    mkSet('2026-11-08', 9, 60, 1),
    mkSet('2026-11-15', 9, 60, 1),
    mkSet('2026-11-22', 9, 50, 1),
  ]
  const fatigue = new Map([
    ['2026-11-01', 0],
    ['2026-11-08', 0],
    ['2026-11-15', 0],
    ['2026-11-22', 8],
  ])

  it('heute frisch → Startgewicht wieder höher, mit Grund', () => {
    const s = progressionSuggestion(ex, sets, { fatigue, todayFatigue: 0 })
    expect(s.suggestedWeight).toBeGreaterThan(50)
    expect(s.suggestedWeight).toBeLessThanOrEqual(60)
    expect(s.reason).toMatch(/^Letztes Mal 1×9 @ 50 kg\. Da war der Muskel schon vorbelastet \(8 Sätze davor\)/)
    expect(s.reason).toContain(`starte mit ~${s.suggestedWeight} kg statt 50 kg`)
  })

  it('heute genauso vorbelastet → bleibt beim letzten Gewicht', () => {
    expect(progressionSuggestion(ex, sets, { fatigue, todayFatigue: 8 }).suggestedWeight).toBe(50)
  })

  it('Übungsseite (heute unbekannt): übliche Vorbelastung zählt – frisch ist hier normal', () => {
    const s = progressionSuggestion(ex, sets, { fatigue })
    expect(s.suggestedWeight).toBeGreaterThan(50)
    expect(s.reason).toContain('ohne das sind')
  })

  it('Übungsseite: kommt die Übung immer nach derselben Vorbelastung, ändert sich nichts', () => {
    const always = new Map([...fatigue.keys()].map((d) => [d, 8]))
    const plain = progressionSuggestion(ex, sets)
    expect(progressionSuggestion(ex, sets, { fatigue: always })).toEqual(plain)
  })

  it('Übungsseite: heute unbekannt → nie nach unten korrigieren', () => {
    const freshLast = new Map([...fatigue.keys()].map((d) => [d, d === '2026-11-22' ? 0 : 8]))
    expect(progressionSuggestion(ex, sets, { fatigue: freshLast }).suggestedWeight).toBe(50)
  })

  it('kaum Unterschied → Gewicht bleibt, nur der Hinweis kommt dazu', () => {
    const light = new Map([...fatigue.keys()].map((d) => [d, d === '2026-11-22' ? 1.5 : 0]))
    // grobe 5-kg-Schritte: 1,5 Sätze Unterschied reichen nicht für eine Stufe
    const s = progressionSuggestion({ ...ex, increment: 5 }, sets, { fatigue: light, todayFatigue: 0 })
    expect(s.suggestedWeight).toBe(50)
    expect(s.reason).toContain('eher mehr Wdh. drin')
  })

  it('höchstens 4 Stufen über dem letzten Gewicht', () => {
    const heavy = new Map([...fatigue.keys()].map((d) => [d, d === '2026-11-22' ? 20 : 0]))
    const s = progressionSuggestion(ex, sets, { fatigue: heavy, todayFatigue: 0 })
    expect(s.suggestedWeight).toBe(60)
  })

  it('Maschine mit Stufen: nächste passende Stufe', () => {
    const fly = { target_rep_min: 5, target_rep_max: 8, increment: 7, weight_steps: '60 67 74 81 88 95 102' }
    const flySets = [mkSet('2026-11-28', 5, 88, 1, 'working', true), mkSet('2026-11-28', 5, 88, 2, 'working', true)]
    const s = progressionSuggestion(fly, flySets, { fatigue: new Map([['2026-11-28', 8]]), todayFatigue: 0 })
    expect([95, 102]).toContain(s.suggestedWeight)
    expect(s.reason).toContain(`starte mit ~${s.suggestedWeight} kg statt 88 kg`)
  })
})

describe('Zeit-Sätze (Home-Workout)', () => {
  it('zählen als Training, aber nicht für Kraft-Werte', () => {
    const timed = { ...mkSet('2026-12-01', 0, 0), duration_s: 40 }
    expect(isPerformed(timed)).toBe(true)
    expect(isTimedSet(timed)).toBe(true)
    expect(onlyWorking([timed, mkSet('2026-12-01', 8, 50)])).toHaveLength(1)
  })
})
