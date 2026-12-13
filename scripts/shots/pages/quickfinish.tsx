// Abschluss des Home-Workouts (Zusammenfassung). ?part=1 = nicht ganz geschafft.
import { show } from '../shell'
import { QuickFinish } from '../../../src/components/quick/QuickFinish'
import type { QuickWorkout } from '../../../src/lib/quickWorkout'

const part = new URLSearchParams(location.search).get('part') === '1'
const workout = {
  config: { minutes: 15, equipment: ['none'], focus: 'full', intensity: 'normal', seed: 1 },
  stations: ['a', 'b', 'c', 'd', 'e'],
  rounds: 3,
  work: 40,
  rest: 20,
  warmupId: null,
  intervals: [],
  totalSeconds: 900,
} as unknown as QuickWorkout
const ids = ['a', 'b', 'c', 'd', 'e']
const work = Array.from({ length: part ? 9 : 15 }, (_, i) => ({
  exerciseId: ids[i % 5],
  seconds: 40 - (i % 5) * 4,
  round: Math.floor(i / 5) + 1,
}))
document.body.classList.add('bg-bg')
show(
  <QuickFinish
    workout={workout}
    result={{ activeSeconds: part ? 520 : 872, work, rounds: part ? 2 : 3, completed: !part }}
    list={[]}
    onAgain={() => {}}
    onDone={() => {}}
  />,
)
