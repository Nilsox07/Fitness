// Aktivitäten › Hauptkarte: was diese Woche (Mo–So) bei deinen Freunden los war. Reine Logik, testbar.

import { localDate } from './day'
import { weekStartOf } from './stakes'

export interface FeedItem {
  user_id: string
  kind: string
  created_at: string
  author_name?: string | null
}

export interface FeedWeek {
  /** Trainings von Freunden */
  workouts: number
  /** Neue Rekorde (Freunde und du) */
  prs: number
  /** Freunde mit mindestens einem Eintrag */
  activeFriends: number
  /** Fleißigste Person unter den Freunden (meiste Trainings), sonst null */
  top: string | null
}

const isWorkout = (k: string) => /workout|training/i.test(k)
const isPr = (k: string) => /^pr$|record|rekord/i.test(k)

export function feedWeek(items: readonly FeedItem[], meId: string | undefined, today = localDate()): FeedWeek {
  const start = weekStartOf(today)
  const week = items.filter((a) => {
    const d = localDate(new Date(a.created_at))
    return d >= start && d <= today
  })
  const friends = week.filter((a) => a.user_id !== meId)
  const perFriend = new Map<string, { n: number; name: string | null }>()
  for (const a of friends) {
    const e = perFriend.get(a.user_id) ?? { n: 0, name: a.author_name ?? null }
    if (isWorkout(a.kind)) e.n++
    perFriend.set(a.user_id, e)
  }
  const best = [...perFriend.values()].sort((a, b) => b.n - a.n)[0]
  return {
    workouts: friends.filter((a) => isWorkout(a.kind)).length,
    prs: week.filter((a) => isPr(a.kind)).length,
    activeFriends: perFriend.size,
    top: best && best.n > 0 ? best.name : null,
  }
}
