import { useNavigate } from 'react-router-dom'
import { Activity, ChevronRight, Dumbbell, type LucideIcon } from 'lucide-react'
import { usePrefs } from '../../lib/prefs'

/** Training › Verlauf: die Detail-Auswertungen mit einem Tipp (Kraft; Ausdauer nur mit Uhr). Erfolge stehen unter Fortschritt. */
export function TrainingLinks() {
  const navigate = useNavigate()
  const { hasWatch } = usePrefs()
  const items: { label: string; sub: string; to: string; Icon: LucideIcon }[] = [
    { label: 'Kraft & Rekorde', sub: 'Volumen, Bestwerte, Übungen im Vergleich', to: '/analytics?view=strength', Icon: Dumbbell },
    ...(hasWatch ? [{ label: 'Ausdauer', sub: 'Läufe & Touren', to: '/cardio', Icon: Activity }] : []),
  ]
  return (
    <div className="divide-y divide-sand-dark/40 overflow-hidden rounded-[24px] bg-cream">
      {items.map(({ label, sub, to, Icon }) => (
        <button
          key={to}
          className="flex w-full items-center gap-3 px-4 py-3 text-left transition-colors active:bg-sand-light"
          onClick={() => navigate(to)}
        >
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-[12px] bg-sand text-cocoa">
            <Icon size={18} />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-[15px] font-semibold">{label}</span>
            <span className="block truncate text-xs text-cocoa-light">{sub}</span>
          </span>
          <ChevronRight size={16} className="shrink-0 text-cocoa-muted" />
        </button>
      ))}
    </div>
  )
}
