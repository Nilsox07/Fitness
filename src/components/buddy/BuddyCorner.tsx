import { useEffect, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { BuddyButton } from './BuddyButton'
import { BuddyNotice } from './BuddyNotice'
import { openBuddySheet } from './BuddySheet'
import { hideTip, isTipHidden, usePageTips } from './BuddyTip'
import { useAiGate } from '../../hooks/usePremium'
import { useWorkoutViewActive } from '../../lib/workoutView'
import { useOverlayOpen } from '../../lib/backStack'
import { mayNudge, noteNudge, parseNudgeLog, tipPageFor } from '../../lib/buddyNudge'
import type { Tip } from '../../lib/buddyTips'

const LOG_KEY = 'buddy_nudge_log'
/** Hinweise, die eine Seite schon selbst zeigt (z. B. Einladen-Kachel auf Community) */
const SKIP: Partial<Record<string, string[]>> = { social: ['social-invite', 'social-tip'] }
/** Kurz warten, bis die Seite steht – dann meldet sich Buddy */
const DELAY_MS = 1600

function readLog(day: string) {
  try {
    return parseNudgeLog(localStorage.getItem(LOG_KEY), day)
  } catch {
    return parseNudgeLog(null, day)
  }
}
function writeLog(log: ReturnType<typeof parseNudgeLog>) {
  try {
    localStorage.setItem(LOG_KEY, JSON.stringify(log))
  } catch {
    /* ohne Speicher: höchstens öfter */
  }
}

/**
 * Buddy-Knopf neben der Menüleiste mit seinen Hinweisen: Hat Buddy zur Seite etwas Konkretes, kommt
 * einmal eine Mitteilung von oben (`BuddyNotice` – wegwischbar, verschwindet von selbst; höchstens 3× am
 * Tag, jeder Hinweis nur einmal). Danach zeigt ein Punkt am Knopf, dass im Buddy-Sheet ein Hinweis
 * wartet. Nie fest in der Seite, nie während des Trainings oder über einem offenen Fenster.
 */
export function BuddyCorner({ surface }: { surface: string }) {
  const { pathname, search } = useLocation()
  const navigate = useNavigate()
  const gate = useAiGate()
  const working = useWorkoutViewActive()
  const overlay = useOverlayOpen()
  const page = tipPageFor(pathname, search)
  const { tips, day, loading } = usePageTips(page)
  const [, setHidden] = useState(0)
  const skip = (page && SKIP[page]) || []
  const tip = page ? (tips.find((t) => !skip.includes(t.key) && !isTipHidden(t.key, day)) ?? null) : null
  const [shown, setShown] = useState<Tip | null>(null)

  // Seitenwechsel, Training oder ein offenes Fenster: Mitteilung weg
  useEffect(() => setShown(null), [pathname, search])
  useEffect(() => {
    if (working || overlay) setShown(null)
  }, [working, overlay])

  // Einmal melden, wenn ein neuer Hinweis passt
  const key = tip?.key ?? null
  useEffect(() => {
    if (!key || loading || working || overlay || shown) return
    if (!mayNudge(readLog(day), key, Date.now())) return
    const id = window.setTimeout(() => {
      const current = tip
      if (!current || !mayNudge(readLog(day), current.key, Date.now())) return
      writeLog(noteNudge(readLog(day), current.key, Date.now()))
      setShown(current)
    }, DELAY_MS)
    return () => window.clearTimeout(id)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, loading, working, overlay, day, pathname])

  const openAsk = (t: Tip) => {
    if (t.ask && (gate.canUse || gate.locked)) {
      if (gate.requirePlus()) openBuddySheet(t.ask)
    } else openBuddySheet()
  }

  return (
    <>
      {shown && (
        <BuddyNotice
          key={shown.key}
          tip={shown}
          onDone={() => setShown(null)}
          onAction={(to) => navigate(to)}
          onLater={() => {
            hideTip(shown.key, day)
            setHidden((n) => n + 1)
          }}
          onOpen={() => openAsk(shown)}
        />
      )}
      <BuddyButton className={surface} dot={!!tip && !shown && !working} />
    </>
  )
}
