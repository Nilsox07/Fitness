import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { CalendarDays, ChevronRight, X } from 'lucide-react'
import { enter } from './motion'

const KEY = 'rhythm_prompt_dismissed'

function isDismissed(): boolean {
  try {
    return localStorage.getItem(KEY) === '1'
  } catch {
    return false
  }
}

/**
 * Hinweis ganz unten auf Training › Plan, solange kein Trainingsrhythmus festgelegt ist –
 * als kleine dunkle Kachel (Einrichtung = selten, aber gut sichtbar).
 */
export function RhythmPrompt({ index }: { index: number }) {
  const navigate = useNavigate()
  const [hidden, setHidden] = useState(isDismissed)
  if (hidden) return null

  function dismiss() {
    try {
      localStorage.setItem(KEY, '1')
    } catch {
      /* ignore */
    }
    setHidden(true)
  }

  return (
    <section
      className="ink flex items-center gap-1 rounded-[24px] bg-cocoa pr-1.5 text-bg dark:text-cocoa"
      style={enter(index)}
    >
      <button
        type="button"
        className="flex min-w-0 flex-1 items-center gap-3 py-3.5 pl-4 text-left"
        onClick={() => navigate('/plans?rhythm=1')}
      >
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-[14px] bg-bg/10 dark:bg-white/10">
          <CalendarDays size={18} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-[15px] font-semibold">Lege deinen Rhythmus fest</span>
          <span className="block truncate text-xs opacity-60">Wochentage, Reihenfolge oder flexibel</span>
        </span>
        <ChevronRight size={16} className="shrink-0 opacity-60" />
      </button>
      <button
        type="button"
        className="grid h-10 w-10 shrink-0 place-items-center rounded-full opacity-60 active:bg-bg/10 dark:active:bg-white/10"
        onClick={dismiss}
        aria-label="Hinweis ausblenden"
      >
        <X size={16} />
      </button>
    </section>
  )
}
