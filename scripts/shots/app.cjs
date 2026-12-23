// Screenshot der ganzen App mit Beispieldaten (Supabase-Aufrufe werden hier beantwortet).
// Server: siehe README (vite mit scripts/shots/vite.config.mjs).
// Aufruf: NODE_PATH=$(npm root -g) node scripts/shots/app.cjs /today out.png [--dark] [--full] [--click=CSS] [--wait=ms] [--scroll=px]
// REVIEW=1: Wochenfazit-Popup erscheint (sonst als gesehen markiert)
// RICH_FOOD=1: vier Wochen Mahlzeiten mit Vitaminen und Wasser (z. B. für /nutrition?view=woche)
// BODY_PHOTOS=1 (+ BODY_PHOTOS_N=2): Körperfotos für /body und den Zeitraffer · SOCIAL=1: Freunde & Aktivitäten
// AI=1: KI gilt als verfügbar · OFF=1: Lebensmittel-Suche mit Beispieltreffern
// --fill='selector||text' tippt Text ein (danach optional --press=Enter, --then='selector' klickt)
// AI_MEAL=1: KI-Antwort für die Mahlzeit-Analyse
// GYM_CASE=1|plans|paused: Trainingstage „Oberkörper“ + „Ganzkörper“ (Ganzkörper ~7 Wochen her, flexibel 3×);
//   1 = noch keine Trainingspläne gespeichert (abgeleitet), plans = „Mein Plan“ aktiv + „Nur Oberkörper“ pausiert,
//   paused = „Nur Oberkörper“ aktiv (Mein Plan mit Ganzkörper pausiert)
// --file=PFAD: Datei ins Datei-Feld legen (z. B. Profil › Daten übernehmen), vor den Klicks; --filewait=ms
// SLOW_WRITES=ms: Schreibzugriffe verzögert beantworten (z. B. Fortschritt eines Imports zeigen)
// FREE=1: kostenlose Version (wie Profil › „Kostenlose Version testen“; mit AI=1 sind KI-Funktionen gesperrt)
// AI_CHAT=1|slow|error|food (mit AI=1): Antwort im Buddy-Chat · food = trägt einen ganzen Tag ein · slow = Buddy tippt noch · error = Fehler vom Server
// WARMUP=1: je Training ein Aufwärmsatz und echte Satz-Zeiten (Dauer im Verlauf)
// DASH='kcal:large,water:tall,steps': eigene Widgets auf „Heute“ mit Größen (siehe unten)
// RUNNING=1: ein Training gilt als laufend (Start bleibt auf / statt „Heute“) · WORKOUT_DONE=1 (mit WORKOUT_TODAY=1):
//   heutiges Training beendet → „Training beendet“ · MOMENT=1: „Training geschafft!“-Feier bleibt offen
// LADDER='4.5 9 14 18 23': Maschinen-Stufen für Bankdrücken (e1), z. B. für die Gewichtsstaffelung
const { chromium } = require('playwright')

const [, , route = '/today', out = '/tmp/app.png', ...rest] = process.argv
const flag = (n) => rest.find((a) => a === `--${n}` || a.startsWith(`--${n}=`))
const val = (n, d) => {
  const f = flag(n)
  return f && f.includes('=') ? f.slice(f.indexOf('=') + 1) : d
}

const U = 'u'
const iso = (d) => d.toISOString().slice(0, 10)
// Tageswechsel der App: erst um 4 Uhr
const today = new Date(Date.now() - 4 * 3600e3)
const day = (off) => iso(new Date(today.getTime() + off * 864e5))
const now = new Date().toISOString()

