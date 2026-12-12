import { useEffect, useState, type CSSProperties } from 'react'
import { createPortal } from 'react-dom'
import { Gift, Image as ImageIcon, Moon, Type } from 'lucide-react'
import { Buddy } from './Buddy'
import { ACCENTS, BUDDY_STAGE, applyAccent, getLook, setAccentId, setDarkStyle, setLook } from '../../lib/cosmetics'
import { FRAME_RING, type BuddyLookPrefs } from '../../lib/unlocks'
import { KIND_NAME, pickUnseen, type RevealItem } from '../../lib/unlockReveal'
import { useBackClose } from '../../lib/backStack'
import { haptic } from '../../lib/native'
import { BUDDY_SKIN_EVENT } from './useBuddy'

const EVENT = 'unlock-reveal'
const SEEN_KEY = 'unlocks_revealed'

/** Neue Freischaltungen zeigen (jede nur einmal; beim allerersten Mal still merken). */
export function revealUnlocks(items: RevealItem[]): void {
  if (items.length === 0) return
  let seen: string[] | null = null
  try {
    const raw = localStorage.getItem(SEEN_KEY)
    seen = raw ? (JSON.parse(raw) as string[]) : null
  } catch {
    seen = []
  }
  const res = pickUnseen(items, Array.isArray(seen) ? seen : null)
  try {
    localStorage.setItem(SEEN_KEY, JSON.stringify(res.seen))
  } catch {
    /* ignore */
  }
  if (res.show.length) window.dispatchEvent(new CustomEvent<RevealItem[]>(EVENT, { detail: res.show }))
}

const LOOK_KEY: Partial<Record<RevealItem['kind'], keyof BuddyLookPrefs>> = {
  accessory: 'accessory',
  skin: 'skin',
  variant: 'variant',
  background: 'background',
  frame: 'frame',
  title: 'title',
}

function equip(item: RevealItem) {
  if (item.kind === 'accent') {
    setAccentId(item.id)
    applyAccent(item.id)
  } else if (item.kind === 'theme') {
    setDarkStyle('midnight')
  } else {
    const k = LOOK_KEY[item.kind]
    if (k) setLook({ ...getLook(), [k]: item.id })
  }
  // Andere Ansichten (Buddy, Garderobe) neu lesen lassen
  window.dispatchEvent(new Event(BUDDY_SKIN_EVENT))
}

const STYLE = `
@keyframes ur-in{0%{opacity:0;transform:translateY(28px) scale(.92)}100%{opacity:1;transform:none}}
@keyframes ur-shake{0%,100%{transform:rotate(0)}20%{transform:rotate(-7deg) scale(1.04)}40%{transform:rotate(6deg) scale(1.06)}60%{transform:rotate(-5deg) scale(1.08)}80%{transform:rotate(4deg) scale(1.1)}}
@keyframes ur-open{0%{opacity:1;transform:scale(1.1)}100%{opacity:0;transform:scale(1.9)}}
@keyframes ur-pop{0%{opacity:0;transform:scale(.3) rotate(-12deg)}60%{opacity:1;transform:scale(1.12) rotate(3deg)}100%{opacity:1;transform:none}}
@keyframes ur-spin{to{transform:rotate(360deg)}}
@keyframes ur-up{0%{opacity:0;transform:translateY(10px)}100%{opacity:1;transform:none}}
.ur-in{animation:ur-in .45s cubic-bezier(.2,.9,.3,1.15) both}
.ur-box{animation:ur-shake .75s ease-in-out .25s both,ur-open .35s ease-in 1s forwards}
.ur-rays{opacity:0;animation:ur-up .5s ease-out 1s forwards}
.ur-rays>span{animation:ur-spin 14s linear infinite}
.ur-item{opacity:0;animation:ur-pop .6s cubic-bezier(.2,.9,.3,1.3) 1.05s forwards}
.ur-text{opacity:0;animation:ur-up .45s ease-out 1.3s forwards}
@media (prefers-reduced-motion:reduce){.ur-box{display:none}.ur-in,.ur-rays,.ur-item,.ur-text{animation:none!important;opacity:1}}
`

/** Vorschau des Gegenstands – am Buddy, wo möglich. */
function Preview({ item }: { item: RevealItem }) {
  const look = getLook()
  const base = { size: 132, stage: BUDDY_STAGE, mood: 'cheer' as const, skin: look.skin, variant: look.variant }
  switch (item.kind) {
    case 'accessory':
      return <Buddy {...base} accessory={item.id} />
    case 'skin':
      return <Buddy {...base} skin={item.id} />
    case 'variant':
      return <Buddy {...base} variant={item.id} />
    case 'accent': {
      const a = ACCENTS.find((x) => x.id === item.id)
      const vars = a
        ? ({ '--c-ruby': a.base, '--c-ruby-dark': a.dark, '--c-ruby-light': a.light } as CSSProperties)
        : undefined
      return (
        <span style={vars}>
          <Buddy {...base} />
        </span>
      )
    }
    case 'frame':
      return (
        <span
          className={`grid h-[150px] w-[150px] place-items-center rounded-full ring-[6px] ${FRAME_RING[item.id] ?? ''}`}
        >
          <Buddy {...base} size={116} />
        </span>
      )
    default: {
      const Icon = item.kind === 'theme' ? Moon : item.kind === 'title' ? Type : ImageIcon
      return (
        <span className="grid h-[120px] w-[120px] place-items-center rounded-[34px] bg-white/10">
          <Icon size={52} strokeWidth={1.6} />
        </span>
      )
    }
  }
}

