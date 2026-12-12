import { useMemo } from 'react'
import { ShareImageSheet } from './ShareImageSheet'
import { useAllSets } from '../../hooks/useWorkouts'
import { sessionDates } from '../../lib/analytics'
import type { BuddyMood } from '../../lib/buddyMood'
import { weekShape, workoutCard, type ShareContent } from '../../lib/shareCard'

/** Training teilen (Abschluss, Verlauf): Volumen groß, die Woche als Säulen – im einheitlichen Teilen-Sheet. */
export function ShareSheet({
  content,
  mood = 'proud',
  filename,
  onClose,
}: {
  content: ShareContent
  mood?: BuddyMood
  filename: string
  onClose: () => void
}) {
  const { data: sets } = useAllSets()
  const day = content.facts?.day
  const trained = useMemo(() => (sets ? sessionDates(sets) : null), [sets])
  const card = useMemo(
    () => workoutCard(content, day ? weekShape(day, [...(trained ?? []), day]) : null),
    [content, day, trained],
  )
  return (
    <ShareImageSheet
      title="Training teilen"
      card={card}
      filename={filename}
      mood={mood}
      kind="training"
      onClose={onClose}
    />
  )
}
