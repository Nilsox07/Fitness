// Buddy-Hinweis als kurzes Popup über dem Buddy-Knopf statt fest in der Seite: welche Seite welche
// Hinweise hat und wie oft Buddy sich melden darf. Reine Logik – getestet in buddyNudge.test.ts.

import type { TipPage } from './buddyTips'

/** Welche Hinweise passen zur aktuellen Seite? `null` = hier meldet sich Buddy nicht von selbst. */
export function tipPageFor(pathname: string, search = ''): TipPage | null {
  const view = new URLSearchParams(search).get('view')
  if (pathname === '/today') return view === 'fortschritt' ? 'progress' : 'today'
  if (pathname === '/') return view === 'verlauf' ? null : 'training'
  if (pathname === '/nutrition') return !view || view === 'tag' ? 'nutrition' : null
  const direct: Record<string, TipPage> = {
    '/social': 'social',
    '/sleep': 'sleep',
    '/vitals': 'vitals',
    '/cycle': 'cycle',
    '/insights': 'insights',
    '/journal': 'journal',
    '/hybrid': 'hybrid',
    '/cardio': 'cardio',
  }
  return direct[pathname] ?? null
}

/** Höchstens so viele Popups am Tag … */
export const NUDGES_PER_DAY = 3
/** … und mindestens so lange Ruhe dazwischen. */
export const NUDGE_GAP_MS = 3 * 60_000

export interface NudgeLog {
  day: string
  /** Schon gezeigte Hinweise (Schlüssel) an diesem Tag */
  keys: string[]
  /** Zeitpunkt des letzten Popups (ms) */
  last: number
}

export function parseNudgeLog(raw: string | null, day: string): NudgeLog {
  const empty = { day, keys: [], last: 0 }
  if (!raw) return empty
  try {
    const s = JSON.parse(raw) as Partial<NudgeLog> | null
    if (!s || s.day !== day || !Array.isArray(s.keys)) return empty
    return { day, keys: s.keys.filter((k): k is string => typeof k === 'string'), last: Number(s.last) || 0 }
  } catch {
    return empty
  }
}

/** Darf Buddy diesen Hinweis jetzt als Popup zeigen? Jeder Hinweis höchstens einmal am Tag. */
export function mayNudge(log: NudgeLog, key: string, now: number): boolean {
  if (log.keys.includes(key)) return false
  if (log.keys.length >= NUDGES_PER_DAY) return false
  return now - log.last >= NUDGE_GAP_MS
}

export function noteNudge(log: NudgeLog, key: string, now: number): NudgeLog {
  return { day: log.day, keys: [...log.keys.filter((k) => k !== key), key], last: now }
}