// --- Beispieldaten
const exercises = [
  ['e1', 'Bankdrücken', 'Brust', 6, 10, 2.5],
  ['e2', 'Kniebeuge', 'Beine', 5, 8, 2.5],
  ['e3', 'Kreuzheben', 'Rücken', 3, 6, 5],
  ['e4', 'Rudern am Kabel', 'Rücken', 8, 12, 5],
  ['e5', 'Schulterdrücken', 'Schultern', 8, 10, 2],
  ['e6', 'Schrägbank-Kurzhantel', 'Brust', 8, 12, 2],
].map(([id, name, mg, a, b, inc]) => ({
  id,
  user_id: U,
  name,
  muscle_group: mg,
  notes: null,
  target_rep_min: a,
  target_rep_max: b,
  increment: inc,
  unilateral: false,
  weight_steps: process.env.LADDER && id === 'e1' ? process.env.LADDER : null,
  secondary_muscles: [],
  created_at: now,
}))
const plans = [
  {
    id: 'p1',
    user_id: U,
    name: 'Oberkörper',
    position: 0,
    created_at: now,
    plan_exercises: ['e1', 'e6', 'e4', 'e5'].map((e, i) => ({ exercise_id: e, position: i })),
  },
  {
    id: 'p2',
    user_id: U,
    name: 'Unterkörper',
    position: 1,
    created_at: now,
    plan_exercises: ['e2', 'e3'].map((e, i) => ({ exercise_id: e, position: i })),
  },
]
const workouts = []
const sets = []
let sid = 0
for (let w = 8; w >= 0; w--) {
  // WORKOUT_TODAY=1: das jüngste Training liegt auf heute (laufendes Training)
  const offs = process.env.WORKOUT_TODAY
    ? [
        [0, 0],
        [1, -4],
        [2, -6],
      ]
    : [
        [0, -2],
        [1, -4],
        [2, -6],
      ]
  for (const [k, off] of offs) {
    const o = -w * 7 + off
    if (o > 0 || (o > -2 && !process.env.WORKOUT_TODAY)) continue
    const id = `w${w}_${k}`
    const date = day(o)
    workouts.push({
      id,
      user_id: U,
      date,
      name: k === 1 ? 'Unterkörper' : 'Oberkörper',
      notes: null,
      created_at: date + 'T18:00:00Z',
    })
    const exs =
      k === 1
        ? [
            ['e2', 100 + (8 - w) * 2.5],
            ['e3', 125 + (8 - w) * 2],
          ]
        : [
            ['e1', 80 + (8 - w) * 1.8],
            ['e4', 60 + (8 - w)],
            ['e5', 40 + (8 - w) * 0.5],
          ]
    for (const [eid, wt] of exs) {
      // WARMUP=1: ein Aufwärmsatz vor der ersten Übung, Satzdauer realistisch (≈ 3 Min je Satz)
      if (process.env.WARMUP && eid === exs[0][0])
        sets.push({
          id: 's' + sid++,
          user_id: U,
          workout_id: id,
          exercise_id: eid,
          set_number: 0,
          reps: 10,
          weight: Math.round(wt / 2 / 2.5) * 2.5,
          reps_right: null,
          weight_right: null,
          set_type: 'warmup',
          to_failure: false,
          duration_s: null,
          created_at: date + 'T17:56:00Z',
          workout: { date },
        })
      for (let n = 1; n <= 3; n++)
        sets.push({
          id: 's' + sid++,
          user_id: U,
          workout_id: id,
          exercise_id: eid,
          set_number: n,
          reps: process.env.WORKOUT_TODAY && w === 0 && k === 0 && n === 3 ? 0 : 8 - (n === 3 ? 1 : 0),
          weight: Math.round(wt / 2.5) * 2.5,
          reps_right: null,
          weight_right: null,
          set_type: 'working',
          to_failure: false,
          duration_s: null,
          created_at: process.env.WARMUP
            ? new Date(
                Date.parse(date + 'T18:00:00Z') + sets.filter((x) => x.workout_id === id).length * 180e3,
              ).toISOString()
            : date + 'T18:00:00Z',
          workout: { date },
        })
    }
  }
}
// WORKOUT_DONE=1 (mit WORKOUT_TODAY=1): heutiges Training ist beendet → „Training beendet“-Ansicht auf /
// (alle Sätze erledigt, ein Rekord bei Bankdrücken, 52 Minuten Dauer) · WORKOUT_PR=1: nur der Rekord (läuft noch)
if (process.env.WORKOUT_TODAY && (process.env.WORKOUT_DONE || process.env.WORKOUT_PR)) {
  const w0 = workouts.find((w) => w.id === 'w0_0')
  if (w0 && process.env.WORKOUT_DONE) w0.finished_at = now
  for (const s of sets) {
    if (s.workout_id !== 'w0_0') continue
    if (!s.reps && process.env.WORKOUT_DONE) s.reps = 7
    if (s.exercise_id === 'e1') s.weight += 5
  }
}
const food = [
  ['Haferflocken', 80, 300, 11, 48, 6, 'breakfast'],
  ['Skyr', 150, 95, 16, 6, 0, 'breakfast'],
  ['Heidelbeeren', 125, 70, 1, 15, 0, 'breakfast'],
  ['Proteinshake', 500, 320, 40, 20, 6, 'snack'],
  ['Nussmix', 90, 520, 18, 12, 44, 'snack'],
].map(([name, g, kcal, p, c, f, meal], i) => ({
  id: 'f' + i,
  user_id: U,
  date: iso(new Date()),
  name,
  amount_g: g,
  kcal,
  protein: p,
  carbs: c,
  fat: f,
  fiber: 3,
  sugar: 4,
  sat_fat: 2,
  salt: 0.2,
  barcode: null,
  meal,
  fluid_ml: null,
  micros: null,
  created_at: now,
}))
// Zusammengesetzter Eintrag (KI-Mahlzeit mit Bestandteilen)
food.push({
  ...food[0],
  id: 'fparts',
  name: 'Mischbrot mit Mettwurst',
  amount_g: 110,
  kcal: 345,
  protein: 13,
  carbs: 38,
  fat: 15,
  meal: 'lunch',
  parts: [
    {
      name: 'Mischbrot',
      amount_g: 70,
      kcal: 160,
      protein: 5,
      carbs: 31,
      fat: 1,
      fiber: 3,
      sugar: 1,
      sat_fat: 0.2,
      salt: 0.8,
      barcode: null,
    },
    {
      name: 'Mettwurst',
      amount_g: 30,
      kcal: 125,
      protein: 6,
      carbs: 0.3,
      fat: 11,
      fiber: 0,
      sugar: 0.2,
      sat_fat: 4,
      salt: 1.1,
      barcode: null,
    },
    {
      name: 'Butter',
      amount_g: 10,
      kcal: 75,
      protein: 0,
      carbs: 0,
      fat: 8,
      fiber: 0,
      sugar: 0,
      sat_fat: 5,
      salt: 0,
      barcode: null,
    },
  ],
})
for (let d = 1; d <= 6; d++)
  food.push({
    id: 'fd' + d,
    user_id: U,
    date: day(-d),
    name: 'Tag',
    amount_g: null,
    kcal: 2300 + ((d * 173) % 600),
    protein: 140 + ((d * 7) % 30),
    carbs: 260,
    fat: 80,
    fiber: 25,
    sugar: 40,
    sat_fat: 20,
    salt: 5,
    barcode: null,
    meal: 'lunch',
    fluid_ml: null,
    micros: null,
    created_at: now,
  })
const tables = {
  profiles: [
    {
      id: U,
      display_name: 'Test',
      avatar_url: null,
      friend_code: 'ABC123',
      prefs: {
        onboarded: true,
        seenVersion: '3.0',
        consent: { version: '2026-11', at: now },
        favoriteRecipes: ['rc1'],
        // Aktiver Essensplan: heute Abend ist etwas geplant
        activeMealPlan: {
          name: 'Mein Wochenplan',
          start: iso(new Date()),
          days: [
            {
              label: ['Sonntag', 'Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag'][
                new Date().getDay()
              ],
              meals: [
                { meal: 'dinner', name: 'Lachs mit Ofengemüse', kcal: 620, protein: 42, carbs: 38, fat: 30 },
                { meal: 'snack', name: 'Skyr mit Beeren', kcal: 180, protein: 20, carbs: 18, fat: 1 },
              ],
            },
          ],
          shopping: [],
          savedId: null,
        },
      },
      created_at: now,
    },
  ],
  exercises,
  plans,
  workouts,
  workout_sets: sets,
  food_entries: food,
  saved_meals: [
    {
      id: 'sm1',
      user_id: U,
      name: 'Mein Frühstück',
      meal: 'breakfast',
      items: [
        { name: 'Haferflocken', amount_g: 80, kcal: 300, protein: 11, carbs: 48, fat: 6 },
        { name: 'Skyr', amount_g: 150, kcal: 95, protein: 16, carbs: 6, fat: 0 },
      ],
      created_at: now,
    },
  ],
  recipes: [
    {
      id: 'rc1',
      user_id: U,
      author_name: null,
      title: 'Hähnchen-Reis-Bowl',
      servings: 2,
      ingredients: ['200 g Hähnchen', '150 g Reis'],
      steps: ['Kochen'],
      kcal: 620,
      protein: 48,
      carbs: 70,
      fat: 14,
      fiber: 6,
      sugar: 4,
      sat_fat: 3,
      salt: 1.2,
      shared: false,
      created_at: now,
    },
  ],
  water_intake: [{ id: 'wa', user_id: U, date: iso(new Date()), ml: 1250, created_at: now }],
  body_weights: [0, 2, 4, 6, 8, 10, 12, 14].map((o, i) => ({
    id: 'bw' + i,
    user_id: U,
    date: day(-o),
    weight_kg: 82.4 + o * 0.07,
    source: null,
    created_at: now,
  })),
  nutrition_settings: [
    {
      user_id: U,
      sex: 'm',
      age: 32,
      height_cm: 182,
      weight_kg: 82.4,
      activity: 'moderate',
      goal: 'gain',
      kcal_target: 2600,
      protein_target: 160,
      carbs_target: 290,
      fat_target: 85,
      water_target_ml: 2800,
      updated_at: now,
    },
  ],
  supplements: [
    {
      id: 'su1',
      user_id: U,
      name: 'Kreatin',
      dose: '5 g',
      times: ['08:00'],
      days: [0, 1, 2, 3, 4, 5, 6],
      remind: false,
      position: 0,
      created_at: now,
    },
    {
      id: 'su2',
      user_id: U,
      name: 'Vitamin D',
      dose: '2.000 IE',
      times: ['08:00'],
      days: [0, 1, 2, 3, 4, 5, 6],
      remind: false,
      position: 0,
      created_at: now,
    },
  ],
}