/** Einmal in App.tsx: zeigt neue Freischaltungen nacheinander als kleine Enthüllung. */
export function UnlockRevealHost() {
  const [queue, setQueue] = useState<RevealItem[]>([])
  const [equipped, setEquipped] = useState(false)
  useEffect(() => {
    // Ab jetzt wird gemerkt, was schon gezeigt wurde (Level-ups haben eine eigene Erstlauf-Sperre)
    try {
      if (localStorage.getItem(SEEN_KEY) == null) localStorage.setItem(SEEN_KEY, '[]')
    } catch {
      /* ignore */
    }
    const on = (e: Event) => setQueue((q) => [...q, ...(e as CustomEvent<RevealItem[]>).detail])
    window.addEventListener(EVENT, on)
    return () => window.removeEventListener(EVENT, on)
  }, [])
  const item = queue[0]
  useEffect(() => {
    if (!item) return
    setEquipped(false)
    const t = setTimeout(() => void haptic('success'), 1000)
    return () => clearTimeout(t)
  }, [item])
  if (!item) return null
  return (
    <Reveal
      key={`${item.kind}:${item.id}`}
      item={item}
      rest={queue.length - 1}
      equipped={equipped}
      onEquip={() => {
        equip(item)
        setEquipped(true)
        setTimeout(() => setQueue((q) => q.slice(1)), 550)
      }}
      onNext={() => setQueue((q) => q.slice(1))}
    />
  )
}

function Reveal({
  item,
  rest,
  equipped,
  onEquip,
  onNext,
}: {
  item: RevealItem
  rest: number
  equipped: boolean
  onEquip: () => void
  onNext: () => void
}) {
  useBackClose(onNext)
  return createPortal(
    <div
      className="anim-fade fixed inset-0 z-[90] flex items-center justify-center bg-black/70 px-5"
      role="dialog"
      aria-label="Neu freigeschaltet"
    >
      <style>{STYLE}</style>
      <div className="hero ur-in relative w-full max-w-sm overflow-hidden rounded-[30px] bg-cocoa px-6 pb-6 pt-7 text-center text-bg dark:bg-sand-light dark:text-cocoa">
        <p className="text-[12px] font-semibold uppercase tracking-[0.14em] text-bg/60 dark:text-cocoa-light">
          Neu freigeschaltet · {item.reason}
        </p>

        <div className="relative mx-auto mt-4 grid h-[190px] w-[190px] place-items-center">
          {/* graue Strahlen */}
          <span className="ur-rays pointer-events-none absolute inset-[-40px] overflow-hidden rounded-full" aria-hidden>
            <span
              className="absolute inset-0 rounded-full"
              style={{
                background:
                  'repeating-conic-gradient(from 0deg, rgb(255 255 255 / 0.07) 0deg 9deg, transparent 9deg 22deg)',
                maskImage: 'radial-gradient(circle, black 30%, transparent 70%)',
                WebkitMaskImage: 'radial-gradient(circle, black 30%, transparent 70%)',
              }}
            />
          </span>
          {/* Überraschungs-Box */}
          <span
            className="ur-box ink absolute grid h-[104px] w-[104px] place-items-center rounded-[30px] bg-[#2a2a2e]"
            aria-hidden
          >
            <Gift size={44} strokeWidth={1.7} className="text-white/85" />
          </span>
          <span className="ur-item relative">
            <Preview item={item} />
          </span>
        </div>

        <div className="ur-text">
          <p className="mt-3 text-[13px] font-medium text-bg/60 dark:text-cocoa-light">{KIND_NAME[item.kind]}</p>
          <h2 className="text-[30px] font-bold leading-tight tracking-[-0.03em]">{item.label}</h2>
          <div className="mt-6 grid grid-cols-[auto_1fr] gap-2">
            <button
              className="press h-[52px] rounded-full bg-bg/[0.12] px-5 text-[15px] font-semibold dark:bg-white/10"
              onClick={onNext}
            >
              {rest > 0 ? `Weiter (${rest})` : 'Später'}
            </button>
            <button
              className="press h-[52px] rounded-full bg-brand text-[15px] font-semibold text-on-brand"
              onClick={onEquip}
              disabled={equipped}
            >
              {equipped ? 'Angelegt ✓' : item.kind === 'accent' ? 'Farbe nutzen' : 'Anlegen'}
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  )
}
