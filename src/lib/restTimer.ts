// Satzpause für die ganze App: läuft auf jeder Seite weiter und übersteht einen Neustart (Endzeit im Gerät).
// Genau ein Taktgeber, genau ein Ton – egal, wie viele Stellen die Pause anzeigen.

import { cancelRestDone, liveStart, liveStop, scheduleRestDone } from './native'

export interface RestState {
  /** Endzeit (ms) oder null = keine Pause */
  endAt: number | null
  /** Länge der laufenden Pause in Sekunden (für den Balken) */
  running: number
  /** verbleibende Sekunden, ≤ 0 = „Los!“ */
  left: number | null
}

const KEY = 'rest_running'
const IDLE: RestState = { endAt: null, running: 0, left: null }
let state: RestState = IDLE
let timer: ReturnType<typeof setInterval> | undefined
let hide: ReturnType<typeof setTimeout> | undefined
let onOver: () => void = () => {}
const listeners = new Set<() => void>()

/** Gespeicherte Pause lesen – abgelaufene und unsinnige zählen nicht. */
export function parseRest(raw: string | null, now: number): { endAt: number; running: number } | null {
  try {
    const v = JSON.parse(raw ?? 'null') as { endAt?: unknown; running?: unknown } | null
    const endAt = Number(v?.endAt)
    const running = Number(v?.running)
    return endAt > now && endAt - now < 3_600_000 && running > 0 ? { endAt, running } : null
  } catch {
    return null
  }
}

const secondsLeft = (endAt: number) => Math.ceil((endAt - Date.now()) / 1000)

function set(next: RestState) {
  state = next
  try {
    if (next.endAt) localStorage.setItem(KEY, JSON.stringify({ endAt: next.endAt, running: next.running }))
    else localStorage.removeItem(KEY)
  } catch {
    /* ohne Speicher: gilt bis zum Neustart */
  }
  listeners.forEach((l) => l())
}

function tick() {
  if (state.endAt == null) return
  const left = secondsLeft(state.endAt)
  if (left === state.left) return
  state = { ...state, left }
  listeners.forEach((l) => l())
  if (left > 0) return
  clearInterval(timer)
  onOver()
  // App ist offen: Ton reicht, die geplante Benachrichtigung wieder wegnehmen
  if (typeof document !== 'undefined' && document.visibilityState === 'visible') void cancelRestDone()
  void liveStop('rest')
  // „Los!“ kurz stehen lassen
  clearTimeout(hide)
  hide = setTimeout(() => set(IDLE), 1500)
}

function run(endAt: number, running: number, schedule: boolean) {
  clearInterval(timer)
  clearTimeout(hide)
  set({ endAt, running, left: secondsLeft(endAt) })
  timer = setInterval(tick, 250)
  if (!schedule) return
  // Android: Countdown auf dem Sperrbildschirm + „Pause vorbei“, auch bei gesperrtem Handy
  void liveStart({ kind: 'rest', title: 'Satzpause', body: 'Gleich geht’s weiter', endsAt: endAt })
  void scheduleRestDone(endAt)
}

export function startRest(seconds: number) {
  if (seconds > 0) run(Date.now() + seconds * 1000, seconds, true)
}

export function stopRest() {
  if (state.endAt == null) return
  clearInterval(timer)
  clearTimeout(hide)
  set(IDLE)
  void liveStop('rest')
  void cancelRestDone()
}

export function addRest(delta: number) {
  if (state.endAt == null || (state.left ?? 0) <= 0) return
  const endAt = state.endAt + delta * 1000
  if (endAt <= Date.now()) stopRest()
  else run(endAt, Math.max(state.running, secondsLeft(endAt)), true)
}

/** Beim App-Start: laufende Pause fortsetzen (Benachrichtigung ist noch geplant). */
export function restoreRest() {
  if (state.endAt != null) return
  try {
    const saved = parseRest(localStorage.getItem(KEY), Date.now())
    if (saved) run(saved.endAt, saved.running, false)
    else localStorage.removeItem(KEY)
  } catch {
    /* ignore */
  }
}

/** Was passiert, wenn die Pause vorbei ist (Ton + Vibration). */
export function setRestOver(fn: () => void) {
  onOver = fn
}

export const getRest = () => state
export function subscribeRest(fn: () => void): () => void {
  listeners.add(fn)
  return () => {
    listeners.delete(fn)
  }
}