// RICH_FOOD=1: vier Wochen echte Mahlzeiten mit Vitaminen, Getränken und Wasser (für Ernährung › Woche).
// Ohne RICH_FOOD bleiben die einfachen Tageseinträge von oben.
if (process.env.RICH_FOOD) {
  // [Name, kcal, Eiweiß, KH, Fett, Ballaststoffe, Zucker, ges. Fett, Salz, Vitamine | null, Flüssigkeit ml]
  const M = (c, d, b12, fol, fe, ca, mg, zn, k) => ({
    vit_c: c,
    vit_d: d,
    vit_b12: b12,
    folate: fol,
    iron: fe,
    calcium: ca,
    magnesium: mg,
    zinc: zn,
    potassium: k,
  })
  const menu = {
    breakfast: [
      ['Haferflocken mit Beeren', 420, 18, 62, 9, 9, 14, 2, 0.2, M(20, 0.1, 0.5, 45, 4, 180, 120, 3, 480)],
      ['Skyr mit Müsli', 380, 32, 44, 7, 5, 18, 2, 0.3, M(5, 0.1, 1.2, 30, 2, 300, 70, 2, 450)],
      ['Rührei mit Vollkornbrot', 460, 27, 32, 23, 6, 3, 7, 1.6, M(0, 2, 1.4, 80, 3.2, 110, 60, 2.8, 330)],
    ],
    lunch: [
      ['Hähnchen-Reis-Bowl', 650, 48, 72, 14, 6, 5, 3, 1.4, M(35, 0.2, 0.6, 60, 2.5, 60, 90, 3, 800)],
      ['Linsen-Curry', 580, 26, 76, 16, 14, 9, 8, 1.8, M(20, 0, 0, 180, 6.5, 90, 110, 3.5, 950)],
      ['Vollkornnudeln mit Tomatensoße', 620, 22, 98, 12, 11, 12, 3, 1.5, M(25, 0, 0.2, 70, 3.5, 110, 100, 3, 700)],
    ],
    dinner: [
      ['Lachs mit Ofengemüse', 640, 42, 38, 32, 7, 8, 6, 1.2, M(60, 10, 4, 90, 2, 70, 80, 1.5, 1100)],
      ['Chili con Carne', 700, 45, 60, 26, 12, 9, 10, 2.2, M(30, 0.3, 2.5, 110, 6, 90, 90, 7, 1000)],
    ],
    weekend: [['Pizza Margherita', 900, 34, 110, 32, 6, 10, 14, 4.2, null]],
    snack: [
      ['Proteinshake', 220, 40, 6, 3, 1, 4, 1, 0.4, M(0, 0, 0.8, 0, 0, 250, 40, 1, 400), 400],
      ['Nussmix', 300, 9, 8, 26, 4, 2, 3, 0.1, M(0, 0, 0, 20, 1.4, 40, 90, 1.8, 250)],
      ['Apfel', 80, 0, 19, 0, 3, 16, 0, 0, M(10, 0, 0, 4, 0, 0, 0, 0, 170)],
    ],
    treat: [['Schokolade', 270, 3, 29, 15, 2, 27, 9, 0.05, null]],
  }
  const rich = []
  let rid = 0
  const add = (date, meal, item) => {
    const [name, kcal, protein, carbs, fat, fiber, sugar, sat_fat, salt, micros, fluid] = item
    rich.push({
      id: 'rf' + rid++,
      user_id: U,
      date,
      name,
      amount_g: null,
      kcal,
      protein,
      carbs,
      fat,
      fiber,
      sugar,
      sat_fat,
      salt,
      barcode: null,
      meal,
      fluid_ml: fluid ?? null,
      micros,
      created_at: date + 'T12:00:00Z',
    })
  }
  const water = []
  for (let off = 27; off >= 1; off--) {
    if (off % 9 === 2) continue // ein paar Tage ohne Einträge
    const date = day(-off)
    const dow = new Date(date + 'T12:00:00').getDay()
    const weekend = dow === 0 || dow === 6
    add(date, 'breakfast', menu.breakfast[off % 3])
    add(date, 'lunch', menu.lunch[off % 3])
    add(date, 'dinner', weekend ? menu.weekend[0] : menu.dinner[off % 2])
    add(date, 'snack', menu.snack[0])
    add(date, 'snack', menu.snack[1])
    add(date, 'snack', weekend ? menu.treat[0] : menu.snack[2])
    water.push({ id: 'rw' + off, user_id: U, date, ml: 1500 + ((off * 370) % 1500), created_at: now })
  }
  tables.food_entries = [...tables.food_entries.filter((f) => !f.id.startsWith('fd')), ...rich]
  tables.water_intake = [...water, ...tables.water_intake]
}

