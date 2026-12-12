import { describe, expect, it } from 'vitest'
import { deflateRawSync } from 'node:zlib'
import { readTable } from './csv'
import { decodeText } from './decode'
import { detectSource, parseTable, parseWithColumns, readImportFile } from './detect'
import { columnsComplete, guessColumns } from './generic'
import { parseStrong } from './strong'
import { parseHevy } from './hevy'
import { parseFitNotes } from './fitnotes'
import { parseCronometer, parseCronometerBiometrics, parseMfp } from './nutrition'
import {
  chunk,
  emptyLast,
  lastImportText,
  previewHero,
  rangeText,
  summarize,
  summaryLines,
  workoutBatches,
} from './summary'
import type { ParsedImport } from './types'

const enc = new TextEncoder()

// ---------------------------------------------------------------------------
// Beispiel-Exporte (Spaltennamen wie in den echten Apps)
// ---------------------------------------------------------------------------

const STRONG = `Date,Workout Name,Duration,Exercise Name,Set Order,Weight,Reps,Distance,Seconds,Notes,Workout Notes,RPE
2024-01-15 18:02:11,"Push",1h 5m,"Bench Press (Barbell)",W,40,10,0,0,"","Gut geschlafen",
2024-01-15 18:02:11,"Push",1h 5m,"Bench Press (Barbell)",1,80,8,0,0,"","Gut geschlafen",8
2024-01-15 18:02:11,"Push",1h 5m,"Bench Press (Barbell)",2,80,7,0,0,"Notiz, mit Komma","Gut geschlafen",10
2024-01-15 18:02:11,"Push",1h 5m,"Bench Press (Barbell)",D,60,10,0,0,"","Gut geschlafen",
2024-01-15 18:02:11,"Push",1h 5m,"Running",1,0,0,5,1800,"","Gut geschlafen",
2024-01-15 18:02:11,"Push",1h 5m,"Plank",1,0,0,0,60,"","Gut geschlafen",
2024-01-17 00:30:00,"Late",45m,"Squat (Barbell)",1,100,5,0,0,"","",
2024-01-17 00:30:00,"Late",45m,"Squat (Barbell)",Rest Timer,0,0,0,90,"","",
`

const STRONG_NEW = `Workout #;Date;Workout Name;Duration (sec);Exercise Name;Set Order;Weight (lbs);Reps;RPE;Distance (meters);Seconds;Notes;Workout Notes
1;2024-02-01 10:00:00;Pull;3600;Deadlift (Barbell);1;225;5;;0;0;;
1;2024-02-01 10:00:00;Pull;3600;Deadlift (Barbell);2;232,5;3;;0;0;;
1;2024-02-01 10:00:00;Pull;3600;Rowing (Machine);1;0;0;;2000;480;;
`

const HEVY = `"title","start_time","end_time","description","exercise_title","superset_id","exercise_notes","set_index","set_type","weight_kg","reps","distance_km","duration_seconds","rpe"
"Morning Push","15 Jan 2024, 07:00","15 Jan 2024, 08:10","Neue Notiz
zweite Zeile","Bench Press (Barbell)",,"",0,"warmup",40,10,,,
"Morning Push","15 Jan 2024, 07:00","15 Jan 2024, 08:10","Neue Notiz
zweite Zeile","Bench Press (Barbell)",,"",1,"normal",80.5,8,,,8.5
"Morning Push","15 Jan 2024, 07:00","15 Jan 2024, 08:10","Neue Notiz
zweite Zeile","Bench Press (Barbell)",,"",2,"failure",80.5,6,,,
"Morning Push","15 Jan 2024, 07:00","15 Jan 2024, 08:10","Neue Notiz
zweite Zeile","Bench Press (Barbell)",,"",3,"dropset",60,10,,,
"Morning Push","15 Jan 2024, 07:00","15 Jan 2024, 08:10","","Treadmill",,"",0,"normal",,,2.5,900,
"Legs","17 Jan 2024, 18:00","17 Jan 2024, 19:00","","Squat (Barbell)",,"",0,"normal",100,5,,,
`

