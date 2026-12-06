import { NavLink, useLocation } from 'react-router-dom'
import { haptic } from '../lib/native'
import type { ReactElement } from 'react'
import { usePrefs } from '../lib/prefs'

type IconProps = { className?: string }
const S = 'h-5 w-5'
const common = {
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.8,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
  viewBox: '0 0 24 24',
}

function IconTrain({ className = S }: IconProps) {
  return (
    <svg className={className} {...common}>
      <path d="M6.5 8v8M17.5 8v8M4 9.5v5M20 9.5v5M6.5 12h11" />
    </svg>
  )
}
function IconFood({ className = S }: IconProps) {
  return (
    <svg className={className} {...common}>
      <path d="M12 8c-1.5-2.5-5-2.2-6 0-1.2 2.6.4 8 3 10 1 .8 2 .8 3 0 2.6-2 4.2-7.4 3-10-1-2.2-4.5-2.5-6 0Z" />
      <path d="M12 8V5M12 5c0-1 .8-2 2-2" />
    </svg>
  )
}
function IconPeople({ className = S }: IconProps) {
  return (
    <svg className={className} {...common}>
      <circle cx="9" cy="8" r="3" />
      <path d="M3.5 19a5.5 5.5 0 0 1 11 0" />
      <path d="M16 6.2a3 3 0 0 1 0 5.6M17.5 19a5.5 5.5 0 0 0-2.5-4.6" />
    </svg>
  )
}

function IconToday({ className = S }: IconProps) {
  return (
    <svg className={className} {...common}>
      <rect x="3.5" y="3.5" width="7" height="7" rx="2" />
      <rect x="13.5" y="3.5" width="7" height="7" rx="2" />
      <rect x="3.5" y="13.5" width="17" height="7" rx="2" />
    </svg>
  )
}

type Tab = { to: string; label: string; Icon: (p: IconProps) => ReactElement; end?: boolean; also?: string[] }

// Heute + Bereiche je nach Modulen. Unterseiten zählen zu ihrem Bereich (also),
// Zurück geht über die obere Leiste – höchstens zwei Ebenen.
const NUTRITION_TAB: Tab = {
  to: '/nutrition',
  label: 'Ernährung',
  Icon: IconFood,
  end: true,
  also: ['/recipes', '/shopping'],
}
const TODAY_TAB: Tab = {
  to: '/today',
  label: 'Heute',
  Icon: IconToday,
  end: true,
}
const TRAINING_TAB: Tab = {
  to: '/',
  label: 'Training',
  Icon: IconTrain,
  end: true,
  also: [
    '/plans',
    '/exercises',
    '/quick',
    '/analytics',
    '/history',
    '/badges',
    '/cardio',
    '/insights',
    '/hybrid',
    '/body',
    '/sleep',
    '/vitals',
    '/cycle',
    '/journal',
  ],
}
const SOCIAL_TAB: Tab = { to: '/social', label: 'Community', Icon: IconPeople, also: ['/feed'] }

export function TabBar() {
  const { showNutrition, showSocial } = usePrefs()
  const { pathname } = useLocation()

  // Vier Bereiche (Fortschritt steckt in Training › Verlauf) – ausgeblendete Module verschwinden
  const tabs: Tab[] = [
    TODAY_TAB,
    TRAINING_TAB,
    ...(showNutrition ? [NUTRITION_TAB] : []),
    ...(showSocial ? [SOCIAL_TAB] : []),
  ]

  return <FloatingTabBar tabs={tabs} pathname={pathname} />
}

function isTabActive(t: Tab, pathname: string): boolean {
  if (t.also?.some((p) => pathname === p || pathname.startsWith(p + '/'))) return true
  if (t.end) return pathname === t.to
  return pathname === t.to || pathname.startsWith(t.to + '/')
}

/**
 * Schwebende Glas-Leiste (Design D): der aktive Bereich ist eine breite Rubin-Pille mit Namen,
 * die anderen nur Symbole. Breiten wechseln federnd.
 */
function FloatingTabBar({ tabs, pathname }: { tabs: Tab[]; pathname: string }) {
  const active = tabs.findIndex((t) => isTabActive(t, pathname))
  return (
    <nav className="pointer-events-none fixed inset-x-0 bottom-0 z-10 px-5 pb-[calc(env(safe-area-inset-bottom)+12px)]">
      <div className="glass glass-bar pointer-events-auto mx-auto flex max-w-md items-center gap-1 rounded-full p-1.5">
        {tabs.map((t, i) => {
          const on = i === active
          return (
            <NavLink
              key={t.to + t.label}
              to={t.to}
              end={t.end}
              aria-current={on ? 'page' : undefined}
              aria-label={t.label}
              onClick={() => !on && void haptic()}
              className={`flex h-[52px] min-w-0 items-center justify-center gap-2 overflow-hidden rounded-full text-sm font-bold transition-[flex-grow,background-color,color] duration-500 ease-[cubic-bezier(0.34,1.56,0.64,1)] active:scale-95 ${
                on
                  ? 'grow-[2.4] bg-brand bg-[radial-gradient(120%_140%_at_30%_0%,rgb(255_255_255/0.32),transparent_55%)] text-on-brand shadow-[inset_0_1px_0_rgb(255_255_255/0.45),0_6px_18px_-4px_rgb(var(--c-ruby)/0.65)]'
                  : 'grow text-cocoa-muted hover:text-cocoa'
              }`}
              style={{ flexBasis: 0 }}
            >
              <span
                key={on ? 'on' : 'off'}
                className="inline-block shrink-0"
                style={on ? { animation: 'tab-bounce .55s cubic-bezier(.34,1.56,.64,1) both' } : undefined}
              >
                <t.Icon />
              </span>
              {on && (
                <span className="truncate" style={{ animation: 'fade-in .3s .1s both' }}>
                  {t.label}
                </span>
              )}
            </NavLink>
          )
        })}
      </div>
    </nav>
  )
}