// MODULES=watch,cycle,hybrid,journal,body: Bereiche einschalten und passende Beispieldaten anlegen.
// Ohne MODULES bleibt alles wie oben (Standard).
const MODS = new Set(
  (process.env.MODULES || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean),
)
// gleichbleibende „Zufallswerte“ (Screenshots sollen stabil sein)
const wob = (i, a = 1) => Math.sin(i * 12.9898 + a * 78.233) * 0.5 + Math.sin(i * 0.7 + a) * 0.5
// GYM_CASE: Nutzerfall „zwei Trainingstage, Ganzkörper ewig nicht gemacht“ (siehe Kopf)
// GYM_CASE=empty: noch kein einziger Trainingstag (Einstieg „Neuer Plan“)
if (process.env.GYM_CASE === 'empty') {
  plans.length = 0
} else if (process.env.GYM_CASE) {
  plans[1] = {
    ...plans[1],
    name: 'Ganzkörper',
    plan_exercises: ['e2', 'e3', 'e6', 'e5'].map((e, i) => ({ exercise_id: e, position: i })),
  }
  const old = day(-42)
  const drop = new Set(workouts.filter((w) => w.name === 'Unterkörper' && w.date > old).map((w) => w.id))
  for (let i = workouts.length - 1; i >= 0; i--) if (drop.has(workouts[i].id)) workouts.splice(i, 1)
  for (let i = sets.length - 1; i >= 0; i--) if (drop.has(sets[i].workout_id)) sets.splice(i, 1)
  for (const w of workouts) if (w.name === 'Unterkörper') w.name = 'Ganzkörper'
  const prefs = tables.profiles[0].prefs
  prefs.schedule = { type: 'flexible', perWeek: 3 }
  if (process.env.GYM_CASE !== '1') {
    prefs.programs = [
      { id: 'main', name: 'Mein Plan', dayIds: ['p1', 'p2'], schedule: { type: 'flexible', perWeek: 3 } },
      {
        id: 'upper',
        name: 'Nur Oberkörper',
        dayIds: ['p1'],
        schedule: { type: 'flexible', perWeek: 3, perDay: { p1: 3 } },
      },
    ]
    prefs.activeProgramId = process.env.GYM_CASE === 'paused' ? 'upper' : 'main'
    prefs.schedule = prefs.programs.find((p) => p.id === prefs.activeProgramId).schedule
  }
}
if (MODS.size) {
  const prefs = tables.profiles[0].prefs
  prefs.modules = {
    nutrition: true,
    social: true,
    watch: MODS.has('watch'),
    cycle: MODS.has('cycle'),
    hybrid: MODS.has('hybrid'),
  }
}
if (MODS.has('watch')) {
  // 30 Nächte mit Phasen, Puls, HRV & Co. (date = Aufwach-Tag, neueste zuerst)
  tables.health_sleep = Array.from({ length: 30 }, (_, k) => {
    const date = day(-k)
    const bed = 22 * 60 + 50 + Math.round(wob(k) * 35)
    const asleep = Math.round(440 + wob(k, 2) * 50 - (k === 3 ? 70 : 0))
    const stages = []
    let t = 0
    let deep = 0
    let rem = 0
    let light = 0
    let awake = 0
    for (let c = 0; t < asleep; c++) {
      const d = Math.max(8, Math.round(28 - c * 5 + wob(k + c, 3) * 6))
      const r = Math.round(14 + c * 4 + wob(k + c, 4) * 4)
      for (const [ph, len] of [
        [2, 34],
        [3, d],
        [2, 12],
        [4, r],
        [1, c % 2 ? 4 : 0],
      ]) {
        if (!len || t >= asleep) continue
        const l = Math.min(len, asleep - t)
        stages.push([t, l, ph])
        t += l
        if (ph === 3) deep += l
        else if (ph === 4) rem += l
        else if (ph === 2) light += l
        else awake += l
      }
    }
    const start = new Date(`${day(-k - 1)}T00:00:00`)
    start.setMinutes(bed)
    const end = new Date(start.getTime() + (asleep + awake + 12) * 60e3)
    return {
      user_id: U,
      date,
      start_at: start.toISOString(),
      end_at: end.toISOString(),
      asleep_min: asleep - awake,
      deep_min: deep,
      rem_min: rem,
      light_min: light,
      awake_min: awake,
      source: 'Uhr',
      in_bed_min: asleep + 12,
      latency_min: 9,
      awakenings: 2,
      stages,
      hr_avg: 54 + Math.round(wob(k, 5) * 3),
      hr_min: 47 + Math.round(wob(k, 6) * 2),
      hr_series: Array.from({ length: Math.floor(asleep / 15) }, (_, i) => [
        i * 15,
        Math.round(56 - Math.sin((i / (asleep / 15)) * Math.PI) * 7 + wob(i + k, 7) * 2),
      ]),
      hrv_avg: Math.round(52 + wob(k, 8) * 9),
      spo2_avg: 96.4,
      spo2_min: 92,
      resp_rate: 14.2,
      skin_temp_delta: -0.2,
    }
  })
  // 60 Tage Tageswerte (neueste zuerst); heute mit Puls je Stunde bis jetzt
  const hourNow = new Date().getHours()
  tables.health_daily = Array.from({ length: 60 }, (_, k) => ({
    user_id: U,
    date: day(-k),
    steps: Math.round(8200 + wob(k, 9) * 3200 - (k === 0 ? 3500 : 0)),
    active_kcal: Math.round(520 + wob(k, 10) * 160),
    resting_hr: Math.round(54 + k * 0.04 + wob(k, 11) * 2.5),
    hrv_ms: Math.round(54 - k * 0.05 + wob(k, 12) * 8),
    vo2max: Math.round((48.6 - k * 0.025) * 10) / 10,
    distance_m: Math.round(6200 + wob(k, 13) * 2400),
    floors: Math.round(9 + wob(k, 14) * 5),
    total_kcal: 2650,
    hr_min: 48,
    hr_max: k === 0 ? 148 : 162,
    hr_avg: k === 0 ? 68 : 71,
    hr_hourly:
      k === 0
        ? Array.from({ length: 24 }, (_, h) =>
            h > hourNow ? null : Math.round(h < 7 ? 54 + h : 66 + Math.sin(h / 2) * 8 + (h === 18 ? 30 : 0)),
          )
        : null,
    spo2: 97,
    resp_rate: 14.5,
    weight_kg: null,
    body_fat_pct: null,
  }))
  // Ausdauer: 8 Wochen Läufe, Radtouren und Spaziergänge (neueste zuerst)
  const acts = []
  const kinds = [
    ['run', 'Lauf am Abend', 6800, 330],
    ['ride', 'Radtour', 32000, 125],
    ['run', 'Langer Lauf', 12400, 345],
    ['walk', 'Spaziergang', 4200, 700],
  ]
  for (let w = 0; w < 8; w++)
    for (let j = 0; j < 3; j++) {
      const o = -(w * 7 + j * 2 + 1)
      const [type, title, base, paceS] = kinds[(w + j) % kinds.length]
      const dist = Math.round(base * (1 + wob(w * 3 + j, 15) * 0.18))
      const dur = Math.round((dist / 1000) * paceS)
      const n = 60
      const route = Array.from({ length: n }, (_, i) => {
        const a = (i / (n - 1)) * Math.PI * 2
        return [
          52.52 + Math.sin(a) * 0.012 + Math.sin(a * 3 + j) * 0.002,
          13.405 + Math.cos(a) * 0.02 + Math.cos(a * 2 + w) * 0.003,
          40 + Math.round(Math.sin(a * 2) * 12 + Math.sin(a * 5) * 4),
          Math.round((i / (n - 1)) * dur),
        ]
      })
      const maxHr = type === 'walk' ? 118 : 176
      acts.push({
        id: `act${w}_${j}`,
        user_id: U,
        source_id: `src${w}_${j}`,
        source: 'Uhr',
        type,
        title,
        started_at: `${day(o)}T17:${String(10 + j * 7).padStart(2, '0')}:00Z`,
        duration_s: dur,
        distance_m: dist,
        kcal: Math.round(dist * (type === 'ride' ? 0.025 : 0.07)),
        avg_hr: type === 'walk' ? 104 : 148 + Math.round(wob(w + j, 16) * 6),
        max_hr: maxHr,
        elevation_m: 60 + Math.round(wob(w, 17) * 30),
        route,
        active_kcal: null,
        min_hr: 92,
        steps: type === 'ride' ? null : Math.round(dist * 1.3),
        avg_power: type === 'ride' ? 182 : null,
        max_power: type === 'ride' ? 410 : null,
        max_speed: type === 'ride' ? 12.4 : 4.6,
        avg_cadence: type === 'ride' ? 84 : type === 'run' ? 168 : null,
        hr_series: Array.from({ length: Math.floor(dur / 30) }, (_, i) => [
          i * 30,
          Math.round(
            Math.min(
              maxHr,
              (type === 'walk' ? 96 : 120) + Math.min(30, i * 1.5) + Math.sin(i / 6) * 7 + (i > dur / 30 - 8 ? 14 : 0),
            ),
          ),
        ]),
        speed_series: Array.from({ length: Math.floor(dur / 30) }, (_, i) => [
          i * 30,
          (1000 / paceS) * (1 + Math.sin(i / 5) * 0.06),
        ]),
        power_series:
          type === 'ride'
            ? Array.from({ length: Math.floor(dur / 30) }, (_, i) => [i * 30, 182 + Math.round(Math.sin(i / 4) * 40)])
            : null,
        laps: null,
      })
    }
  tables.health_activities = acts
}
if (MODS.has('cycle')) {
  // vier Zyklen à ~28 Tage, die letzte Periode begann vor 9 Tagen (neueste zuerst)
  tables.cycle_periods = [9, 37, 64, 93].map((o, i) => ({
    id: 'cp' + i,
    user_id: U,
    start_date: day(-o),
    end_date: day(-o + 4 + (i % 2)),
    source: i === 2 ? 'health' : 'manual',
  }))
  tables.cycle_logs = [{ user_id: U, date: day(0), symptoms: ['Müde'] }]
}
if (MODS.has('hybrid')) {
  const prefs = tables.profiles[0].prefs
  prefs.hybridRuns = [
    {
      template: 'engine',
      date: day(-20),
      total: 1512,
      splits: Array.from({ length: 15 }, (_, i) => 92 + (i % 3) * 12),
    },
    {
      template: 'gym-hybrid',
      date: day(-9),
      total: 2490,
      splits: Array.from({ length: 12 }, (_, i) => 190 + (i % 2) * 30),
    },
    { template: 'engine', date: day(-3), total: 1448, splits: Array.from({ length: 15 }, (_, i) => 88 + (i % 3) * 12) },
  ]
}
if (MODS.has('journal')) {
  // 24 Tage Journal: Gewohnheiten und Gefühl (aufsteigend)
  const tags = ['alcohol', 'caffeine_late', 'late_meal', 'screen_bed', 'stress', 'outside']
  tables.journal_entries = Array.from({ length: 24 }, (_, i) => {
    const k = 24 - i
    const t = tags.filter((_, j) => (k + j * 3) % 4 === 0)
    return {
      user_id: U,
      date: day(-k),
      tags: t,
      feel: Math.max(
        1,
        Math.min(
          5,
          4 - (t.includes('alcohol') ? 2 : 0) - (t.includes('stress') ? 1 : 0) + (t.includes('outside') ? 1 : 0),
        ),
      ),
    }
  })
}
if (MODS.has('body')) {
  tables.body_scans = [
    {
      id: 'bs0',
      user_id: U,
      date: day(-70),
      photo_path: null,
      bf_low: 18,
      bf_high: 21,
      weight_kg: 84.1,
      confidence: 'medium',
      source: 'ai',
      created_at: now,
    },
    {
      id: 'bs1',
      user_id: U,
      date: day(-35),
      photo_path: null,
      bf_low: 17,
      bf_high: 20,
      weight_kg: 83.2,
      confidence: 'medium',
      source: 'ai',
      created_at: now,
    },
    {
      id: 'bs2',
      user_id: U,
      date: day(-6),
      photo_path: null,
      bf_low: 16,
      bf_high: 18,
      weight_kg: 82.5,
      confidence: 'high',
      source: 'manual',
      created_at: now,
    },
  ]
  tables.body_measurements = [70, 35, 6].map((o, i) => ({
    id: 'bm' + i,
    user_id: U,
    date: day(-o),
    waist: 86 - i * 1.5,
    chest: 104 + i * 0.5,
    arm: 37 + i * 0.4,
    hip: 98 - i * 0.6,
    thigh: 59 + i * 0.3,
  }))
  tables.profiles[0].prefs.targetWeight = 79
  // Gewichte aufsteigend wie aus der Datenbank (der Standard-Mock liefert sie absteigend)
  tables.body_weights = [...tables.body_weights].sort((a, b) => a.date.localeCompare(b.date))
}

