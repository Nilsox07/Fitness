// Screenshot der ganzen App mit Beispieldaten (Supabase-Aufrufe werden hier beantwortet).
// Server: siehe README (vite mit scripts/shots/vite.config.mjs).
// Aufruf: NODE_PATH=$(npm root -g) node scripts/shots/app.cjs /today out.png [--dark] [--full] [--click=CSS] [--wait=ms] [--scroll=px]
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
  ['e1', 'Bankdrücken', 'chest', 6, 10, 2.5],
  ['e2', 'Kniebeuge', 'legs', 5, 8, 2.5],
  ['e3', 'Kreuzheben', 'back', 3, 6, 5],
  ['e4', 'Rudern am Kabel', 'back', 8, 12, 5],
  ['e5', 'Schulterdrücken', 'shoulders', 8, 10, 2],
  ['e6', 'Schrägbank-Kurzhantel', 'chest', 8, 12, 2],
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
  weight_steps: null,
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
    for (const [eid, wt] of exs)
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
          created_at: date + 'T18:00:00Z',
          workout: { date },
        })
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

;(async () => {
  const browser = await chromium.launch()
  const ctx = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: Number(val('scale', 1)),
  })
  await ctx.addInitScript((dark) => {
    localStorage.setItem('theme', dark ? 'dark' : 'light')
    // Wochenrückblick schon gesehen (ISO-Woche wie in lib/weeklyReview)
    const d = new Date()
    const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()))
    t.setUTCDate(t.getUTCDate() + 4 - (t.getUTCDay() || 7))
    const w = Math.ceil(((t - Date.UTC(t.getUTCFullYear(), 0, 1)) / 864e5 + 1) / 7)
    localStorage.setItem('weekly_review_seen', `${t.getUTCFullYear()}-W${String(w).padStart(2, '0')}`)
    localStorage.setItem('whatsnew_v', '3.0')
  }, !!flag('dark'))
  await ctx.route('http://localhost:54321/**', async (r) => {
    const u = new URL(r.request().url())
    const m = u.pathname.match(/\/rest\/v1\/([a-z_]+)/)
    const accept = r.request().headers()['accept'] || ''
    const method = r.request().method()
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
    if (method !== 'GET' && method !== 'HEAD')
      return r.fulfill({ status: 201, contentType: 'application/json', body: '[]' })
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
  const page = await ctx.newPage()
  page.on('pageerror', (e) =>
    console.error('pageerror:', e.message, (e.stack || '').split('\n').slice(1, 4).join(' | ')),
  )
  await page.goto(`http://localhost:${process.env.SHOTS_PORT || 5211}/?p=app&route=${encodeURIComponent(route)}`)
  await page.waitForTimeout(Number(val('wait', 2500)))
  // Feier-Momente und Wochenrückblick wegklicken
  for (let i = 0; i < 4; i++) {
    const b = page.locator('button:visible', { hasText: /^(Weiter|Schließen|Später|Jetzt nicht)$/ }).first()
    if (!(await b.count())) break
    await b.click({ timeout: 1000 }).catch(() => {})
    await page.waitForTimeout(500)
  }
  const click = val('click')
  // mehrere Klicks mit || trennen, z. B. --click='nav >> text=Training||text=Verlauf'
  for (const c of click ? click.split('||') : []) {
    await page.click(c)
    await page.waitForTimeout(1200)
  }
  const sc = val('scroll')
  if (sc) {
    await page.evaluate((y) => document.querySelector('main')?.scrollTo(0, y), Number(sc))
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
