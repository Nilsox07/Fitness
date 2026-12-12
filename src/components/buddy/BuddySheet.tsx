import { useEffect, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import {
  Activity,
  BarChart3,
  Camera,
  ChevronRight,
  Droplet,
  Droplets,
  Dumbbell,
  Footprints,
  Home,
  Lock,
  MessageCircle,
  Moon,
  Play,
  Sandwich,
  Scale,
  ScanBarcode,
  Search,
  StretchHorizontal,
  Trophy,
  User,
  Zap,
  type LucideIcon,
} from 'lucide-react'
import {
  buddyActions,
  buddyArea,
  buddySuggestions,
  type BuddyAction,
  type BuddyActionIcon,
} from '../../lib/buddyActions'
import { usePrefs } from '../../lib/prefs'
import { useSetWater, useWater } from '../../hooks/useWater'
import { localDate, trainingDay } from '../../lib/day'
import { haptic } from '../../lib/native'
import { useAiGate } from '../../hooks/usePremium'
import { useMyProfile } from '../../hooks/useSocial'
import { buddyFreeNote } from '../../lib/freeTexts'
import { openPlusSheet } from '../../lib/premium'
import { PlusBadge } from '../premium/PlusBadge'
import { useTrainingRhythm } from '../../hooks/usePrefsSync'
import type { BuddyMood } from '../../lib/buddyMood'
import { PremiumSheet } from '../ui/PremiumSheet'
import { Buddy } from './Buddy'
import { BuddyChatComposer, BuddyChatMessages, useBuddyChat } from './BuddyChat'
import { useBuddy, useBuddyLevel } from './useBuddy'
import { isTipHidden, usePageTips } from './BuddyTip'
import { useBriefing } from './useBriefing'
import { tipPageFor } from '../../lib/buddyNudge'

/** Öffnet das Buddy-Sheet (Buddy-Gesicht oben rechts, Buddy auf der Hero-Karte …). */
export const OPEN_BUDDY_EVENT = 'open-buddy'
/** Älteres Event (KI-Assistent) — öffnet weiterhin dasselbe Sheet. */
export const OPEN_ASSISTANT_EVENT = 'open-assistant'

/** Buddy öffnen – optional direkt mit einer Frage an die KI (z. B. aus einem Seiten-Tipp). */
export function openBuddySheet(ask?: string): void {
  window.dispatchEvent(new CustomEvent(OPEN_BUDDY_EVENT, { detail: { ask } }))
}

/** Route des Schnell-Workouts. */
const QUICK_ROUTE = '/quick'

export interface BuddyTip {
  icon: LucideIcon
  text: string
  to?: string
}

/** 2–3 kurze Tipps passend zur Stimmung. Rein funktional. */
export function buddyTips(i: {
  mood: BuddyMood
  restDay: boolean
  proteinLeft: number
  weeklyLeft: number
  showQuick: boolean
}): BuddyTip[] {
  const quick: BuddyTip = i.showQuick
    ? { icon: Zap, text: 'Kurzes Home-Workout? 10 Min reichen.', to: QUICK_ROUTE }
    : { icon: Zap, text: 'Schon 20 Minuten zählen – Hauptsache anfangen.', to: '/' }
  if (i.mood === 'hungry' && i.proteinLeft > 0) {
    return [
      { icon: Sandwich, text: `Noch ${i.proteinLeft} g Eiweiß bis zum Ziel`, to: '/nutrition' },
      { icon: Droplets, text: 'Ein großes Glas Wasser dazu.' },
    ]
  }
  if (i.mood === 'sad' || i.mood === 'sleepy') {
    return [quick, { icon: Footprints, text: 'Oder erst mal 20 Min spazieren.' }]
  }
  if (i.restDay || i.mood === 'tired') {
    return [
      { icon: StretchHorizontal, text: 'Dehnen: 10 Min Mobility für Hüfte & Schultern' },
      { icon: Footprints, text: 'Spaziergang: 20–30 Min an der frischen Luft' },
      { icon: Moon, text: 'Früh schlafen – da wachsen die Muskeln.' },
    ]
  }
  if (i.mood === 'proud') {
    return [
      { icon: Trophy, text: 'Schau dir deine Erfolge an.', to: '/badges' },
      { icon: Moon, text: 'Gut essen und erholen – du hast es dir verdient.' },
    ]
  }
  if (i.mood === 'focus') {
    return [
      { icon: Moon, text: '1–3 Min Pause zwischen den Sätzen.' },
      { icon: Droplets, text: 'Zwischendurch trinken!' },
    ]
  }
  // happy
  const tips: BuddyTip[] = []
  if (i.weeklyLeft > 0)
    tips.push({
      icon: Dumbbell,
      text: `Noch ${i.weeklyLeft} ${i.weeklyLeft === 1 ? 'Training' : 'Trainings'} bis zum Wochenziel.`,
      to: '/',
    })
  if (i.proteinLeft > 0)
    tips.push({ icon: Sandwich, text: `Heute noch ${i.proteinLeft} g Eiweiß offen.`, to: '/nutrition' })
  tips.push({ icon: Droplets, text: 'Trinken nicht vergessen – 2 Liter am Tag.' })
  return tips.slice(0, 3)
}

/** Einmal mounten: lauscht auf `open-buddy` / `open-assistant` und zeigt das Buddy-Sheet. */
export function BuddySheetHost() {
  const [open, setOpen] = useState(false)
  const [ask, setAsk] = useState<string | undefined>()
  useEffect(() => {
    const onOpen = (e: Event) => {
      setAsk((e as CustomEvent<{ ask?: string } | undefined>).detail?.ask)
      setOpen(true)
    }
    window.addEventListener(OPEN_BUDDY_EVENT, onOpen)
    window.addEventListener(OPEN_ASSISTANT_EVENT, onOpen)
    return () => {
      window.removeEventListener(OPEN_BUDDY_EVENT, onOpen)
      window.removeEventListener(OPEN_ASSISTANT_EVENT, onOpen)
    }
  }, [])
  if (!open) return null
  return <BuddySheet ask={ask} onClose={() => setOpen(false)} />
}

const ACTION_ICON: Record<BuddyActionIcon, LucideIcon> = {
  camera: Camera,
  scan: ScanBarcode,
  search: Search,
  water: Droplet,
  play: Play,
  home: Home,
  scale: Scale,
  activity: Activity,
  chart: BarChart3,
}

/**
 * Buddy-Sheet (vom runden Buddy-Knopf neben der Menüleiste): oben kurz Buddy und Level,
 * dann die Aktionen, die auf dieser Seite am häufigsten gebraucht werden, passende Fragen an die KI
 * (mit Buddy Plus) und ein, zwei Tipps. Chat-Eingabe fest unten.
 */
export function BuddySheet({ onClose, ask }: { onClose: () => void; ask?: string }) {
  const navigate = useNavigate()
  const { pathname, search } = useLocation()
  const { showNutrition } = usePrefs()
  const gate = useAiGate()
  // Chat nur mit Buddy Plus; kostenlos: Aktionen, Tipps und ein Hinweis auf Plus.
  const aiOn = gate.canUse
  const { data: me } = useMyProfile()
  const buddy = useBuddy()
  const level = useBuddyLevel()
  const rhythm = useTrainingRhythm(trainingDay())
  const area = buddyArea(pathname, search)
  const chat = useBuddyChat(onClose, buddySuggestions(area, showNutrition))
  const chatting = chat.messages.length > 0
  const day = localDate()
  const { data: water } = useWater(day)
  const setWater = useSetWater()
  const [done, setDone] = useState<string | null>(null)
  // Mit Frage geöffnet → sofort an die KI schicken (einmal)
  const asked = useRef(false)
  useEffect(() => {
    if (!ask || !aiOn || asked.current) return
    asked.current = true
    void chat.send(ask)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ask, aiOn])

  // Hinweise zur Seite (dieselben wie im Popup über dem Buddy-Knopf) – das Wichtigste zuerst
  const { tips: pageTipList, day: tipDay } = usePageTips(tipPageFor(pathname, search))
  const forYou = pageTipList.filter((t) => !isTipHidden(t.key, tipDay)).slice(0, 2)
  const brief = useBriefing()
  const showBrief = area === 'today' && (brief.aiOn || brief.locked || !!brief.text)

  const tips = buddyTips({
    mood: buddy.mood,
    restDay: rhythm.today.kind === 'rest',
    proteinLeft: showNutrition ? buddy.proteinLeft : 0,
    weeklyLeft: Math.max(0, buddy.weeklyGoal - buddy.weeklySessions),
    showQuick: true,
  }).slice(0, 2)

  const go = (to: string) => {
    onClose()
    navigate(to)
  }
  function runAction(a: BuddyAction) {
    void haptic()
    if (a.run === 'water') {
      setWater.mutate({ date: day, ml: (water?.ml ?? 0) + 250 })
      setDone(a.id)
      setTimeout(() => setDone(null), 1400)
      return
    }
    if (a.to) go(a.to)
  }

  const mood = chat.busy ? 'focus' : buddy.mood
  const actions = buddyActions(area, showNutrition)

  const hero = (
    <div className={`flex items-center gap-3 pr-10 ${chatting ? 'pb-3 pt-1' : 'pb-4 pt-2'}`}>
      <Buddy size={chatting ? 52 : 68} mood={mood} stage={buddy.stage} skin={buddy.skin} className="-my-1 shrink-0" />
      <div className="min-w-0 flex-1">
        <p className="text-[15px] font-semibold leading-snug text-cocoa">{chat.busy ? 'Buddy tippt…' : buddy.line}</p>
        <div className="mt-1.5 flex items-center gap-2 text-xs text-cocoa-light">
          <span className="tabular font-semibold text-cocoa">Level {level.level}</span>
          <span
            className="ml-auto h-1.5 w-16 shrink-0 overflow-hidden rounded-full bg-sand"
            role="progressbar"
            aria-label="Fortschritt zum nächsten Level"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(level.progress)}
          >
            <span
              className="anim-grow-x block h-full rounded-full bg-cocoa"
              style={{ width: `${Math.max(4, Math.min(100, level.progress))}%` }}
            />
          </span>
        </div>
      </div>
    </div>
  )

  return (
    <PremiumSheet
      title="Buddy"
      hero={hero}
      onClose={onClose}
      full={aiOn && chatting}
      z="z-40"
      bodyClassName="space-y-4"
      footer={aiOn ? <BuddyChatComposer chat={chat} chips={chatting} /> : undefined}
    >
      {!chatting && (
        <>
          {(forYou.length > 0 || showBrief) && (
            <section aria-label="Für dich" className="space-y-2">
              <h3 className="px-1 text-[12px] font-semibold uppercase tracking-[0.06em] text-cocoa-muted">Für dich</h3>
              {showBrief && (
                <div className="rounded-[24px] bg-cream p-4">
                  <p className="text-[12px] font-semibold uppercase tracking-[0.06em] text-cocoa-muted">Dein Tag</p>
                  {brief.text ? (
                    <p className="mt-1 text-[15px] leading-snug text-cocoa">{brief.text}</p>
                  ) : (
                    <button
                      type="button"
                      disabled={brief.busy}
                      onClick={() => (brief.locked ? openPlusSheet() : void brief.load())}
                      className="press mt-2 flex h-10 items-center gap-1.5 rounded-[12px] bg-cocoa px-4 text-[14px] font-semibold text-bg disabled:opacity-60"
                    >
                      {brief.busy ? 'Ich schau mir deinen Tag an …' : 'Tagesbriefing holen'}
                      {brief.locked && <PlusBadge />}
                    </button>
                  )}
                </div>
              )}
              {forYou.map((t) => (
                <div key={t.key} className="rounded-[24px] bg-cream p-4">
                  <p className="text-[16px] font-bold leading-snug tracking-[-0.01em] text-cocoa">{t.text}</p>
                  {t.sub && <p className="mt-0.5 text-[14px] leading-snug text-cocoa-light">{t.sub}</p>}
                  {t.action && (
                    <button
                      type="button"
                      onClick={() => go(t.action!.to)}
                      className="press mt-3 flex h-10 items-center rounded-[12px] bg-cocoa px-4 text-[14px] font-semibold text-bg"
                    >
                      {t.action.label}
                    </button>
                  )}
                </div>
              ))}
            </section>
          )}

          {/* Häufigste Aktionen dieser Seite – ein Tipp, ohne KI */}
          <section aria-label="Schnell" className="grid grid-cols-4 gap-2">
            {actions.map((a, i) => {
              const Icon = ACTION_ICON[a.icon]
              const ok = done === a.id
              return (
                <button
                  key={a.id}
                  type="button"
                  onClick={() => runAction(a)}
                  className="anim-rise press flex flex-col items-center gap-1.5 rounded-[20px] bg-cream px-1 py-3 text-center text-[12px] font-semibold text-cocoa"
                  style={{ animationDelay: `${i * 40}ms` }}
                >
                  <span
                    className={`grid h-10 w-10 place-items-center rounded-full transition-colors ${
                      ok ? 'bg-brand text-on-brand' : 'bg-sand text-cocoa'
                    }`}
                  >
                    <Icon size={19} strokeWidth={2} />
                  </span>
                  <span className="w-full truncate">{ok ? 'Eingetragen' : a.label}</span>
                </button>
              )
            })}
          </section>

          {/* Fragen an die KI passend zur Seite */}
          <section aria-label="Frag Buddy" className="space-y-2">
            <h3 className="px-1 text-[12px] font-semibold uppercase tracking-[0.06em] text-cocoa-muted">Frag Buddy</h3>
            <ul className="overflow-hidden rounded-[24px] bg-cream">
              {chat.suggestions.map((q) => (
                <li key={q} className="border-b border-sand-dark/40 last:border-0">
                  <button
                    type="button"
                    onClick={() => (aiOn ? void chat.send(q) : openPlusSheet())}
                    className="flex min-h-[52px] w-full items-center gap-3 px-4 py-3 text-left text-[15px] font-medium text-cocoa transition active:bg-sand/60"
                  >
                    <MessageCircle size={17} className="shrink-0 text-cocoa-muted" />
                    <span className="min-w-0 flex-1">{q}</span>
                    {aiOn ? (
                      <ChevronRight size={16} className="shrink-0 text-cocoa-muted" />
                    ) : (
                      <Lock size={14} className="shrink-0 text-cocoa-muted" />
                    )}
                  </button>
                </li>
              ))}
            </ul>
            {gate.locked && (
              <button
                type="button"
                onClick={openPlusSheet}
                className="flex w-full items-center gap-2 px-1 text-left text-xs text-cocoa-light"
              >
                <span className="min-w-0 flex-1">{buddyFreeNote(me?.display_name?.split(' ')[0])}</span>
                <PlusBadge />
              </button>
            )}
          </section>

          {forYou.length === 0 && tips.length > 0 && (
            <section aria-label="Buddys Tipps" className="space-y-2">
              <h3 className="px-1 text-[12px] font-semibold uppercase tracking-[0.06em] text-cocoa-muted">Tipps</h3>
              <ul className="overflow-hidden rounded-[24px] bg-cream">
                {tips.map((t) => {
                  const Icon = t.icon
                  const inner = (
                    <>
                      <Icon size={17} className="shrink-0 text-cocoa-muted" />
                      <span className="min-w-0 flex-1 text-sm font-medium text-cocoa">{t.text}</span>
                      {t.to && <ChevronRight size={16} className="shrink-0 text-cocoa-muted" />}
                    </>
                  )
                  return (
                    <li key={t.text} className="border-b border-sand-dark/40 last:border-0">
                      {t.to ? (
                        <button
                          type="button"
                          onClick={() => go(t.to!)}
                          className="flex min-h-[52px] w-full items-center gap-3 px-4 py-3 text-left transition active:bg-sand/60"
                        >
                          {inner}
                        </button>
                      ) : (
                        <div className="flex items-center gap-3 px-4 py-3.5">{inner}</div>
                      )}
                    </li>
                  )
                })}
              </ul>
            </section>
          )}

          <div className="flex gap-2">
            <button
              type="button"
              className="btn h-12 flex-1 gap-2 bg-cream text-sm text-cocoa active:bg-sand"
              onClick={() => go('/badges')}
            >
              <Trophy size={16} />
              Erfolge
            </button>
            <button
              type="button"
              className="btn h-12 flex-1 gap-2 bg-cream text-sm text-cocoa active:bg-sand"
              onClick={() => go('/profile')}
            >
              <User size={16} />
              Profil
            </button>
          </div>
        </>
      )}

      {aiOn && <BuddyChatMessages chat={chat} stage={buddy.stage} skin={buddy.skin} />}
    </PremiumSheet>
  )
}