// BODY_PHOTOS=1: fünf Körperfotos (gezeichnete SVG-Bilder) über vier Monate + Gewicht alle 4 Tage.
// Die Fotos kommen über die abgefangene Storage-Schnittstelle (signierte Links → SVG).
// BODY_PHOTOS_N=2: nur die letzten N Fotos (z. B. Hinweis „Zeitraffer ab 3 Fotos“).
const bodyPhotos = {}
if (process.env.BODY_PHOTOS) {
  const offs = [118, 90, 62, 34, 5].slice(-Number(process.env.BODY_PHOTOS_N || 5))
  tables.body_scans = offs.map((o, i) => {
    const path = `${U}/${day(-o)}-p${i}.jpg`
    bodyPhotos[path] = photoSvg(i / (offs.length - 1), i)
    return {
      id: 'bp' + i,
      user_id: U,
      date: day(-o),
      photo_path: path,
      bf_low: 21 - i * 1.2,
      bf_high: 24 - i * 1.2,
      weight_kg: i === 2 ? null : Math.round((86.8 - i * 1.1) * 10) / 10,
      confidence: 'mittel',
      source: 'ai',
      created_at: day(-o) + 'T07:30:00Z',
    }
  })
  // Gewicht alle 4 Tage, aufsteigend (wie aus der Datenbank)
  tables.body_weights = Array.from({ length: 31 }, (_, k) => {
    const o = 120 - k * 4
    return {
      id: 'bwp' + k,
      user_id: U,
      date: day(-o),
      weight_kg: Math.round((82.3 + o * 0.038 + wob(k, 21) * 0.35) * 10) / 10,
      source: null,
      created_at: now,
    }
  })
}

/** Gezeichnetes „Foto“: Wand, Boden, Silhouette – mit k (0…1) etwas schmalere Taille. */
function photoSvg(k, seed) {
  const waist = 118 - k * 26
  const hip = 128 - k * 18
  const light = 82 - seed * 2 + (seed % 2) * 3
  const sx = 300
  const torso = `M${sx - 128},250 C${sx - 150},300 ${sx - waist - 6},420 ${sx - waist},470 C${sx - hip},540 ${sx - hip + 4},600 ${sx - hip + 10},640 L${sx + hip - 10},640 C${sx + hip - 4},600 ${sx + hip},540 ${sx + waist},470 C${sx + waist + 6},420 ${sx + 150},300 ${sx + 128},250 Z`
  const lines =
    k > 0.4
      ? `<path d="M300,330 L300,${470 + k * 30}" stroke="#000" stroke-opacity="${0.06 + k * 0.08}" stroke-width="3"/>`
      : ''
  return `<svg xmlns="http://www.w3.org/2000/svg" width="600" height="800" viewBox="0 0 600 800">
<defs><radialGradient id="v" cx="50%" cy="40%" r="75%"><stop offset="0" stop-color="hsl(30,12%,${light}%)"/><stop offset="1" stop-color="hsl(30,10%,${light - 22}%)"/></radialGradient>
<linearGradient id="s" x1="0" x2="1"><stop offset="0" stop-color="#b98a6c"/><stop offset=".5" stop-color="#d7a98a"/><stop offset="1" stop-color="#a87a5e"/></linearGradient></defs>
<rect width="600" height="800" fill="url(#v)"/><rect y="690" width="600" height="110" fill="hsl(28,14%,${light - 34}%)"/>
<rect x="${sx - 26}" y="150" width="52" height="80" rx="20" fill="url(#s)"/><ellipse cx="${sx}" cy="110" rx="56" ry="68" fill="url(#s)"/>
<path d="M${sx - 128},250 C${sx - 175},270 ${sx - 190},330 ${sx - 196},460 L${sx - 166},470 C${sx - 158},360 ${sx - 150},320 ${sx - 140},300 Z" fill="url(#s)"/>
<path d="M${sx + 128},250 C${sx + 175},270 ${sx + 190},330 ${sx + 196},460 L${sx + 166},470 C${sx + 158},360 ${sx + 150},320 ${sx + 140},300 Z" fill="url(#s)"/>
<path d="${torso}" fill="url(#s)"/>${lines}
<path d="M${sx - hip + 10},630 L${sx + hip - 10},630 L${sx + hip + 4},760 L${sx - hip - 4},760 Z" fill="#2b2f36"/></svg>`
}

