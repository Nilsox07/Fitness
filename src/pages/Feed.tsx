import { useMemo, useState, type ReactNode } from 'react'
import { Dumbbell, Sparkles, UserPlus, Utensils } from 'lucide-react'
import { useAuth } from '../lib/auth'
import { usePrefs } from '../lib/prefs'
import { dayLabel, localDate } from '../lib/day'
import { DigestList } from '../components/feed/ActivityCard'
import { useAuthorLookup } from '../components/feed/useAuthorLookup'
import { MyBuddy } from '../components/buddy/MyBuddy'
import { FilterChips, PageHeader, SectionTitle } from '../components/community/ui'
import { buildDigest, enter, matchesFilter, shortName, type FeedFilter } from '../components/community/communityUtils'
import { useActivities, type Activity } from '../hooks/useFeed'
import { BigNum } from '../components/ui/f2'
import { feedWeek } from '../lib/feedSummary'
import { AddFriendSheet } from '../components/social/AddFriendSheet'
import { InviteTile } from '../components/social/InviteTile'

export default function Feed() {
  return <FeedNew />
}

/** Neues Design: Aktivitäten nach Tagen gruppiert, gleiche Karten wie in der Community. */
function FeedNew() {
  const { showNutrition } = usePrefs()
  const { user } = useAuth()
  const { data: activities, isLoading } = useActivities()
  const authorOf = useAuthorLookup()
  const [filter, setFilter] = useState<FeedFilter>('all')
  // Ernährung ausgeblendet → kein Ernährungs-Filter
  const active: FeedFilter = !showNutrition && filter === 'food' ? 'fitness' : filter

  // Gleicher ruhiger Feed wie in der Community: Freunde pro Tag gebündelt, von dir nur Höhepunkte.
  const groups = useMemo(() => {
    const out: { day: string; items: { primary: Activity; extras: Activity[] }[] }[] = []
    const filtered = (activities ?? []).filter((a) => matchesFilter(a.kind, active))
    for (const d of buildDigest(filtered, user?.id)) {
      const day = localDate(new Date(d.primary.created_at))
      const last = out[out.length - 1]
      if (last && last.day === day) last.items.push(d)
      else out.push({ day, items: [d] })
    }
    return out
  }, [activities, active, user?.id])
  const count = groups.reduce((s, g) => s + g.items.length, 0)
  const week = useMemo(() => feedWeek(activities ?? [], user?.id), [activities, user?.id])
  const [addOpen, setAddOpen] = useState(false)

  const options: { value: FeedFilter; label: string; icon: ReactNode }[] = [
    { value: 'all', label: 'Alle', icon: <Sparkles size={14} /> },
    { value: 'fitness', label: 'Training', icon: <Dumbbell size={14} /> },
    ...(showNutrition ? [{ value: 'food' as const, label: 'Ernährung', icon: <Utensils size={14} /> }] : []),
  ]

  return (
    <div className="space-y-5">
      <PageHeader title="Aktivitäten" subtitle={isLoading ? 'Lädt…' : 'Freunde & deine Höhepunkte'} style={enter(0)} />

      {/* Hauptkarte: die Woche deiner Freunde auf einen Blick */}
      {(activities?.length ?? 0) > 0 && (
        <section className="hero bg-cocoa p-5 text-bg dark:bg-sand-light dark:text-cocoa" style={enter(1)}>
          <div className="flex items-baseline justify-between gap-3">
            <p className="text-[13px] font-medium text-bg/60 dark:text-cocoa-light">Diese Woche</p>
            {week.top && (
              <p className="truncate text-[13px] text-bg/60 dark:text-cocoa-light">
                Vorne: <span className="font-semibold text-bg dark:text-cocoa">{shortName(week.top)}</span>
              </p>
            )}
          </div>
          <BigNum
            value={week.workouts}
            unit={week.workouts === 1 ? 'Training von Freunden' : 'Trainings von Freunden'}
            size="xl"
            className="mt-1"
          />
          <div className="mt-4 grid grid-cols-2 gap-3">
            <div>
              <BigNum value={week.prs} size="sm" />
              <p className="mt-1 text-[12px] text-bg/60 dark:text-cocoa-light">
                {week.prs === 1 ? 'neuer Rekord' : 'neue Rekorde'}
              </p>
            </div>
            <div>
              <BigNum value={week.activeFriends} size="sm" />
              <p className="mt-1 text-[12px] text-bg/60 dark:text-cocoa-light">
                {week.activeFriends === 1 ? 'Freund aktiv' : 'Freunde aktiv'}
              </p>
            </div>
          </div>
        </section>
      )}

      <div style={enter(2)}>
        <FilterChips value={active} options={options} onChange={setFilter} label="Aktivitäten filtern" />
      </div>

      {groups.map((g, i) => (
        <section key={g.day} style={enter(Math.min(i, 4) + 3)}>
          <SectionTitle right={`${g.items.length}`}>{dayLabel(g.day)}</SectionTitle>
          <DigestList digests={g.items} authorOf={authorOf} />
        </section>
      ))}

      {!isLoading && count === 0 && (
        <div className="card anim-rise flex flex-col items-center gap-3 px-5 py-8 text-center">
          <MyBuddy size={72} mood="sleepy" />
          <div>
            <p className="font-semibold">Noch nichts los</p>
            <p className="mt-0.5 text-sm text-cocoa-light">
              {active === 'food'
                ? 'Teile ein Rezept oder füg Freunde hinzu.'
                : 'Schließ ein Training ab oder füg Freunde hinzu.'}
            </p>
          </div>
          <button className="btn h-11 gap-2 bg-cocoa px-5 text-sm text-bg" onClick={() => setAddOpen(true)}>
            <UserPlus size={16} /> Freund einladen
          </button>
        </div>
      )}

      {/* Selten gebraucht, ganz unten: weitere Freunde einladen */}
      {count > 0 && <InviteTile onAdd={() => setAddOpen(true)} style={enter(7)} />}

      {addOpen && <AddFriendSheet onClose={() => setAddOpen(false)} />}
    </div>
  )
}
