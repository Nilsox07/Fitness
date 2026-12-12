// Fortschritt → Journal: Gewohnheiten abhaken und sehen, was deinen Schlaf und deine Erholung verändert.

import { useHeroBuddy } from '../components/home/useHeroBuddy'
import { enter } from '../components/home/motion'
import { ProgressHeader, SectionLabel } from '../components/progress/ProgressHeader'
import { Capsules, HERO_SUB, Hero } from '../components/health/ui'
import { JournalCheckIn } from '../components/journal/JournalCheckIn'
import { HabitImpactList, impactLine } from '../components/journal/HabitImpactList'
import { InfoTip } from '../components/ui/InfoTip'
import { useJournal } from '../hooks/useJournal'
import { useJournalImpacts } from '../hooks/useRecovery'
import { useUserPrefs } from '../hooks/usePrefsSync'
import { usePrefs } from '../lib/prefs'
import { localDate, shiftDate } from '../lib/day'

const WD = ['M', 'D', 'M', 'D', 'F', 'S', 'S']
import { JOURNAL_HABITS, MIN_TOTAL, habitLabel, journalStreak, trackedHabits } from '../lib/journal'
import { count } from '../lib/plural'

export default function Journal() {
  const heroBuddy = useHeroBuddy('journal')
  const { hasWatch } = usePrefs()
  const { prefs, save } = useUserPrefs()
  const { data: entries = [] } = useJournal()
  const { impacts } = useJournalImpacts()
  const today = localDate()
  const streak = journalStreak(entries, today)
  const days = Array.from({ length: 14 }, (_, i) => shiftDate(today, i - 13))
  const tracked = trackedHabits(prefs.journalHabits)
  const found = impacts.filter((h) => h.status === 'ready' && h.main)
  const top = found[0]
  const logged = entries.filter((e) => e.tags.length || e.feel != null).length

  const toggleHabit = (id: string) => {
    const next = tracked.includes(id) ? tracked.filter((x) => x !== id) : [...tracked, id]
    void save({ journalHabits: next })
  }

  return (
    <div className="space-y-4">
      <ProgressHeader title="Journal" subtitle={hasWatch ? 'Gewohnheiten & Schlaf' : 'Gewohnheiten & Gefühl'} />

      <Hero
        buddy={heroBuddy}
        index={1}
        overline="Journal"
        value={streak}
        unit={streak === 1 ? 'Tag in Folge' : 'Tage in Folge'}
      >
        <p className="mt-3 text-[15px] font-semibold leading-snug">
          {top
            ? `${habitLabel(top.habit)}: ${impactLine(top)}`
            : logged < MIN_TOTAL
              ? `Noch ${MIN_TOTAL - logged} Tage eintragen – dann siehst du, was dich beeinflusst.`
              : 'Bisher kein deutlicher Einfluss – trag weiter ein.'}
        </p>
        {/* Letzte 14 Tage: Höhe = wie ausgeruht, heute in Akzentfarbe */}
        <Capsules
          dark
          className="mt-5"
          height={60}
          max={5}
          values={days.map((d) => {
            const e = entries.find((x) => x.date === d)
            return e?.feel ?? (e && e.tags.length > 0 ? 1 : null)
          })}
          active={entries.some((e) => e.date === today && (e.tags.length > 0 || e.feel != null)) ? 13 : -1}
          labels={days.map((d) => WD[(new Date(d + 'T12:00:00').getDay() + 6) % 7])}
          ariaLabel="Journal der letzten 14 Tage"
        />
        <p className={`mt-3 text-[12px] ${HERO_SUB}`}>
          {count(logged, 'Tag', 'Tage')} eingetragen · {found.length} {found.length === 1 ? 'Einfluss' : 'Einflüsse'}{' '}
          gefunden
        </p>
      </Hero>

      <section style={enter(2)}>
        <SectionLabel>Eintragen</SectionLabel>
        <div className="card">
          <JournalCheckIn />
        </div>
      </section>

      <section style={enter(3)}>
        <SectionLabel>{hasWatch ? 'Was deinen Schlaf beeinflusst' : 'Was dein Gefühl beeinflusst'}</SectionLabel>
        <HabitImpactList impacts={impacts} />
        <InfoTip
          className="mt-2 px-1 text-[11px] text-cocoa-muted"
          info={`Verglichen werden die Morgen nach Tagen mit und ohne Gewohnheit (letzte 60 Tage, je mindestens 3 Tage). ${
            hasWatch
              ? 'Gezählt werden Schlafdauer, Tiefschlaf, HRV, Ruhepuls, Tagesform und dein Gefühl.'
              : 'Ohne Uhr zählt, wie ausgeruht du dich morgens fühlst. Mit Uhr kommen Schlaf, HRV und Ruhepuls dazu.'
          } Das zeigt Zusammenhänge, keine Beweise – aber oft sehr deutliche.`}
        >
          So wird verglichen
        </InfoTip>
      </section>

      <section style={enter(4)}>
        <SectionLabel>Was du abfragst</SectionLabel>
        <div className="card flex flex-wrap gap-2">
          {JOURNAL_HABITS.filter((h) => !h.auto).map((h) => {
            const on = tracked.includes(h.id)
            return (
              <button
                key={h.id}
                onClick={() => toggleHabit(h.id)}
                aria-pressed={on}
                title={h.hint}
                className={`min-h-[2.5rem] rounded-[10px] px-3.5 text-sm font-semibold transition-colors duration-200 active:scale-95 ${
                  on ? 'bg-cocoa text-bg' : 'bg-sand text-cocoa-light'
                }`}
              >
                {h.label}
              </button>
            )
          })}
        </div>
        <p className="mt-2 px-1 text-[11px] text-cocoa-muted">Krafttraining zählt automatisch.</p>
      </section>
    </div>
  )
}
