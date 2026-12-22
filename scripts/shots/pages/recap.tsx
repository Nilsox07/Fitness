// Alle Seiten des Rückblicks nebeneinander: ?p=recap&key=2026|2026-11[&accent=lime][&t=0.8] (t = Sekunden, sonst Endbild)
import { useEffect, useRef } from 'react'
import { createRoot } from 'react-dom/client'
import { QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter } from 'react-router-dom'
import { qc } from '../shell'
import { PrefsProvider } from '../../../src/lib/prefs'
import { MyBuddy } from '../../../src/components/buddy/MyBuddy'
import { applyAccent } from '../../../src/lib/cosmetics'
import { shiftDate } from '../../../src/lib/day'
import { buildRecap, recapSlides, slideTones } from '../../../src/lib/recap'
import { drawRecapSlide } from '../../../src/lib/recapDraw'
import { ensureFont, svgToImage } from '../../../src/lib/shareRender'
import type { FoodEntry, SetWithDate } from '../../../src/types'

const q = new URLSearchParams(location.search)
applyAccent(q.get('accent') ?? 'ruby')
const names: Record<string, string> = {
  a: 'Bankdrücken',
  b: 'Kniebeuge',
  c: 'Schrägbankdrücken mit Kurzhanteln',
  d: 'Latzug',
}
const sets: SetWithDate[] = []
const food: FoodEntry[] = []
let d = '2026-02-02'
for (let i = 0; d <= '2026-12-20'; i++, d = shiftDate(d, 1)) {
  if (i % 3)
    food.push({ date: d, name: i % 2 ? 'Skyr mit Beeren' : 'Reis', protein: i % 4 ? 170 : 90, kcal: 2400 } as FoodEntry)
  const wd = i % 7
  if (![0, 2, 4].includes(wd) && !(wd === 5 && i % 5 === 0)) continue
  if (i % 11 === 4 && wd) continue
  for (const [ex, w] of [
    ['a', 70],
    ['b', 90],
    ['c', 24],
    ['d', 60],
  ] as const)
    for (let n = 0; n < (ex === 'a' ? 4 : ex === 'd' ? 2 : 3); n++)
      sets.push({
        id: `${d}${ex}${n}`,
        workout_id: d,
        exercise_id: ex,
        date: d,
        reps: 9,
        set_number: n + 1,
        set_type: 'working',
        weight: w + Math.floor(i / 40) * 2.5,
        to_failure: false,
        reps_right: null,
        weight_right: null,
      } as SetWithDate)
}
const key = q.get('key') ?? '2026'
const recap = buildRecap(key, {
  sets,
  exerciseName: (id) => names[id],
  food,
  proteinTarget: 150,
  activities: Array.from({ length: key.length === 4 ? 61 : 7 }, () => ({ duration_s: 2300, distance_m: 6300 })),
})
const slides = recapSlides(recap)
const tones = slideTones(slides)

function Page() {
  const ref = useRef<HTMLDivElement>(null)
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => {
    void Promise.all([svgToImage(ref.current!.querySelector('svg')!), ensureFont()]).then(([buddy]) => {
      box.current!.replaceChildren(
        ...slides.map((slide, i) => {
          const c = document.createElement('canvas')
          c.width = 432
          c.height = 768
          c.style.borderRadius = '20px'
          drawRecapSlide(c, { recap, slide, tone: tones[i], t: Number(q.get('t') ?? Infinity), buddy })
          return c
        }),
      )
      document.title = 'fertig'
    })
  }, [])
  return (
    <>
      <div ref={ref} className="fixed -left-[9999px]">
        <MyBuddy size={420} mood="proud" animate={false} />
      </div>
      <div ref={box} style={{ display: 'flex', flexWrap: 'wrap', gap: 16, padding: 16, background: '#777' }} />
    </>
  )
}
createRoot(document.getElementById('root')!).render(
  <QueryClientProvider client={qc}>
    <MemoryRouter>
      <PrefsProvider>
        <Page />
      </PrefsProvider>
    </MemoryRouter>
  </QueryClientProvider>,
)
