import { useMemo } from 'react'
import { ChevronRight } from 'lucide-react'
import { BigNum } from '../ui/f2'
import type { FoodEntry, SetWithDate } from '../../types'
import { frequencyStats } from '../../lib/analytics'
import { rankForSessions } from '../../lib/gamification'
import { mascotStageIndex } from '../../lib/cosmetics'
import { Buddy } from '../buddy/Buddy'
import { buddyLevelInfo } from '../../lib/buddyLevel'
import { useNutritionSettings } from '../../hooks/useNutrition'
import { useMyProfile } from '../../hooks/useSocial'
import { enter } from '../home/motion'

function todayLocal(): string {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

/** Profil-Hauptkarte: Buddy, Name, Level mit XP-Balken und drei Kennzahlen. Tippen → Erfolge. */
export function ProfileHeader({
  sets,
  foodEntries,
  skin,
  email,
  showNutrition,
  onOpen,
}: {
  sets: SetWithDate[]
  foodEntries: FoodEntry[]
  skin: string
  email: string | undefined
  showNutrition: boolean
  onOpen: () => void
}) {
  const { data: profile } = useMyProfile()
  const { data: settings } = useNutritionSettings()

  const g = useMemo(() => {
    const freq = frequencyStats([...new Set(sets.map((s) => s.date))])
    return {
      sessions: freq.totalSessions,
      weekStreak: freq.weekStreak,
      rank: rankForSessions(freq.totalSessions).title,
    }
  }, [sets])

  // Ein Level für alles: Training (+ Ernährung, wenn aktiv).
  const level = useMemo(
    () =>
      buddyLevelInfo({
        sets,
        foodEntries,
        proteinTarget: settings?.protein_target ?? 0,
        showNutrition,
        today: todayLocal(),
      }),
    [sets, foodEntries, settings?.protein_target, showNutrition],
  )

  const name = profile?.display_name || email?.split('@')[0] || 'Athlet'
  const toNext = Math.max(0, level.xpForLevel - level.xpInLevel)

  const stats: { v: number; l: string }[] = [
    { v: g.sessions, l: 'Trainings' },
    { v: g.weekStreak, l: g.weekStreak === 1 ? 'Woche Serie' : 'Wochen Serie' },
    { v: level.xp, l: 'XP gesamt' },
  ]

  return (
    <button
      type="button"
      onClick={onOpen}
      style={enter(1)}
      className="hero press block w-full bg-cocoa p-5 text-left text-bg dark:bg-sand-light dark:text-cocoa"
      aria-label={`Erfolge öffnen – Level ${level.level}`}
    >
      <div className="flex items-center gap-3">
        <Buddy
          size={68}
          stage={mascotStageIndex(g.sessions)}
          skin={skin}
          mood={g.weekStreak >= 2 ? 'proud' : 'happy'}
          className="-my-1 -ml-1 shrink-0"
        />
        <div className="min-w-0 flex-1">
          <div className="truncate text-[24px] font-bold leading-tight tracking-[-0.03em]">{name}</div>
          {email && <div className="truncate text-[13px] text-bg/60 dark:text-cocoa-light">{email}</div>}
        </div>
        <ChevronRight size={18} className="shrink-0 opacity-50" />
      </div>

      {/* Level + XP */}
      <div className="mt-5 flex items-end justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate text-[13px] font-medium text-bg/60 dark:text-cocoa-light">{g.rank}</p>
          <BigNum value={`Level ${level.level}`} size="lg" className="mt-1" />
        </div>
        <p className="tabular shrink-0 pb-0.5 text-[13px] text-bg/60 dark:text-cocoa-light">
          noch {toNext.toLocaleString('de-DE')} XP
        </p>
      </div>
      <div className="mt-3 h-2.5 overflow-hidden rounded-full bg-bg/15 dark:bg-cocoa/10">
        <div
          className="anim-grow-x h-full rounded-full bg-brand"
          style={{ width: `${Math.max(3, Math.min(100, level.progress))}%`, animationDelay: '150ms' }}
        />
      </div>

      <div className="mt-5 grid grid-cols-3 gap-2">
        {stats.map((s, i) => (
          <div key={s.l} className="anim-rise min-w-0" style={{ animationDelay: `${200 + i * 60}ms` }}>
            <BigNum value={s.v.toLocaleString('de-DE')} size="sm" />
            <div className="mt-1 truncate text-[12px] text-bg/60 dark:text-cocoa-light">{s.l}</div>
          </div>
        ))}
      </div>
    </button>
  )
}
