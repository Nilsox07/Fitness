import { describe, expect, it } from 'vitest'
import { feedWeek } from './feedSummary'

// Donnerstag, 10.12.2026 → Woche ab Montag, 7.12.
const today = '2026-12-10'
const at = (d: string) => `${d}T12:00:00`

describe('Aktivitäten: Woche auf einen Blick', () => {
  it('zählt Trainings von Freunden, Rekorde aller und aktive Freunde – nur diese Woche', () => {
    const r = feedWeek(
      [
        { user_id: 'f1', kind: 'workout', created_at: at('2026-12-10'), author_name: 'Lena' },
        { user_id: 'f1', kind: 'workout', created_at: at('2026-12-08'), author_name: 'Lena' },
        { user_id: 'f1', kind: 'pr', created_at: at('2026-12-08'), author_name: 'Lena' },
        { user_id: 'f2', kind: 'workout', created_at: at('2026-12-07'), author_name: 'Jonas' },
        { user_id: 'f3', kind: 'streak', created_at: at('2026-12-09'), author_name: 'Mia' },
        { user_id: 'me', kind: 'workout', created_at: at('2026-12-09') },
        { user_id: 'me', kind: 'pr', created_at: at('2026-12-09') },
        // letzte Woche
        { user_id: 'f2', kind: 'workout', created_at: at('2026-12-06'), author_name: 'Jonas' },
        { user_id: 'f2', kind: 'pr', created_at: at('2026-12-06'), author_name: 'Jonas' },
      ],
      'me',
      today,
    )
    expect(r).toEqual({ workouts: 3, prs: 2, activeFriends: 3, top: 'Lena' })
  })

  it('leer: alles 0, niemand vorne', () => {
    expect(feedWeek([], 'me', today)).toEqual({ workouts: 0, prs: 0, activeFriends: 0, top: null })
    const onlyStreak = feedWeek([{ user_id: 'f3', kind: 'streak', created_at: at('2026-12-09') }], 'me', today)
    expect(onlyStreak.top).toBeNull()
    expect(onlyStreak.activeFriends).toBe(1)
  })
})