const HEVY_LBS = `title,start_time,end_time,description,exercise_title,superset_id,exercise_notes,set_index,set_type,weight_lbs,reps,distance_miles,duration_seconds,rpe
Legs,2024-01-17 18:00:00,2024-01-17 19:00:00,,Squat (Barbell),,,0,normal,225,5,,,
Legs,2024-01-17 18:00:00,2024-01-17 19:00:00,,Running,,,1,normal,,,3.1,1500,
`

const FITNOTES = `Date,Exercise,Category,Weight (kgs),Reps,Distance,Distance Unit,Time,Comment
2024-03-01,Flat Barbell Bench Press,Chest,80.0,8,,,,
2024-03-01,Flat Barbell Bench Press,Chest,80.0,8,,,,
2024-03-01,Treadmill,Cardio,,,3.0,km,0:20:00,
2024-03-02,Barbell Squat,Legs,100.0,5,,,,
`

const OWN_EXPORT = `Datum;Übung;Satz;Typ;Wdh;Gewicht;Wdh_rechts;Gewicht_rechts;bis_Versagen
2024-04-01;Bankdrücken;1;warmup;10;40;;;nein
2024-04-01;Bankdrücken;2;working;8;82,5;;;nein
2024-04-03;Kniebeuge;1;working;5;100;;;nein
`

const WITHINGS = `Date,"Weight (kg)","Fat mass (kg)","Bone mass (kg)","Muscle mass (kg)","Hydration (kg)",Comments
"2024-01-15 19:00:00",83.1,,,,,
"2024-01-15 07:31:22",82.4,15.2,3.1,60.1,45.0,
"2024-01-16 07:10:00",82.1,,,,,
"2024-01-17 07:10:00",8.1,,,,,
`

const RENPHO = `Datum;Zeit;Gewicht(lb);BMI;Körperfett(%)
15.01.2024;07:30;181,6;24,1;18,2
16.01.2024;07:30;181,0;24,0;18,1
`

const LIBRA = `#Version:6
#Units:lb
#date;weight;weight trend;body fat;body fat trend;muscle mass;muscle mass trend;log
2024-01-15T07:30:00.000;180.0;180.0;;;;;
2024-01-16T07:30:00.000;179.0;179.5;;;;;
`

const MFP = `Date,Meal,Calories,Fat (g),Saturated Fat,Polyunsaturated Fat,Monounsaturated Fat,Trans Fat,Cholesterol,Sodium (mg),Potassium,Carbohydrates (g),Fiber,Sugar,Protein (g),Vitamin A,Vitamin C,Calcium,Iron,Note
2024-01-15,Breakfast,450.5,12.0,4.0,,,,,800,,60.0,6.0,10.0,25.0,,,,,
2024-01-15,Lunch,700,20,,,,,,1200,,80,,,45,,,,,
2024-01-15,Lunch,100,1,,,,,,0,,20,,,2,,,,,
2024-01-16,Snacks,200,10,,,,,,,,20,,,5,,,,,
2024-01-16,Dinner,0,0,,,,,,,,0,,,0,,,,,
`

const CRONO = `Day,Time,Group,Food Name,Amount,Energy (kcal),Alcohol (g),Caffeine (mg),Protein (g),Carbs (g),Fat (g),Fiber (g),Sugars (g),Saturated (g),Sodium (mg),Vitamin C (mg),Vitamin D (IU),B12 (Cobalamin) (µg),Iron (mg)
2024-01-15,08:00,Breakfast,"Oats, Rolled",80.00 g,300,0,0,10,54,5,8,1,1,2,0,0,0,3.5
2024-01-15,12:30,Uncategorized,"Banana, Raw",1.00 medium,105,0,0,1.3,27,0.4,3.1,14,0.1,1,10.3,400,0.5,0.3
`

const CRONO_BIO = `Day,Group,Metric,Unit,Amount
2024-01-15,Uncategorized,Weight,lbs,180
2024-01-15,Uncategorized,Body Fat,%,18
2024-01-16,Uncategorized,Weight,kg,81.5
`

