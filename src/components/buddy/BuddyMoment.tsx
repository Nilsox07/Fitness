import { useCallback, useEffect, useId, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { ArrowRight } from 'lucide-react'
import { Confetti } from '../Confetti'
import type { BuddyMood } from '../../lib/buddyMood'
import { MyBuddy } from './MyBuddy'
import { Buddy } from './Buddy'
import { useBuddyLook } from './useBuddy'
import { BigNum } from '../ui/f2'

/**
 * Buddy-Momente — große Feiern (dunkle Hauptkarte über abgedunkeltem Bildschirm) für Schlüsselmomente
 * (Wochenziel, Buddy-Entwicklung, Level-up, Training abgeschlossen …).
 *
 * ## API (stabil)
 *
 * ```ts
 * import { showBuddyMoment } from '../components/buddy/BuddyMoment'
 *
 * showBuddyMoment({
 *   key: `workout-${workoutId}`,   // optional: einmalig pro Schlüssel (localStorage)
 *   mood: 'cheer',                  // optional, Standard 'cheer'
 *   title: 'Training geschafft!',
 *   subtitle: 'Push · 48 Min',      // optional
 *   chips: [{ value: '18', label: 'Sätze' }, '2 Rekorde'], // optional: Zahlen groß, Texte als Zeile
 * })
 * ```
 *
 * - Ausgelöst wird per `window`-CustomEvent `buddy-moment` (`BUDDY_MOMENT_EVENT`);
 *   angezeigt vom `BuddyMomentHost`, der in `App.tsx` einmal gemountet ist.
 * - Mehrere Momente kurz hintereinander werden nacheinander gezeigt (Warteschlange).
 * - Mit `key` erscheint ein Moment höchstens einmal (gemerkt unter `buddy_moments_seen`).
 * - Rückgabe: `true`, wenn der Moment angenommen wurde; `false`, wenn der Schlüssel schon
 *   gezeigt wurde oder kein Host gemountet ist.
 * - Schließen per Tipp, „Weiter", Escape oder automatisch nach `autoDismissMs` (Standard 6 s).
 * - Konfetti (abschaltbar per `confetti: false`) entfällt bei „Bewegung reduzieren".
 */

export const BUDDY_MOMENT_EVENT = 'buddy-moment'

export interface BuddyMomentChip {
  value: string
  label: string
  /** Zahl in der Akzentfarbe (z. B. Rekorde) */
  accent?: boolean
}

export interface BuddyMomentOptions {
  /** Einmal-Schlüssel, z. B. `goal-2026-W40`. Ohne Schlüssel: immer anzeigen. */
  key?: string
  /** Stimmung des großen Buddys (Standard: 'cheer'). */
  mood?: BuddyMood
  title: string
  subtitle?: string
  /** Kleine Kennzahlen-Chips: Text oder { value, label }. */
  chips?: (string | BuddyMomentChip)[]
  /** Wachstumsstufe überschreiben (Standard: eigene Stufe). */
  stage?: number
  /** Für „Buddy hat sich entwickelt": vorherige Stufe (zeigt alt → neu). */
  fromStage?: number
  /** Konfetti (Standard: true). */
  confetti?: boolean
  /** Automatisch schließen nach ms (Standard 6000; 0 = nie). */
  autoDismissMs?: number
  /** Beschriftung des Hauptknopfs (Standard: „Weiter"). */
  buttonLabel?: string
  /** Optionale Zweitaktion (z. B. „Teilen"); schließt den Moment danach. */
  action?: { label: string; onClick: () => void }
}

/** Event-Detail; `accepted` setzt der Host synchron. */
export interface BuddyMomentEventDetail {
  moment: BuddyMomentOptions
  accepted?: boolean
}

/** Zeigt einen großen Buddy-Moment. Siehe Dateikopf. */
export function showBuddyMoment(moment: BuddyMomentOptions): boolean {
  const detail: BuddyMomentEventDetail = { moment }
  try {
    window.dispatchEvent(new CustomEvent<BuddyMomentEventDetail>(BUDDY_MOMENT_EVENT, { detail }))
  } catch {
    return false
  }
  return detail.accepted === true
}

// ---------------------------------------------------------------------------
// Einmal-Speicher
// ---------------------------------------------------------------------------

const SEEN_KEY = 'buddy_moments_seen'
const SEEN_MAX = 80

function readSeen(): string[] {
  try {
    const raw = localStorage.getItem(SEEN_KEY)
    const arr: unknown = raw ? JSON.parse(raw) : []
    return Array.isArray(arr) ? arr.filter((x): x is string => typeof x === 'string') : []
  } catch {
    return []
  }
}

/** Wurde der Moment mit diesem Schlüssel schon gezeigt? */
export function hasSeenBuddyMoment(key: string): boolean {
  return readSeen().includes(key)
}

/** Merkt sich einen Schlüssel als gezeigt. */
export function markBuddyMomentSeen(key: string): void {
  try {
    const seen = readSeen().filter((k) => k !== key)
    seen.push(key)
    localStorage.setItem(SEEN_KEY, JSON.stringify(seen.slice(-SEEN_MAX)))
  } catch {
    /* ignore */
  }
}

// ---------------------------------------------------------------------------
// Overlay
// ---------------------------------------------------------------------------

const STYLE = `
@keyframes bm-in{0%{opacity:0;transform:translateY(24px) scale(.92)}100%{opacity:1;transform:none}}
@keyframes bm-hop{0%,100%{transform:translateY(0)}45%{transform:translateY(-12px)}60%{transform:translateY(0) scaleY(.96)}}
@keyframes bm-bar{from{transform:scaleX(1)}to{transform:scaleX(0)}}
.bm-in{animation:bm-in .45s cubic-bezier(.2,.9,.3,1.2) both}
.bm-hop{animation:bm-hop 1.1s ease-in-out .35s infinite}
.bm-bar{transform-origin:left;animation-name:bm-bar;animation-timing-function:linear;animation-fill-mode:both}
@media (prefers-reduced-motion:reduce){.bm-in,.bm-hop{animation:none!important}.bm-bar{display:none}}
`

function prefersReducedMotion(): boolean {
  try {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches
  } catch {
    return false
  }
}

/** Ein großer Buddy-Moment (Vollbild). Meist über `showBuddyMoment` + Host genutzt. */
export function BuddyMoment({ moment, onClose }: { moment: BuddyMomentOptions; onClose: () => void }) {
  const titleId = useId()
  const look = useBuddyLook()
  const closeRef = useRef(onClose)
  closeRef.current = onClose
  const btnRef = useRef<HTMLButtonElement>(null)
  const [confetti, setConfetti] = useState(() => moment.confetti !== false && !prefersReducedMotion())
  const auto = moment.autoDismissMs ?? 6000
  const mood = moment.mood ?? 'cheer'
  const stage = moment.stage ?? look.stage
  const confettiDone = useCallback(() => setConfetti(false), [])

  useEffect(() => {
    btnRef.current?.focus({ preventScroll: true })
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeRef.current()
    }
    window.addEventListener('keydown', onKey)
    const t = auto > 0 ? window.setTimeout(() => closeRef.current(), auto) : undefined
    return () => {
      window.removeEventListener('keydown', onKey)
      if (t) window.clearTimeout(t)
    }
  }, [auto])

  const stats = (moment.chips ?? []).filter((c): c is BuddyMomentChip => typeof c !== 'string').slice(0, 4)
  const notes = (moment.chips ?? []).filter((c): c is string => typeof c === 'string')

  return createPortal(
    <div
      className="anim-fade fixed inset-0 z-[60] flex items-center justify-center bg-black/70 px-5 pb-[env(safe-area-inset-bottom)] pt-[env(safe-area-inset-top)]"
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      onClick={() => closeRef.current()}
    >
      <style>{STYLE}</style>
      {confetti && <Confetti show onDone={confettiDone} />}

      {/* F2: eine dunkle Hauptkarte – Buddy, Titel, Kennzahlen als große Zahlen, eine Kapsel */}
      <div className="hero bm-in relative w-full max-w-sm overflow-hidden rounded-[30px] bg-cocoa px-6 pb-6 pt-6 text-center text-bg dark:bg-sand-light dark:text-cocoa">
        <div className="relative flex items-end justify-center gap-3">
          {moment.fromStage != null && (
            <>
              <Buddy
                size={72}
                mood="happy"
                stage={moment.fromStage}
                skin={look.skin}
                animate={false}
                className="relative mb-5 opacity-60 grayscale-[40%]"
              />
              <ArrowRight size={22} className="relative mb-11 shrink-0 opacity-50" aria-hidden />
            </>
          )}
          <div className="bm-hop relative">
            {moment.stage != null ? (
              <Buddy size={moment.fromStage != null ? 136 : 150} mood={mood} stage={stage} skin={look.skin} />
            ) : (
              <MyBuddy size={moment.fromStage != null ? 136 : 150} mood={mood} />
            )}
          </div>
        </div>

        <h2 id={titleId} className="relative mt-3 text-[28px] font-bold leading-tight tracking-[-0.03em]">
          {moment.title}
        </h2>
        {moment.subtitle && (
          <p className="relative mt-1.5 text-[15px] text-bg/60 dark:text-cocoa-light">{moment.subtitle}</p>
        )}
        {notes.length > 0 && <p className="tabular relative mt-1.5 text-sm font-semibold">{notes.join(' · ')}</p>}

        {stats.length > 0 && (
          <div
            className="relative mt-5 grid divide-x divide-bg/15 dark:divide-white/10"
            style={{ gridTemplateColumns: `repeat(${stats.length}, minmax(0, 1fr))` }}
          >
            {stats.map((c, i) => (
              <div key={i} className="min-w-0 px-1">
                <BigNum
                  value={c.value}
                  size={stats.length > 3 ? 'sm' : 'md'}
                  className={c.accent ? 'text-brand' : ''}
                />
                <p className="mt-1.5 truncate text-[11px] font-semibold uppercase tracking-[0.06em] text-bg/60 dark:text-cocoa-light">
                  {c.label}
                </p>
              </div>
            ))}
          </div>
        )}

        <div className={`relative mt-6 grid gap-2 ${moment.action ? 'grid-cols-[auto_1fr]' : ''}`}>
          {moment.action && (
            <button
              type="button"
              className="press h-[52px] rounded-full bg-bg/[0.12] px-5 text-[15px] font-semibold dark:bg-white/10"
              onClick={(e) => {
                e.stopPropagation()
                moment.action?.onClick()
                closeRef.current()
              }}
            >
              {moment.action.label}
            </button>
          )}
          <button
            ref={btnRef}
            type="button"
            className="press relative h-[52px] overflow-hidden rounded-full bg-brand text-[15px] font-semibold text-on-brand outline-none"
            onClick={(e) => {
              e.stopPropagation()
              closeRef.current()
            }}
          >
            {moment.buttonLabel ?? 'Weiter'}
            {auto > 0 && (
              <span
                className="bm-bar absolute inset-x-0 bottom-0 h-1 bg-black/20"
                style={{ animationDuration: `${auto}ms` }}
                aria-hidden
              />
            )}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  )
}
