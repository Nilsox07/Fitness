// Dunkle Tipp-Kachel „Aus deinem Journal“: der stärkste gefundene Einfluss – oder die Einladung zum Eintragen.
// Steht weiter unten auf Schlaf und Erkenntnisse und führt ins Journal.

import type { CSSProperties } from 'react'
import { useNavigate } from 'react-router-dom'
import { NotebookPen } from 'lucide-react'
import { useJournal } from '../../hooks/useJournal'
import { useJournalImpacts } from '../../hooks/useRecovery'
import { usePrefs } from '../../lib/prefs'
import { MIN_TOTAL, habitLabel } from '../../lib/journal'
import { Ink, INK_SUB } from '../health/Ink'
import { impactLine } from './HabitImpactList'

export function JournalTip({ style }: { style?: CSSProperties }) {
  const navigate = useNavigate()
  const { hasWatch } = usePrefs()
  const { data: entries = [] } = useJournal()
  const { impacts } = useJournalImpacts()
  const top = impacts.find((h) => h.status === 'ready' && h.main)
  const logged = entries.filter((e) => e.tags.length || e.feel != null).length
  return (
    <Ink label="Aus deinem Journal" onClick={() => navigate('/journal')} style={style}>
      <span className="flex items-center gap-3">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-[14px] bg-bg/10 dark:bg-white/10">
          <NotebookPen size={18} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[16px] font-bold leading-snug">
            {top ? habitLabel(top.habit) : hasWatch ? 'Was beeinflusst deinen Schlaf?' : 'Was beeinflusst dein Gefühl?'}
          </span>
          <span className={`block truncate text-[13px] ${INK_SUB}`}>
            {top
              ? impactLine(top)
              : logged < MIN_TOTAL
                ? `Noch ${MIN_TOTAL - logged} ${MIN_TOTAL - logged === 1 ? 'Tag' : 'Tage'} eintragen`
                : 'Gewohnheiten antippen – zwei Sekunden'}
          </span>
        </span>
      </span>
    </Ink>
  )
}