const ok = (r: Awaited<ReturnType<typeof readImportFile>>): ParsedImport => {
  if (r.status !== 'ok') throw new Error(`erwartet ok, bekam ${r.status}: ${r.status === 'error' ? r.message : ''}`)
  return r.data
}

// ---------------------------------------------------------------------------

describe('Format erkennen', () => {
  it('ordnet die Spalten der richtigen App zu', () => {
    const src = (csv: string) => detectSource(readTable(csv).headers)
    expect(src(STRONG)).toBe('strong')
    expect(src(STRONG_NEW)).toBe('strong')
    expect(src(HEVY)).toBe('hevy')
    expect(src(HEVY_LBS)).toBe('hevy')
    expect(src(FITNOTES)).toBe('fitnotes')
    expect(src(MFP)).toBe('mfp')
    expect(src(CRONO)).toBe('cronometer')
    expect(src(CRONO_BIO)).toBe('weight')
    expect(src(WITHINGS)).toBe('weight')
    expect(src(RENPHO)).toBe('weight')
    expect(src(LIBRA)).toBe('weight')
    expect(src(OWN_EXPORT)).toBeNull()
  })
})

describe('Strong', () => {
  it('liest Sätze, Satz-Typen, Dauer, Notizen und lässt Pausen-Timer weg', () => {
    const p = parseStrong(readTable(STRONG), { dayCutoffH: 4 })
    expect(p.unitUnknown).toBe(true)
    expect(p.workouts).toHaveLength(2)
    const [push, late] = p.workouts
    expect(push).toMatchObject({
      date: '2024-01-15',
      time: '18:02:11',
      name: 'Push',
      notes: 'Gut geschlafen',
      durationS: 3900,
    })
    expect(push.sets.map((s) => s.type)).toEqual(['warmup', 'working', 'working', 'drop', 'working', 'working'])
    expect(push.sets[2].failure).toBe(true) // RPE 10
    expect(push.sets[1]).toMatchObject({ exercise: 'Bench Press (Barbell)', weightKg: 80, reps: 8, failure: false })
    expect(push.sets[4]).toMatchObject({ exercise: 'Running', reps: null, seconds: 1800, meters: 5000 })
    expect(push.sets[5]).toMatchObject({ exercise: 'Plank', seconds: 60, reps: null })
    // 00:30 Uhr gehört zum Vortag (Tageswechsel 4 Uhr)
    expect(late.date).toBe('2024-01-16')
    expect(late.sets).toHaveLength(1)
  })

  it('rechnet lbs um, wenn die Datei kg/lbs nicht nennt', () => {
    const p = parseStrong(readTable(STRONG), { unit: 'lbs' })
    expect(p.workouts[0].sets[1].weightKg).toBe(36.29)
    // Strecke folgt der Einheit: 5 Meilen
    expect(p.workouts[0].sets[4].meters).toBeCloseTo(8046.72)
  })

  it('neues Format: Semikolon, Workout #, Gewicht in lbs, Dezimalkomma, Meter', () => {
    const p = parseStrong(readTable(STRONG_NEW))
    expect(p.unitUnknown).toBe(false)
    expect(p.workouts).toHaveLength(1)
    const w = p.workouts[0]
    expect(w.durationS).toBe(3600)
    expect(w.sets[0].weightKg).toBe(102.06)
    expect(w.sets[1].weightKg).toBe(105.46)
    expect(w.sets[2]).toMatchObject({ exercise: 'Rowing (Machine)', meters: 2000, seconds: 480 })
  })
})

