import { useEffect, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { X } from 'lucide-react'
import { BuddyButton } from './BuddyButton'
import { openBuddySheet } from './BuddySheet'
import { hideTip, isTipHidden, usePageTips } from './BuddyTip'
import { useAiGate } from '../../hooks/usePremium'
import { useWorkoutViewActive } from '../../lib/workoutView'
import { mayNudge, noteNudge, parseNudgeLog, tipPageFor } from '../../lib/buddyNudge'
import type { Tip } from '../../lib/buddyTips'

const LOG_KEY = 'buddy_nudge_log'
/** Hinweise, die eine Seite schon selbst zeigt (z. B. Einladen-Kachel auf Community) */
const SKIP: Partial<Record<string, string[]>> = { social: ['social-invite', 'social-tip'] }
/** Kurz warten, bis die Seite steht – dann meldet sich Buddy */
const DELAY_MS = 1600
/** Popup verschwindet von selbst */
const SHOW_MS = 9000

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
 * Buddy-Knopf neben der Menüleiste mit seinen Hinweisen: Hat Buddy zur Seite etwas Konkretes, meldet er
 * sich einmal kurz als Sprechblase über dem Knopf (höchstens 3× am Tag, jeder Hinweis nur einmal) und
 * verschwindet wieder. Danach zeigt ein Punkt am Knopf, dass im Buddy-Sheet ein Hinweis wartet.
 * Nie fest in der Seite, nie während des Trainings.
 */
export function BuddyCorner({ surface }: { surface: string }) {
  const { pathname, search } = useLocation()
  const navigate = useNavigate()
  const gate = useAiGate()
  const working = useWorkoutViewActive()
  const page = tipPageFor(pathname, search)
  const { tips, day, loading } = usePageTips(page)
  const [, setHidden] = useState(0)
  const skip = (page && SKIP[page]) || []
  const tip = page ? (tips.find((t) => !skip.includes(t.key) && !isTipHidden(t.key, day)) ?? null) : null
  const [shown, setShown] = useState<Tip | null>(null)

  // Seitenwechsel: offenes Popup schließen
  useEffect(() => setShown(null), [pathname, search])

  // Einmal kurz melden, wenn ein neuer Hinweis passt
  const key = tip?.key ?? null
  useEffect(() => {
    if (!key || loading || working || shown) return
    if (!mayNudge(readLog(day), key, Date.now())) return
    const id = window.setTimeout(() => {
      const current = tip
      if (!current || !mayNudge(readLog(day), current.key, Date.now())) return
      writeLog(noteNudge(readLog(day), current.key, Date.now()))
      setShown(current)
    }, DELAY_MS)
    return () => window.clearTimeout(id)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, loading, working, day, pathname])

  useEffect(() => {
    if (!shown) return
    const id = window.setTimeout(() => setShown(null), SHOW_MS)
    return () => window.clearTimeout(id)
  }, [shown])

  useEffect(() => {
    if (working) setShown(null)
  }, [working])

  const ask = shown?.ask
  const openAsk = () => {
    setShown(null)
    if (ask && (gate.canUse || gate.locked)) {
      if (gate.requirePlus()) openBuddySheet(ask)
    } else openBuddySheet()
  }

  return (
    <div className="relative shrink-0">
      {shown && (
        <div
          role="status"
          className="anim-bubble pointer-events-auto absolute bottom-[calc(100%+12px)] right-0 w-[min(320px,calc(100vw-32px))] origin-bottom-right rounded-[24px] rounded-br-[8px] bg-cream p-4 shadow-[0_2px_6px_rgb(0_0_0/0.06),0_18px_40px_-12px_rgb(0_0_0/0.35)] ring-1 ring-black/[0.06] dark:bg-[rgb(var(--c-raised))] dark:ring-white/[0.12]"
        >
          <button type="button" onClick={openAsk} className="block w-full pr-7 text-left">
            <span className="block text-[16px] font-bold leading-snug tracking-[-0.01em]">{shown.text}</span>
            {shown.sub && <span className="mt-0.5 block text-[14px] leading-snug text-cocoa-light">{shown.sub}</span>}
          </button>
          {shown.action && (
            <button
              type="button"
              onClick={() => {
                const to = shown.action!.to
                setShown(null)
                navigate(to)
              }}
              className="press mt-3 flex h-10 items-center rounded-[12px] bg-cocoa px-4 text-[14px] font-semibold text-bg"
            >
              {shown.action.label}
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              hideTip(shown.key, day)
              setHidden((n) => n + 1)
              setShown(null)
            }}
            aria-label="Für heute ausblenden"
            className="absolute right-2 top-2 grid h-8 w-8 place-items-center rounded-full text-cocoa-muted active:bg-sand"
          >
            <X size={16} />
          </button>
        </div>
      )}
      <BuddyButton className={surface} dot={!!tip && !shown && !working} />
    </div>
  )
}
