import { useEffect, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import {
  Activity,
  ArrowUpRight,
  BarChart3,
  Camera,
  Check,
  ChevronRight,
  Droplet,
  Home,
  Lock,
  Play,
  Scale,
  ScanBarcode,
  Search,
  type LucideIcon,
} from 'lucide-react'
import {
  buddyActions,
  buddyArea,
  buddyGreeting,
  buddySuggestions,
  type BuddyAction,
  type BuddyActionIcon,
} from '../../lib/buddyActions'
import { usePrefs } from '../../lib/prefs'
import { useSetWater, useWater } from '../../hooks/useWater'
import { localDate } from '../../lib/day'
import { haptic } from '../../lib/native'
import { useAiGate } from '../../hooks/usePremium'
import { useMyProfile } from '../../hooks/useSocial'
import { buddyFreeNote } from '../../lib/freeTexts'
import { PlusBadge } from '../premium/PlusBadge'
import { PremiumSheet } from '../ui/PremiumSheet'
import { BuddyChatComposer, BuddyChatMessages, useBuddyChat } from './BuddyChat'
import { MyBuddy } from './MyBuddy'
import { useBuddy } from './useBuddy'
import { isTipHidden, usePageTips } from './BuddyTip'
import { tipPageFor } from '../../lib/buddyNudge'

/** Öffnet das Buddy-Sheet (Buddy-Gesicht oben rechts, Buddy auf der Hero-Karte …). */
export const OPEN_BUDDY_EVENT = 'open-buddy'
/** Älteres Event (KI-Assistent) — öffnet weiterhin dasselbe Sheet. */
export const OPEN_ASSISTANT_EVENT = 'open-assistant'

/** Buddy öffnen – optional direkt mit einer Frage an die KI (z. B. aus einem Seiten-Tipp). */
export function openBuddySheet(ask?: string): void {
  window.dispatchEvent(new CustomEvent(OPEN_BUDDY_EVENT, { detail: { ask } }))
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
 * Buddy-Sheet (vom runden Buddy-Knopf neben der Menüleiste) – aufgeräumt wie ein KI-Chat:
 * leer eine Begrüßung, höchstens ein Hinweis zur Seite als eine Zeile, drei Fragen passend zur Seite und
 * unten fest die Eingabe mit einer kleinen Zeile Schnellaktionen (die gehen auch ohne Buddy Plus).
 * Im Gespräch volle Höhe mit Chat-Blasen. Ohne Buddy Plus sieht alles gleich aus, Fragen öffnen Buddy Plus.
 */
export function BuddySheet({ onClose, ask }: { onClose: () => void; ask?: string }) {
  const navigate = useNavigate()
  const { pathname, search } = useLocation()
  const { showNutrition } = usePrefs()
  const gate = useAiGate()
  // Chat nur mit Buddy Plus; kostenlos sieht er gleich aus, Antippen öffnet Buddy Plus.
  const aiOn = gate.canUse
  const aiShown = gate.canUse || gate.locked
  const { data: me } = useMyProfile()
  const buddy = useBuddy()
  const area = buddyArea(pathname, search)
  const chat = useBuddyChat(onClose, buddySuggestions(area, showNutrition).slice(0, 3))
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

  // Hinweis zur Seite (derselbe wie in Buddys Mitteilung; der Punkt am Buddy-Knopf führt hierher)
  const { tips: pageTipList, day: tipDay } = usePageTips(tipPageFor(pathname, search))
  const forYou = pageTipList.find((t) => !isTipHidden(t.key, tipDay)) ?? null

  const go = (to: string) => {
    onClose()
    navigate(to)
  }
  const askBuddy = (q: string) => {
    if (gate.requirePlus()) void chat.send(q)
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

  const actions = buddyActions(area, showNutrition)
  const greet = buddyGreeting(me?.display_name)
  const forYouRun = forYou?.action
    ? () => go(forYou.action!.to)
    : forYou?.ask && aiShown
      ? () => askBuddy(forYou.ask!)
      : undefined

  // Kleine Zeile Schnellaktionen über der Eingabe – ohne KI, ein Tipp
  const quick = !chatting && !chat.input && actions.length > 0 && (
    <div className="-mx-5 flex gap-2 overflow-x-auto px-5 [scrollbar-width:none]" aria-label="Schnellaktionen">
      {actions.slice(0, 3).map((a) => {
        const Icon = done === a.id ? Check : ACTION_ICON[a.icon]
        return (
          <button
            key={a.id}
            type="button"
            onClick={() => runAction(a)}
            className={`press flex h-10 shrink-0 items-center gap-1.5 rounded-[12px] px-3 text-[13px] font-semibold transition-colors ${
              done === a.id
                ? 'bg-brand text-on-brand'
                : 'text-cocoa ring-1 ring-inset ring-sand-dark dark:ring-white/15'
            }`}
          >
            <Icon size={16} strokeWidth={2.25} className="shrink-0" />
            {done === a.id ? 'Eingetragen' : a.label}
          </button>
        )
      })}
    </div>
  )

  return (
    <PremiumSheet
      title="Buddy"
      leading={<MyBuddy size={40} mood={buddy.mood} className="-my-1" />}
      onClose={onClose}
      full={chatting}
      z="z-40"
      bodyClassName=""
      footer={
        quick || aiShown ? (
          <>
            {quick}
            {aiShown && <BuddyChatComposer chat={chat} locked={!aiOn} onLocked={gate.requirePlus} />}
          </>
        ) : undefined
      }
    >
      {chatting ? (
        <div className="pt-2">
          <BuddyChatMessages chat={chat} stage={buddy.stage} skin={buddy.skin} />
        </div>
      ) : (
        <div className="pb-1">
          <h3 className="anim-rise pt-3 text-[28px] font-bold leading-[1.12] tracking-[-0.03em] text-cocoa">
            {greet.hi}
            <span className="block text-cocoa-muted">{greet.ask}</span>
          </h3>

          {forYou &&
            (forYouRun ? (
              <button
                type="button"
                onClick={forYouRun}
                className="press mt-4 flex w-full items-center gap-2.5 text-left text-[14px]"
              >
                <span className="h-2 w-2 shrink-0 rounded-full bg-brand" aria-hidden />
                <span className="min-w-0 flex-1 truncate font-medium text-cocoa">{forYou.text}</span>
                <span className="flex shrink-0 items-center font-semibold text-cocoa-light">
                  {forYou.action?.label}
                  <ChevronRight size={16} className="-mr-1" />
                </span>
              </button>
            ) : (
              <p className="mt-4 flex items-center gap-2.5 text-[14px] font-medium text-cocoa">
                <span className="h-2 w-2 shrink-0 rounded-full bg-brand" aria-hidden />
                <span className="min-w-0 flex-1 truncate">{forYou.text}</span>
              </p>
            ))}

          {aiShown && (
            <>
              <ul aria-label="Frag Buddy" className="mt-6 overflow-hidden rounded-[24px] bg-cream">
                {chat.suggestions.map((q, i) => (
                  <li
                    key={q}
                    className="anim-rise border-b border-sand last:border-0"
                    style={{ animationDelay: `${i * 40}ms` }}
                  >
                    <button
                      type="button"
                      onClick={() => askBuddy(q)}
                      className="flex min-h-[54px] w-full items-center gap-3 px-4 py-3 text-left text-[15px] font-medium leading-snug text-cocoa transition active:bg-sand/60"
                    >
                      <span className="min-w-0 flex-1">{q}</span>
                      {aiOn ? (
                        <ArrowUpRight size={17} className="shrink-0 text-cocoa-muted" />
                      ) : (
                        <Lock size={14} className="shrink-0 text-cocoa-muted" aria-label="Buddy Plus" />
                      )}
                    </button>
                  </li>
                ))}
              </ul>
              {gate.locked && (
                <button
                  type="button"
                  onClick={gate.requirePlus}
                  className="mt-3 flex w-full items-center justify-center gap-2 text-[12px] text-cocoa-light"
                >
                  <PlusBadge />
                  <span className="min-w-0">{buddyFreeNote()}</span>
                </button>
              )}
            </>
          )}
        </div>
      )}
    </PremiumSheet>
  )
}