describe('Hevy', () => {
  it('liest Trainings mit Zeilenumbruch in der Beschreibung und Satz-Typen', () => {
    const p = parseHevy(readTable(HEVY))
    expect(p.unitUnknown).toBe(false)
    expect(p.workouts).toHaveLength(2)
    const w = p.workouts[0]
    expect(w).toMatchObject({ date: '2024-01-15', time: '07:00:00', name: 'Morning Push', durationS: 4200 })
    expect(w.notes).toBe('Neue Notiz\nzweite Zeile')
    expect(w.sets.map((s) => [s.type, s.failure])).toEqual([
      ['warmup', false],
      ['working', false],
      ['working', true],
      ['drop', false],
      ['working', false],
    ])
    expect(w.sets[1].weightKg).toBe(80.5)
    expect(w.sets[4]).toMatchObject({ exercise: 'Treadmill', meters: 2500, seconds: 900 })
  })

  it('weight_lbs und distance_miles', () => {
    const p = parseHevy(readTable(HEVY_LBS))
    expect(p.workouts[0].sets[0].weightKg).toBe(102.06)
    expect(p.workouts[0].sets[1].meters).toBeCloseTo(4988.97, 1)
  })
})

describe('FitNotes', () => {
  it('ein Training je Tag, Kategorie als Hinweis', () => {
    const p = parseFitNotes(readTable(FITNOTES))
    expect(p.unitUnknown).toBe(false)
    expect(p.workouts.map((w) => [w.date, w.sets.length])).toEqual([
      ['2024-03-01', 3],
      ['2024-03-02', 1],
    ])
    expect(p.hints['Flat Barbell Bench Press']).toEqual({ muscle: 'Brust' })
    expect(p.hints.Treadmill).toEqual({ cardio: true })
    expect(p.workouts[0].sets[2]).toMatchObject({ meters: 3000, seconds: 1200 })
  })
})

describe('Andere CSV (Spalten zuordnen)', () => {
  it('der eigene Export wird erkannt und mit geratenen Spalten gelesen', () => {
    const t = readTable(OWN_EXPORT)
    const r = parseTable(t)
    expect(r.status).toBe('columns')
    const guess = guessColumns(t.headers)
    expect(guess).toMatchObject({ kind: 'training', date: 0, exercise: 1, reps: 4, weight: 5, setType: 3 })
    expect(columnsComplete(guess)).toBe(true)
    const p = ok(parseWithColumns(t, guess))
    expect(p.workouts).toHaveLength(2)
    expect(p.workouts[0].sets.map((s) => [s.type, s.weightKg, s.reps])).toEqual([
      ['warmup', 40, 10],
      ['working', 82.5, 8],
    ])
  })

  it('fehlende Pflicht-Spalten → Hinweis statt Absturz', () => {
    const t = readTable('foo,bar\n1,2\n')
    const r = parseTable(t)
    expect(r.status).toBe('columns')
    if (r.status === 'columns') expect(columnsComplete(r.guess)).toBe(false)
    expect(parseWithColumns(t, guessColumns(t.headers)).status).toBe('error')
  })
})

describe('Körpergewicht (Waagen-Apps)', () => {
  it('Withings: früheste Messung je Tag, unplausible Werte fallen weg', () => {
    const p = ok(parseTable(readTable(WITHINGS)))
    expect(p.sources).toEqual(['weight'])
    expect(p.unitUnknown).toBe(false)
    expect(p.weights).toEqual([
      { date: '2024-01-15', time: '07:31:22', kg: 82.4 },
      { date: '2024-01-16', time: '07:10:00', kg: 82.1 },
    ])
    expect(p.badRows).toBe(1)
  })

  it('Renpho mit Semikolon, Dezimalkomma und Pfund', () => {
    const p = ok(parseTable(readTable(RENPHO)))
    expect(p.weights.map((w) => [w.date, w.kg])).toEqual([
      ['2024-01-15', 82.37],
      ['2024-01-16', 82.1],
    ])
  })

  it('Libra: Kopfzeile als Kommentar, Einheit aus „#Units“', () => {
    const p = ok(parseTable(readTable(LIBRA)))
    expect(p.weights.map((w) => [w.date, w.kg])).toEqual([
      ['2024-01-15', 81.65],
      ['2024-01-16', 81.19],
    ])
  })

  it('Cronometer biometrics: nur Gewicht, Einheit je Zeile', () => {
    const p = parseCronometerBiometrics(readTable(CRONO_BIO))
    expect(p.weights.map((w) => w.kg)).toEqual([81.65, 81.5])
  })
})

