// Gesehene oder weggetippte Rückblicke (nur dieses Gerät) – dann verschwindet die Karte auf „Heute“.
import { useSyncExternalStore } from 'react'
import type { RecapKey } from './recap'

const KEY = 'recap_seen'
const listeners = new Set<() => void>()
const raw = () => {
  try {
    return localStorage.getItem(KEY) ?? ''
  } catch {
    return ''
  }
}

export function markRecapSeen(key: RecapKey) {
  try {
    const seen = raw().split(',').filter(Boolean)
    if (!seen.includes(key)) localStorage.setItem(KEY, [...seen, key].slice(-24).join(','))
  } catch {
    /* ignore */
  }
  listeners.forEach((l) => l())
}

export function useRecapSeen(): string[] {
  const v = useSyncExternalStore((fn) => {
    listeners.add(fn)
    return () => {
      listeners.delete(fn)
    }
  }, raw)
  return v.split(',').filter(Boolean)
}