// SOCIAL=1: drei Freunde mit Statistik, Aktivitäten, eine laufende Wette.
if (process.env.SOCIAL) {
  const friend = (id, name, sessions, week, lw, extra = {}) => ({
    user_id: id,
    display_name: name,
    total_sessions: sessions,
    week_streak: Math.round(sessions / 6),
    tonnage: sessions * 4200,
    weekly_volume: week * 5200,
    last_workout: lw,
    rank_title: 'Eisen-Fan',
    level: Math.round(sessions / 4),
    xp: sessions * 140,
    weekly_sessions: week,
    gym_status: null,
    season_id: null,
    season_xp: week * 300,
    monthly_prs: Math.round(week * 1.5),
    protein_today: 120,
    kcal_today: 2100,
    protein_week: Math.min(5, week + 1),
    look: null,
    updated_at: now,
    ...extra,
  })
  tables.user_stats = [
    friend(U, 'Test', 27, 2, day(-2)),
    friend('f1', 'Lena', 64, 3, day(0), { gym_status: `${day(0)}|18:30 Push` }),
    friend('f2', 'Jonas', 41, 1, day(-1)),
    friend('f3', 'Mia', 18, 2, day(-3)),
  ]
  const at = (off, h) => `${day(off)}T${String(h).padStart(2, '0')}:15:00Z`
  tables.activities = [
    ['a1', 'f1', 'Lena', 'workout', 'Push-Tag', '6 Übungen · 22 Sätze · 54 Min', at(0, 9)],
    ['a2', 'f1', 'Lena', 'pr', '🏆 Neuer Rekord: Bankdrücken', '~62 kg geschätztes 1RM', at(0, 9)],
    ['a3', 'f2', 'Jonas', 'workout', 'Beine', '5 Übungen · 18 Sätze · 61 Min', at(-1, 17)],
    ['a4', U, 'Test', 'pr', '🏆 Neuer Rekord: Kniebeuge', '~118 kg geschätztes 1RM', at(-2, 18)],
    ['a5', 'f3', 'Mia', 'streak', '4 Wochen Serie', 'Jede Woche mindestens 2 Trainings', at(-3, 8)],
    ['a6', 'f2', 'Jonas', 'level', 'Level 10 erreicht', null, at(-4, 19)],
  ].map(([id, user_id, author_name, kind, title, detail, created_at]) => ({
    id,
    user_id,
    author_name,
    kind,
    title,
    detail,
    created_at,
    meta: null,
  }))
  tables.activity_likes = [
    { activity_id: 'a1', user_id: 'f2', emoji: '💪', created_at: now },
    { activity_id: 'a2', user_id: U, emoji: '🔥', created_at: now },
  ]
  tables.activity_comments = [
    { id: 'c1', activity_id: 'a2', user_id: 'f2', author_name: 'Jonas', text: 'Stark!', created_at: now },
  ]
  tables.kudos = []
  tables.pokes = []
  const mon = new Date(today)
  mon.setDate(mon.getDate() - ((mon.getDay() + 6) % 7))
  tables.challenges = [
    {
      id: 'ch1',
      creator: U,
      opponent: 'f1',
      kind: 'sessions',
      target: 3,
      stake: '☕ Kaffee',
      week_start: iso(mon),
      status: 'active',
      creator_value: 2,
      opponent_value: 3,
      created_at: now,
    },
  ]
}

// DASH='kcal:large,water:tall,steps': Widgets auf „Heute“ (Reihenfolge) und ihre Größen (small|wide|tall|large)
if (process.env.DASH) {
  const prefs = tables.profiles[0].prefs
  const items = process.env.DASH.split(',')
    .map((s) => s.trim())
    .filter(Boolean)
  prefs.dashboard = items.map((s) => s.split(':')[0])
  prefs.dashboardVersion = 3
  prefs.dashboardSizes = Object.fromEntries(items.filter((s) => s.includes(':')).map((s) => s.split(':').slice(0, 2)))
}

// ONBOARD=1: frischer Nutzer direkt nach der Registrierung – noch keine Daten, Einführung startet.
// (Einwilligung liegt schon vor, wie nach dem Registrieren.)
if (process.env.ONBOARD) {
  for (const k of Object.keys(tables)) if (k !== 'profiles') tables[k] = []
  tables.profiles[0].prefs = { consent: tables.profiles[0].prefs.consent }
}