describe('Ernährung', () => {
  it('MyFitnessPal: je Tag und Mahlzeit ein Eintrag, Natrium → Salz, leere Zeilen weg', () => {
    const p = parseMfp(readTable(MFP))
    expect(p.foods.map((f) => [f.date, f.meal, f.name, f.kcal])).toEqual([
      ['2024-01-15', 'breakfast', 'Frühstück (MyFitnessPal)', 450.5],
      ['2024-01-15', 'lunch', 'Mittag (MyFitnessPal)', 800],
      ['2024-01-16', 'snack', 'Snack (MyFitnessPal)', 200],
    ])
    expect(p.foods[0]).toMatchObject({ protein: 25, carbs: 60, fat: 12, fiber: 6, sugar: 10, satFat: 4, salt: 2 })
    expect(p.foods[1]).toMatchObject({ protein: 47, carbs: 100, fat: 21, salt: 3 })
  })

  it('Cronometer: je Lebensmittel ein Eintrag mit Gramm, Mahlzeit und Vitaminen', () => {
    const p = parseCronometer(readTable(CRONO))
    expect(p.foods).toHaveLength(2)
    expect(p.foods[0]).toMatchObject({
      name: 'Oats, Rolled',
      amountG: 80,
      meal: 'breakfast',
      kcal: 300,
      protein: 10,
      carbs: 54,
    })
    expect(p.foods[1]).toMatchObject({ name: 'Banana, Raw (1 medium)', amountG: null, meal: null, kcal: 105 })
    expect(p.foods[1].micros).toEqual({ vit_c: 10.3, vit_d: 10, vit_b12: 0.5, iron: 0.3 })
  })
})

// ---------------------------------------------------------------------------
// Dateien (Kodierung, ZIP)
// ---------------------------------------------------------------------------

/** Minimale ZIP-Datei bauen (CRC wird beim Lesen nicht geprüft). */
function makeZip(files: { name: string; text: string; store?: boolean }[]): Uint8Array {
  const parts: Uint8Array[] = []
  const central: Uint8Array[] = []
  let offset = 0
  for (const f of files) {
    const raw = enc.encode(f.text)
    const data = f.store ? raw : new Uint8Array(deflateRawSync(raw))
    const name = enc.encode(f.name)
    const local = new Uint8Array(30 + name.length)
    const lv = new DataView(local.buffer)
    lv.setUint32(0, 0x04034b50, true)
    lv.setUint16(8, f.store ? 0 : 8, true)
    lv.setUint32(18, data.length, true)
    lv.setUint32(22, raw.length, true)
    lv.setUint16(26, name.length, true)
    local.set(name, 30)
    const cen = new Uint8Array(46 + name.length)
    const cv = new DataView(cen.buffer)
    cv.setUint32(0, 0x02014b50, true)
    cv.setUint16(10, f.store ? 0 : 8, true)
    cv.setUint32(20, data.length, true)
    cv.setUint32(24, raw.length, true)
    cv.setUint16(28, name.length, true)
    cv.setUint32(42, offset, true)
    cen.set(name, 46)
    parts.push(local, data)
    central.push(cen)
    offset += local.length + data.length
  }
  const cenSize = central.reduce((n, c) => n + c.length, 0)
  const end = new Uint8Array(22)
  const ev = new DataView(end.buffer)
  ev.setUint32(0, 0x06054b50, true)
  ev.setUint16(8, files.length, true)
  ev.setUint16(10, files.length, true)
  ev.setUint32(12, cenSize, true)
  ev.setUint32(16, offset, true)
  const all = [...parts, ...central, end]
  const out = new Uint8Array(all.reduce((n, a) => n + a.length, 0))
  let p = 0
  for (const a of all) {
    out.set(a, p)
    p += a.length
  }
  return out
}

