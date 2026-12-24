import { useEffect, useSyncExternalStore } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { Timer, X } from 'lucide-react'
import { useOverlayOpen } from '../../lib/backStack'
import { getRest, restoreRest, setRestOver, stopRest, subscribeRest } from '../../lib/restTimer'
import { mmss, restBeep } from './RestControl'

/** Satzpause auf allen anderen Seiten: kleine Kapsel über der Menüleiste, Antippen führt zurück ins Training. */
export function RestHost() {
  const rest = useSyncExternalStore(subscribeRest, getRest)
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const overlay = useOverlayOpen()
  useEffect(() => {
    setRestOver(restBeep)
    restoreRest()
  }, [])
  // Auf der Trainingsseite steht die Pause in der Aktionsleiste
  if (rest.left == null || pathname === '/' || overlay) return null
  return (
    <div
      className="pointer-events-none fixed inset-x-0 z-20 flex justify-center px-4"
      style={{ bottom: 'calc(88px + env(safe-area-inset-bottom))' }}
    >
      <div className="anim-rise pointer-events-auto flex h-12 items-center rounded-full bg-cocoa pl-4 pr-1 text-bg shadow-lg dark:bg-[rgb(var(--c-raised))] dark:text-cocoa">
        <button type="button" className="flex h-full items-center gap-2 pr-2" onClick={() => navigate('/')}>
          <Timer size={16} className="text-brand" />
          <span className="tabular text-[17px] font-bold">{rest.left <= 0 ? 'Los!' : mmss(rest.left)}</span>
          <span className="text-sm opacity-60">Pause</span>
        </button>
        <button
          type="button"
          className="grid h-10 w-10 place-items-center rounded-full opacity-70 active:scale-90"
          onClick={stopRest}
          aria-label="Pause beenden"
        >
          <X size={16} strokeWidth={2.5} />
        </button>
      </div>
    </div>
  )
}