;(async () => {
  const browser = await chromium.launch()
  const ctx = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: Number(val('scale', 1)),
  })
  await ctx.addInitScript(
    ([dark, mods, review, running, minutes]) => {
      localStorage.setItem('theme', dark ? 'dark' : 'light')
      // RUNNING=1: Training läuft (wie nach „Training starten“) – die App springt nicht nach „Heute“
      if (running) {
        const d = new Date(Date.now() - 4 * 3600e3)
        const day = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
        localStorage.setItem('workout_active', JSON.stringify({ date: day, at: Date.now() }))
      }
      if (minutes) localStorage.setItem('wo_minutes_w0_0', String(minutes))
      // MODULES: Gerät kennt die Bereiche schon (sonst gleicht die App erst ab)
      if (mods.length) {
        localStorage.setItem('pref_has_watch', String(mods.includes('watch')))
        localStorage.setItem('pref_has_cycle', String(mods.includes('cycle')))
        localStorage.setItem('pref_has_hybrid', String(mods.includes('hybrid')))
        localStorage.setItem('pref_modules_synced', '1')
      }
      // Wochenrückblick schon gesehen (ISO-Woche wie in lib/weeklyReview); REVIEW=1 zeigt ihn
      if (review) return localStorage.setItem('whatsnew_v', '3.0')
      const d = new Date()
      const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()))
      t.setUTCDate(t.getUTCDate() + 4 - (t.getUTCDay() || 7))
      const w = Math.ceil(((t - Date.UTC(t.getUTCFullYear(), 0, 1)) / 864e5 + 1) / 7)
      localStorage.setItem('weekly_review_seen', `${t.getUTCFullYear()}-W${String(w).padStart(2, '0')}`)
      localStorage.setItem('whatsnew_v', '3.0')
    },
    [!!flag('dark'), [...MODS], !!process.env.REVIEW, !!process.env.RUNNING, process.env.WORKOUT_DONE ? 52 : 0],
  )
  await ctx.route('http://localhost:54321/**', async (r) => {
    const u = new URL(r.request().url())
    const m = u.pathname.match(/\/rest\/v1\/([a-z_]+)/)
    const accept = r.request().headers()['accept'] || ''
    const method = r.request().method()
    // BODY_PHOTOS: signierte Links und die Bilder selbst
    if (process.env.BODY_PHOTOS && u.pathname.startsWith('/storage/v1/object/sign/body-photos')) {
      const cors = { 'access-control-allow-origin': '*' }
      if (method === 'POST') {
        const { paths = [] } = JSON.parse(r.request().postData() || '{}')
        const body = paths.map((p) => ({ path: p, signedURL: `/object/sign/body-photos/${p}?token=t`, error: null }))
        return r.fulfill({ status: 200, contentType: 'application/json', headers: cors, body: JSON.stringify(body) })
      }
      const p = decodeURIComponent(u.pathname.replace('/storage/v1/object/sign/body-photos/', ''))
      return r.fulfill({ status: 200, contentType: 'image/svg+xml', headers: cors, body: bodyPhotos[p] ?? '' })
    }
    if (!m || m[1] === 'rpc' || u.pathname.includes('/rpc/'))
      return r.fulfill({ status: 200, contentType: 'application/json', body: 'null' })
    // PATCH: Änderung in den Beispieldaten übernehmen und die Zeile zurückgeben
    if (method === 'PATCH' && tables[m[1]]) {
      const id = (u.searchParams.get('id') || '').replace(/^eq\./, '')
      const row = tables[m[1]].find((x) => x.id === id)
      if (row) Object.assign(row, JSON.parse(r.request().postData() || '{}'))
      const body = accept.includes('vnd.pgrst.object') ? JSON.stringify(row ?? {}) : JSON.stringify(row ? [row] : [])
      return r.fulfill({ status: 200, contentType: 'application/json', body })
    }
    // Neue Übungen/Trainingstage samt Übungen merken – so lässt sich „Neuer Plan“ durchspielen
    if (method === 'POST' && ['exercises', 'plans', 'plan_exercises'].includes(m[1])) {
      const list = [].concat(JSON.parse(r.request().postData() || '[]'))
      const rows = list.map((x, i) => ({
        id: `${m[1]}-${Date.now()}-${i}`,
        created_at: now,
        ...(m[1] === 'plans' ? { plan_exercises: [] } : {}),
        ...x,
      }))
      if (m[1] === 'plan_exercises')
        for (const x of rows) tables.plans.find((p) => p.id === x.plan_id)?.plan_exercises.push(x)
      else tables[m[1]].push(...rows)
      const one = accept.includes('vnd.pgrst.object')
      return r.fulfill({ status: 201, contentType: 'application/json', body: JSON.stringify(one ? rows[0] : rows) })
    }
    if (method !== 'GET' && method !== 'HEAD') {
      if (process.env.SLOW_WRITES) await new Promise((res) => setTimeout(res, Number(process.env.SLOW_WRITES)))
      return r.fulfill({ status: 201, contentType: 'application/json', body: '[]' })
    }
    let rows = tables[m[1]] ?? []
    // einfache Filter: eq.<wert> auf id/date/workout_id/user_id
    for (const [k, v] of u.searchParams) {
      if (['select', 'order', 'limit', 'offset'].includes(k)) continue
      if (v.startsWith('eq.') && rows.length && k in rows[0]) rows = rows.filter((x) => String(x[k]) === v.slice(3))
      if (v.startsWith('gte.') && rows.length && k in rows[0]) rows = rows.filter((x) => String(x[k]) >= v.slice(4))
      if (v.startsWith('lte.') && rows.length && k in rows[0]) rows = rows.filter((x) => String(x[k]) <= v.slice(4))
      if (v.startsWith('lt.') && rows.length && k in rows[0]) rows = rows.filter((x) => String(x[k]) < v.slice(3))
    }
    if (accept.includes('vnd.pgrst.object')) {
      if (!rows.length)
        return r.fulfill({
          status: 406,
          contentType: 'application/json',
          body: JSON.stringify({ code: 'PGRST116', message: 'no rows', details: '', hint: null }),
        })
      return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(rows[0]) })
    }
    return r.fulfill({
      status: 200,
      contentType: 'application/json',
      headers: { 'content-range': `0-${rows.length}/${rows.length}` },
      body: JSON.stringify(rows),
    })
  })
  // AI=1: KI gilt als verfügbar (z. B. Profil › Buddy-Ton)
  if (process.env.AI)
    await ctx.route('**/api/ai', (r) =>
      r.request().method() === 'GET'
        ? r.fulfill({ status: 200, contentType: 'application/json', body: '{"enabled":true,"provider":"","model":""}' })
        : r.fallback(),
    )
  // AI_MEAL=1 (mit AI=1): KI-Antworten für die Mahlzeit-Analyse (Foto/Beschreiben/Sprechen)
  if (process.env.AI_MEAL)
    await ctx.route('**/api/ai', (r) => {
      if (r.request().method() !== 'POST') return r.fallback()
      const item = (name, amount_g, kcal, protein, carbs, fat, fiber) => ({
        name,
        amount_g,
        kcal,
        protein,
        carbs,
        fat,
        fiber,
        sugar: 2,
        sat_fat: 1,
        salt: 0.4,
      })
      const meal = {
        title: 'Rührei mit Vollkornbrot',
        verdict: 'Solides Frühstück mit viel Eiweiß – dazu etwas Obst, dann passt es perfekt.',
        flags: { animal: 'dairy_egg', processing: 2 },
        highlights: ['Viel Eiweiß', 'Gute Eisenquelle'],
        items: [item('Rührei (2 Eier)', 120, 180, 13, 1, 14, 0), item('Vollkornbrot', 80, 190, 7, 33, 2, 6)],
      }
      return r.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ text: JSON.stringify(meal) }),
      })
    })
  // FREE=1: kostenlose Version testen
  if (process.env.FREE) await ctx.addInitScript(() => localStorage.setItem('plus_test_free', '1'))
  // AI_CHAT=1|slow|error (mit AI=1): Buddy-Chat beantworten
  if (process.env.AI_CHAT)
    await ctx.route('**/api/ai', async (r) => {
      if (r.request().method() !== 'POST') return r.fallback()
      if (process.env.AI_CHAT === 'slow') await new Promise((res) => setTimeout(res, 60000))
      if (process.env.AI_CHAT === 'error')
        return r.fulfill({
          status: 503,
          contentType: 'application/json',
          body: JSON.stringify({ error: 'Buddy ist gerade nicht erreichbar. Versuch es gleich nochmal.' }),
        })
      const reply = {
        reply:
          'Heute steht Unterkörper an: Kniebeuge 3×5 und Kreuzheben 3×5. Danach noch 61 g Eiweiß – ein Skyr mit Beeren passt gut.',
        action: { type: 'none' },
      }
      if (process.env.AI_CHAT === 'food') {
        const f = (meal, name, amount_g, kcal) => ({ meal, name, amount_g, kcal, protein: 10, carbs: 30, fat: 8 })
        reply.reply = 'Alles drin – dein Tag ist nachgetragen.'
        reply.action = {
          type: 'log_food',
          items: [
            f('breakfast', 'Haferflocken', 80, 300),
            f('breakfast', 'Banane', 120, 107),
            f('lunch', 'Nudeln mit Tomatensoße', 400, 520),
            f('dinner', 'Brot mit Käse', 150, 410),
            f('snack', 'Apfel', 150, 78),
          ],
        }
      }
      return r.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ text: JSON.stringify(reply) }),
      })
    })
  // OFF=1: Lebensmittel-Datenbank (Open Food Facts) mit Beispieltreffern beantworten
  if (process.env.OFF)
    await ctx.route('**/world.openfoodfacts.org/**', (r) =>
      r.fulfill({
        status: 200,
        contentType: 'application/json',
        headers: { 'access-control-allow-origin': '*' },
        body: JSON.stringify({
          products: [
            ['Haferflocken zart', 'Kölln', 372, 13.5, 58.7, 7, 10, 0.7, 1.2, 0.02],
            ['Hafer Drink', 'Oatly', 46, 1, 6.6, 1.5, 0.8, 4, 0.2, 0.1],
            ['Haferflocken kernig', 'Ja!', 368, 13, 59, 6.5, 10, 1, 1.2, 0.01],
            ['Haferkeks', 'Leibniz', 470, 7, 66, 19, 4, 22, 8, 0.6],
          ].map(([name, brand, kcal, p, c, f, fib, sug, sat, salt], i) => ({
            code: '400000000000' + i,
            product_name: name,
            brands: brand,
            nutriments: {
              'energy-kcal_100g': kcal,
              proteins_100g: p,
              carbohydrates_100g: c,
              fat_100g: f,
              fiber_100g: fib,
              sugars_100g: sug,
              'saturated-fat_100g': sat,
              salt_100g: salt,
            },
          })),
        }),
      }),
    )
  const page = await ctx.newPage()
  page.on('pageerror', (e) =>
    console.error('pageerror:', e.message, (e.stack || '').split('\n').slice(1, 4).join(' | ')),
  )
  await page.goto(`http://localhost:${process.env.SHOTS_PORT || 5211}/?p=app&route=${encodeURIComponent(route)}`)
  await page.waitForTimeout(Number(val('wait', 2500)))
  // Feier-Momente und Wochenrückblick wegklicken (MOMENT=1: offen lassen)
  for (let i = 0; i < (process.env.MOMENT ? 0 : 4); i++) {
    // Buddys Mitteilung (role=status) bleibt stehen – die soll man im Bild sehen
    const b = page
      .locator('button:visible:not([role=status] button)', { hasText: /^(Weiter|Schließen|Später|Jetzt nicht)$/ })
      .first()
    if (!(await b.count())) break
    await b.click({ timeout: 1000 }).catch(() => {})
    await page.waitForTimeout(500)
  }
  // --file: Datei ins (versteckte) Datei-Feld legen, wie nach „Datei wählen“
  const file = val('file')
  if (file) {
    await page.locator('input[type=file]').first().setInputFiles(file)
    await page.waitForTimeout(Number(val('filewait', 2500)))
  }
  const click = val('click')
  // mehrere Klicks mit || trennen, z. B. --click='nav >> text=Training||text=Verlauf'
  for (const c of click ? click.split('||') : []) {
    // fill:<selector>=><text> tippt Text in ein Feld (z. B. Körperdaten in der Einführung)
    if (c.startsWith('fill:')) {
      const [sel, text] = c.slice(5).split('=>')
      await page.fill(sel, text)
      await page.waitForTimeout(200)
      continue
    }
    await page.click(c)
    await page.waitForTimeout(1200)
  }
  // --fill='selector||text': Text eintippen (z. B. Suchfeld im Hinzufügen-Sheet), --press=Enter danach
  const fill = val('fill')
  if (fill) {
    const [sel, txt] = fill.split('||')
    await page.fill(sel, txt)
    await page.waitForTimeout(600)
    if (val('press')) await page.keyboard.press(val('press'))
    await page.waitForTimeout(1200)
  }
  // --drag='selector||dy': an einem Element nach unten ziehen (z. B. Sheet-Kopf zum Schließen)
  if (val('drag')) {
    const [sel, dy] = val('drag').split('||')
    const box = await page.locator(sel).first().boundingBox()
    if (box) {
      const x = box.x + box.width / 2
      const y = box.y + 8
      await page.mouse.move(x, y)
      await page.mouse.down()
      for (let i = 1; i <= 10; i++) await page.mouse.move(x, y + (Number(dy) * i) / 10)
      await page.mouse.up()
      await page.waitForTimeout(800)
    }
  }
  // --then='selector': nach dem Eintippen noch klicken (z. B. „Schätzen“)
  for (const c of val('then') ? val('then').split('||') : []) {
    await page.click(c)
    await page.waitForTimeout(1500)
  }
  // --reload: nach den Klicks neu laden (localStorage bleibt) – z. B. Einführung mittendrin geschlossen
  if (flag('reload')) {
    await page.reload()
    await page.waitForTimeout(Number(val('wait', 2500)))
  }
  // --padtop=px: Inhalt nach unten schieben (z. B. damit die dunkle Hauptkarte hinter der Menüleiste liegt)
  const padTop = val('padtop')
  if (padTop) {
    await page.evaluate((px) => {
      const m = document.querySelector('main')
      if (m) m.style.paddingTop = px + 'px'
    }, Number(padTop))
    await page.waitForTimeout(300)
  }
  const sc = val('scroll')
  if (sc) {
    // offenes Sheet (z. B. Wochenfazit) scrollt mit
    await page.evaluate((y) => {
      document.querySelector('main')?.scrollTo(0, y)
      document.querySelector('[role="dialog"] .overflow-y-auto')?.scrollTo(0, y)
    }, Number(sc))
    await page.waitForTimeout(600)
  }
  if (flag('full')) {
    // Inhalt von <main> komplett zeigen
    await page.evaluate(() => {
      const m = document.querySelector('main')
      if (!m) return
      const h = m.scrollHeight + 40
      document.documentElement.style.height = h + 'px'
      document.body.style.height = h + 'px'
      m.style.overflow = 'visible'
    })
    await page.setViewportSize({
      width: 390,
      height: await page.evaluate(() => document.querySelector('main').scrollHeight + 60),
    })
    await page.waitForTimeout(500)
  }
  // --perf: Bildrate beim Scrollen mit 4× gedrosselter CPU (wie Mittelklasse-Handy) messen
  if (flag('perf')) {
    const cdp = await ctx.newCDPSession(page)
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 })
    const res = await page.evaluate(async () => {
      const m = document.querySelector('main')
      const frames = []
      let last = performance.now()
      let run = true
      const tick = (t) => {
        frames.push(t - last)
        last = t
        if (run) requestAnimationFrame(tick)
      }
      requestAnimationFrame(tick)
      for (let i = 0; i < 60; i++) {
        m.scrollBy(0, i < 30 ? 30 : -30)
        await new Promise((r) => setTimeout(r, 16))
      }
      await new Promise((r) => setTimeout(r, 300))
      run = false
      const f = frames.slice(2)
      const avg = f.reduce((a, b) => a + b, 0) / f.length
      return {
        fps: Math.round(1000 / avg),
        ruckler: f.filter((x) => x > 50).length,
        schlimmsterMs: Math.round(Math.max(...f)),
      }
    })
    console.log(JSON.stringify(res))
  }
  await page.screenshot({ path: out })
  await browser.close()
})()