describe('Dateien lesen', () => {
  it('UTF-8, UTF-16 und Windows-1252', () => {
    expect(decodeText(enc.encode('﻿Übung'))).toBe('Übung')
    const u16 = new Uint8Array([0xff, 0xfe, 0xdc, 0x00, 0x62, 0x00])
    expect(decodeText(u16)).toBe('Üb')
    expect(decodeText(new Uint8Array([0xdc, 0x62, 0x75, 0x6e, 0x67]))).toBe('Übung')
  })

  it('CSV direkt', async () => {
    const p = ok(await readImportFile('strong.csv', enc.encode(STRONG)))
    expect(p.sources).toEqual(['strong'])
    expect(p.workouts).toHaveLength(2)
  })

  it('ZIP mit mehreren CSV (MyFitnessPal: Ernährung + Gewicht)', async () => {
    const zip = makeZip([
      { name: 'File-Export-2024/Nutrition-Summary-2024-01-01-to-2024-01-31.csv', text: MFP },
      {
        name: 'File-Export-2024/Measurement-Summary-2024-01-01-to-2024-01-31.csv',
        text: 'Date,Weight\n2024-01-15,80.5\n',
        store: true,
      },
      { name: '__MACOSX/._x.csv', text: 'quatsch' },
    ])
    const p = ok(await readImportFile('export.zip', zip))
    expect(p.sources).toEqual(['mfp', 'weight'])
    expect(p.foods).toHaveLength(3)
    expect(p.weights).toEqual([{ date: '2024-01-15', time: null, kg: 80.5 }])
    expect(p.unitUnknown).toBe(true)
  })

  it('verständliche Fehler', async () => {
    expect(await readImportFile('x.csv', new Uint8Array())).toEqual({ status: 'error', message: 'Die Datei ist leer.' })
    const xl = await readImportFile('daten.xlsx', makeZip([{ name: 'xl/workbook.xml', text: '<x/>' }]))
    expect(xl.status).toBe('error')
    if (xl.status === 'error') expect(xl.message).toMatch(/CSV/)
    const bad = await readImportFile('x.zip', new Uint8Array([0x50, 0x4b, 0x03, 0x04, 1, 2, 3]))
    expect(bad.status).toBe('error')
    const empty = await readImportFile('leer.csv', enc.encode('Date,Weight\n'))
    expect(empty.status).toBe('error')
  })
})

describe('Vorschau & Pakete', () => {
  it('Zusammenfassung in einer Zeile je Bereich', () => {
    const p = parseStrong(readTable(STRONG))
    const s = summarize({ ...p, foods: parseMfp(readTable(MFP)).foods })
    expect(summaryLines(s)).toEqual(['2 Trainings · 7 Sätze · 4 Übungen', '3 Essens-Einträge an 2 Tagen'])
    expect(rangeText(s)).toBe('Jan 2024')
    expect(previewHero(s)).toEqual({
      n: 2,
      unit: 'Trainings',
      lines: ['7 Sätze · 4 Übungen', '3 Essens-Einträge an 2 Tagen'],
    })
    const food = summarize({ workouts: [], weights: [], foods: parseMfp(readTable(MFP)).foods })
    expect(previewHero(food)).toEqual({ n: 3, unit: 'Essens-Einträge', lines: ['an 2 Tagen'] })
  })

  it('teilt große Importe in Pakete', () => {
    expect(chunk([1, 2, 3, 4, 5], 2)).toEqual([[1, 2], [3, 4], [5]])
    const ws = Array.from({ length: 5 }, () => ({ sets: new Array(250).fill(0) }))
    expect(workoutBatches(ws, 600).map((b) => b.length)).toEqual([2, 2, 1])
    expect(workoutBatches(ws, 10_000, 3).map((b) => b.length)).toEqual([3, 2])
  })

  it('Text zum letzten Import', () => {
    const l = { ...emptyLast('Strong'), workouts: ['a', 'b'], weights: ['c'] }
    expect(lastImportText(l)).toBe('2 Trainings, 1 Gewichtswert')
  })
})
