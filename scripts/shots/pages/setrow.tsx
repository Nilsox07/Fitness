// Satz-Zeilen im Training (braucht MOCK_WORKOUTS=1). ?open=1 öffnet das Satz-Menü.
import { useState } from 'react'
import { show } from '../shell'
import { CompactSetRow } from '../../../src/components/workout/CompactSetRow'
import type { Exercise, WorkoutSet } from '../../../src/types'

const ex = {
  id: 'e',
  name: 'Butterfly',
  increment: 7,
  weight_steps: null,
  unilateral: false,
  target_rep_min: 6,
  target_rep_max: 8,
} as unknown as Exercise
const mk = (id: string, n: number, t: WorkoutSet['set_type'], w: number, r: number) =>
  ({
    id,
    set_number: n,
    set_type: t,
    weight: w,
    reps: r,
    reps_right: null,
    weight_right: null,
    to_failure: t !== 'warmup',
  }) as WorkoutSet

function Rows() {
  const [sets, setSets] = useState([
    mk('w', 1, 'warmup', 46, 10),
    mk('a', 2, 'working', 95, 5),
    mk('b', 3, 'working', 95, 0),
    mk('d', 4, 'drop', 60, 0),
  ])
  ;(window as { __patch?: (p: Partial<WorkoutSet> & { id: string }) => void }).__patch = (p) =>
    setSets((l) => l.map((s) => (s.id === p.id ? { ...s, ...p } : s)))
  let n = 0
  const order = sets.map((s) => ({
    id: s.id,
    type: s.set_type,
    badge: String(s.set_type === 'working' ? ++n : n),
    weight: s.weight,
    reps: s.reps,
  }))
  return (
    <div className="card space-y-1">
      {sets.map((s, i) => (
        <CompactSetRow
          key={s.id}
          set={s}
          exercise={ex}
          badge={order[i].badge}
          prev={{ weight: 95, reps: 5 } as never}
          onDone={() => {}}
          onMove={{ up: () => {}, down: () => {} }}
          order={order}
          onMoveTo={() => {}}
          onDuplicate={() => {}}
        />
      ))}
    </div>
  )
}
show(<Rows />)
