import { useEffect, useRef } from 'react'
import { useUserPrefs } from '../hooks/usePrefsSync'
import { normalizeRest } from '../lib/userPrefs'
import { REST_CHANGED_EVENT, applyRestSettings, localRestSettings } from '../lib/workoutSession'

/**
 * Pausen-Einstellungen (Standard + je Übung) geräteübergreifend halten:
 * beim Start Konto → Gerät (bisher nur auf dem Gerät gespeicherte Werte werden einmal hochgeladen),
 * bei jeder Änderung Gerät → Konto. Vorher gingen sie bei Neuinstallation verloren (dann wieder 2:00).
 */
export function RestSync() {
  const { prefs, save, ready } = useUserPrefs()
  const synced = useRef(false)
  const saveRef = useRef(save)
  saveRef.current = save

  useEffect(() => {
    if (!ready || synced.current) return
    synced.current = true
    applyRestSettings(prefs.rest)
    const merged = normalizeRest(localRestSettings())
    if (JSON.stringify(merged) !== JSON.stringify(prefs.rest)) void saveRef.current({ rest: merged })
  }, [ready, prefs.rest])

  useEffect(() => {
    const onChange = () => void saveRef.current({ rest: normalizeRest(localRestSettings()) })
    window.addEventListener(REST_CHANGED_EVENT, onChange)
    return () => window.removeEventListener(REST_CHANGED_EVENT, onChange)
  }, [])

  return null
}
