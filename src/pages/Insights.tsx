import { useState } from 'react'
import { Info } from 'lucide-react'
import { useHeroBuddy } from '../components/home/useHeroBuddy'
import { enter } from '../components/home/motion'
import { ProgressHeader, SectionLabel } from '../components/progress/ProgressHeader'
import { Hero, HeroChip, HERO_SUB } from '../components/health/ui'
import { InsightList } from '../components/insights/InsightList'
import { JournalTip } from '../components/journal/JournalTip'
import { useInsights } from '../hooks/useInsights'
import { usePrefs } from '../lib/prefs'
import { INSIGHT_GROUPS, groupLabel, insightsEmptyText, topInsights, type Insight } from '../lib/insights'

/**
 * Fortschritt → Erkenntnisse: oben die wichtigste Erkenntnis (mit „du gegen sonst“), darunter der Rest
 * nach Bereichen – jede Erkenntnis nur einmal.
 */
export default function Insights() {
  const heroBuddy = useHeroBuddy('insights')
  const { hasWatch, showNutrition } = usePrefs()
  const { insights, loading } = useInsights()
  const top = topInsights(insights, 1)[0] ?? null
  const rest = insights.filter((x) => x !== top)
  const groups = INSIGHT_GROUPS.map((g) => ({
    ...g,
    items: rest.filter((x) => x.group === g.key).sort((a, b) => b.priority - a.priority),
  })).filter((g) => g.items.length > 0)

  if (loading) return <div className="h-64 animate-pulse rounded-[30px] bg-sand" />

  return (
    <div className="space-y-4">
      <ProgressHeader title="Erkenntnisse" subtitle="Aus deinen Daten" />

      <Hero
        buddy={heroBuddy}
        overline={top ? 'Wichtigste Erkenntnis' : 'Erkenntnisse'}
        right={top && <HeroChip>{groupLabel(top.group)}</HeroChip>}
      >
        {top ? (
          <TopInsight insight={top} />
        ) : (
          <p className="mt-2 text-[30px] font-bold leading-tight tracking-[-0.035em]">Noch zu wenig Daten</p>
        )}
      </Hero>

      {/* Liste leer: ein Satz in heller Karte (auch damit nicht zwei dunkle Karten aufeinander folgen) */}
      {groups.length === 0 && (
        <p className="card text-sm text-cocoa-light" style={enter(2)}>
          {top ? 'Mit jeder Woche Daten kommen mehr Erkenntnisse dazu.' : insightsEmptyText(hasWatch, showNutrition)}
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

/** Die wichtigste Erkenntnis groß: Aussage, was das heißt (Erklärung beim Antippen) und „du gegen sonst“. */
function TopInsight({ insight: x }: { insight: Insight }) {
  const [open, setOpen] = useState(false)
  const c = x.compare
  const max = c ? Math.max(c.a.value, c.b.value, 1) : 1
  return (
    <>
      <p className="mt-2 text-[24px] font-bold leading-[1.15] tracking-[-0.025em]">{x.title}</p>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className={`mt-2 flex items-start gap-1.5 text-left text-[14px] leading-snug ${HERO_SUB}`}
      >
        <span>{x.sub}</span>
        <Info size={14} className="mt-[3px] shrink-0 opacity-70" aria-label="Mehr erfahren" />
      </button>
      {open && <p className={`anim-fade mt-1.5 text-xs leading-snug ${HERO_SUB}`}>{x.info}</p>}
      {c && (
        <div className="mt-4 space-y-2.5 border-t border-bg/10 pt-4 dark:border-sand-dark/50">
          {[c.a, c.b].map((p, i) => (
            <div key={i} className="grid grid-cols-[6.75rem_1fr_auto] items-center gap-3">
              <span className={`truncate text-[13px] ${HERO_SUB}`}>{p.label}</span>
              <span className="h-2 overflow-hidden rounded-full bg-bg/10 dark:bg-white/10">
                <span
                  className={`anim-grow-x block h-full rounded-full ${i === 0 ? 'bg-brand' : 'bg-bg/45 dark:bg-cocoa-light/60'}`}
                  style={{ width: `${Math.max(4, (p.value / max) * 100)}%` }}
                />
              </span>
              <span className="tabular text-right text-[14px] font-semibold">{p.text}</span>
            </div>
          ))}
        </div>
      )}
    </>
  )
}
