import { useHeroBuddy } from '../components/home/useHeroBuddy'
import { enter } from '../components/home/motion'
import { ProgressHeader, SectionLabel } from '../components/progress/ProgressHeader'
import { Hero, HeroPill, HeroStats } from '../components/health/ui'
import { InsightList } from '../components/insights/InsightList'
import { JournalTip } from '../components/journal/JournalTip'
import { useInsights } from '../hooks/useInsights'
import { usePrefs } from '../lib/prefs'
import { INSIGHT_GROUPS } from '../lib/insights'

/** Fortschritt → Erkenntnisse: alles, was deine Daten hergeben – gruppiert, Wichtigstes zuerst. */
export default function Insights() {
  const heroBuddy = useHeroBuddy('insights')
  const { hasWatch } = usePrefs()
  const { insights, loading } = useInsights()
  const hints = insights.filter((x) => x.tone === 'hint').length
  const good = insights.filter((x) => x.tone === 'good').length
  // Wichtigstes zuerst: in jedem Bereich nach Wichtigkeit, die Bereiche nach ihrer wichtigsten Erkenntnis
  const groups = INSIGHT_GROUPS.map((g) => ({
    ...g,
    items: insights.filter((x) => x.group === g.key).sort((a, b) => b.priority - a.priority),
  }))
    .filter((g) => g.items.length > 0)
    .sort((a, b) => b.items[0].priority - a.items[0].priority)

  if (loading) return <div className="h-64 animate-pulse rounded-[30px] bg-sand" />

  return (
    <div className="space-y-4">
      <ProgressHeader title="Erkenntnisse" subtitle="Aus deinen Daten" />

      <Hero
        buddy={heroBuddy}
        overline="Muster in deinen Daten"
        value={insights.length}
        unit={insights.length === 1 ? 'Erkenntnis' : 'Erkenntnisse'}
      >
        {insights.length > 0 && (
          <HeroStats>
            <HeroPill
              value={hints}
              label={hints === 1 ? 'Hinweis' : 'Hinweise'}
              icon={<span className="h-2 w-2 rounded-full bg-gold" aria-hidden />}
            />
            <HeroPill
              value={good}
              label="läuft gut"
              icon={<span className="h-2 w-2 rounded-full bg-good" aria-hidden />}
            />
            <HeroPill value={groups.length} label={groups.length === 1 ? 'Bereich' : 'Bereiche'} />
          </HeroStats>
        )}
      </Hero>

      {insights.length === 0 && (
        <p className="card text-sm text-cocoa-light">
          {hasWatch
            ? 'Noch zu wenig Daten. Nach ein paar Wochen mit Uhr, Training und Gewicht erscheinen hier deine Muster.'
            : 'Trage ein paar Wochen Essen und Gewicht ein – dann rechnet die App deinen echten Verbrauch aus.'}
        </p>
      )}

      {groups.map((g, i) => (
        <section key={g.key} style={enter(i + 2)}>
          <SectionLabel>{g.label}</SectionLabel>
          <InsightList items={g.items} />
        </section>
      ))}

      {/* Muster aus dem Journal als dunkle Tipp-Kachel – Querverweis ganz unten */}
      <JournalTip style={enter(groups.length + 2)} />

      {insights.length > 0 && (
        <p className="px-1 text-[11px] text-cocoa-muted">Schätzungen, keine medizinische Diagnose.</p>
      )}
    </div>
  )
}
