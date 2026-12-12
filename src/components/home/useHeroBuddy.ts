import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useBuddy } from '../buddy/useBuddy'
import { hideTip, isTipHidden, usePageTips } from '../buddy/BuddyTip'
import { openBuddySheet } from '../buddy/BuddySheet'
import { useAiGate } from '../../hooks/usePremium'
import type { TipPage } from '../../lib/buddyTips'
import type { HeroBuddyData } from './HeroBuddy'

/**
 * Buddy-Hinweis einer Seite: der wichtigste passende Tipp aus den echten Daten (mit Knopf für die Handlung).
 * „Später“ blendet ihn für heute aus – dann kommt der nächste passende oder keiner. Antippen öffnet Buddy
 * mit der KI-Frage zum Tipp. `generic` = Tipp-Schlüssel, die auf dieser Seite nicht gezeigt werden.
 */
export function useHeroBuddy(page: TipPage, generic: string[] = []): HeroBuddyData {
  const buddy = useBuddy()
  const { tips, day } = usePageTips(page)
  const [, setHidden] = useState(0)
  const navigate = useNavigate()
  const gate = useAiGate()
  const tip = tips.find((t) => !generic.includes(t.key) && !isTipHidden(t.key, day))
  if (!tip) return { ...buddy, fromTip: false }
  const ask = tip.ask
  const onLine =
    ask && (gate.canUse || gate.locked)
      ? () => {
          if (gate.requirePlus()) openBuddySheet(ask)
        }
      : () => openBuddySheet()
  return {
    ...buddy,
    line: tip.text,
    sub: tip.sub,
    mood: tip.mood,
    onLine,
    action: tip.action ? { label: tip.action.label, run: () => navigate(tip.action!.to) } : undefined,
    onLater: () => {
      hideTip(tip.key, day)
      setHidden((n) => n + 1)
    },
    fromTip: true,
  }
}
