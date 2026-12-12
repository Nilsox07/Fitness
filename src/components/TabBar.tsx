import { NavLink, useLocation } from 'react-router-dom'
import { haptic } from '../lib/native'
import type { ReactElement } from 'react'
import { usePrefs } from '../lib/prefs'
import { useOverlayOpen } from '../lib/backStack'
import { BuddyButton } from './buddy/BuddyButton'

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
// Fortschritt-Unterseiten (Körper, Schlaf, Herz …) gehören zu Heute › Fortschritt
const TODAY_TAB: Tab = {
  to: '/today',
  label: 'Heute',
  Icon: IconToday,
  end: true,
  also: ['/badges', '/insights', '/body', '/sleep', '/vitals', '/cycle', '/journal'],
}
const TRAINING_TAB: Tab = {
  to: '/',
  label: 'Training',
  Icon: IconTrain,
  end: true,
  // Verlauf und Trainings-Auswertungen gehören zum Training
  also: ['/plans', '/exercises', '/quick', '/analytics', '/history', '/cardio', '/hybrid'],
}
const SOCIAL_TAB: Tab = { to: '/social', label: 'Community', Icon: IconPeople, also: ['/feed'] }

export function TabBar() {
  const { showNutrition, showSocial } = usePrefs()
  const { pathname } = useLocation()

  // Vier Bereiche – ausgeblendete Module verschwinden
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
 * Fläche von Menüleiste und Buddy-Knopf: hebt sich vom Inhalt ab – hell mit feiner Kontur und weichem
 * Schatten, dunkel eine Stufe heller (Graphit wie Hauptkarten) mit heller Haarlinie.
 */
const BAR_SURFACE =
  'bg-cream ring-1 ring-black/[0.07] shadow-[0_2px_6px_rgb(0_0_0/0.06),0_16px_36px_-10px_rgb(0_0_0/0.30)] dark:bg-[rgb(var(--c-raised))] dark:ring-white/[0.13] dark:shadow-[0_16px_36px_-8px_rgb(0_0_0/0.9)]'

/**
 * Schwebende Kapsel-Leiste: aktiver Bereich als dunkle Kapsel mit Namen (gleitet weich auf),
 * daneben ein eigener runder Buddy-Knopf – er liegt nie über dem Inhalt.
 */
function FloatingTabBar({ tabs, pathname }: { tabs: Tab[]; pathname: string }) {
  const active = tabs.findIndex((t) => isTabActive(t, pathname))
  const overlay = useOverlayOpen()

  return (
    <nav
      aria-label="Hauptmenü"
      className={`pointer-events-none fixed inset-x-0 bottom-0 z-10 px-4 pb-[calc(env(safe-area-inset-bottom)+12px)] transition-transform duration-300 ${
        overlay ? 'translate-y-[140%]' : ''
      }`}
    >
      {/* Neutrale Abblendung: Inhalt läuft hinter der Leiste in den grauen Grund aus (kein Farbverlauf) */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 bottom-0 -z-10 h-[calc(100%+32px)] bg-gradient-to-t from-bg from-40% to-transparent"
      />
      <div className="pointer-events-auto mx-auto flex max-w-md items-center gap-2">
        <div className={`flex h-16 min-w-0 flex-1 items-center justify-between rounded-full p-2 ${BAR_SURFACE}`}>
          {tabs.map((t, i) => {
            const on = i === active
            return (
              <NavLink
                key={t.to + t.label}
                to={t.to}
                end={t.end}
                aria-label={t.label}
                aria-current={on ? 'page' : undefined}
                onClick={() => !on && void haptic()}
                className={`flex h-12 min-w-11 items-center justify-center rounded-full text-sm font-semibold transition-all duration-300 ease-[cubic-bezier(0.2,0.8,0.2,1)] active:scale-95 ${
                  on ? 'bg-cocoa px-3.5 text-bg' : 'px-2.5 text-cocoa-muted hover:text-cocoa dark:text-cocoa-light'
                }`}
              >
                <t.Icon className="h-[22px] w-[22px] shrink-0" />
                <span
                  className={`overflow-hidden whitespace-nowrap transition-all duration-300 ease-[cubic-bezier(0.2,0.8,0.2,1)] ${
                    on ? 'ml-2 max-w-[7.5rem] opacity-100' : 'max-w-0 opacity-0'
                  }`}
                >
                  {t.label}
                </span>
              </NavLink>
            )
          })}
        </div>
        <BuddyButton className={BAR_SURFACE} />
      </div>
    </nav>
  )
}
