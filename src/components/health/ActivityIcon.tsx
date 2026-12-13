import {
  Bike,
  Footprints,
  Mountain,
  PersonStanding,
  Sailboat,
  WavesHorizontal,
  Zap,
  type LucideIcon,
} from 'lucide-react'
import type { ActivityType } from '../../types'

/** Ausdauer-Art als Symbol (F2: Symbole statt Emojis). */
export const ACTIVITY_ICON: Record<ActivityType, LucideIcon> = {
  run: Footprints,
  ride: Bike,
  walk: PersonStanding,
  hike: Mountain,
  swim: WavesHorizontal,
  row: Sailboat,
  other: Zap,
}

export function ActivityIcon({
  type,
  size = 14,
  className = '',
}: {
  type: ActivityType
  size?: number
  className?: string
}) {
  const Icon = ACTIVITY_ICON[type] ?? Zap
  return <Icon size={size} strokeWidth={2.2} className={className} aria-hidden />
}
