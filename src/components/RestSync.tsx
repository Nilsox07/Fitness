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
    const accountEmpty = !prefs.rest.seconds && Object.keys(prefs.rest.perExercise).length === 0
    if (accountEmpty) {
      // Erstes Mal: bisher nur auf dem Gerät gespeicherte Pausen ins Konto übernehmen
      const local = normalizeRest(localRestSettings())
      if (local.seconds || Object.keys(local.perExercise).length) void saveRef.current({ rest: local })
    } else {
      // Danach gilt das Konto – auch Entferntes (zurück auf Standard) kommt auf allen Geräten an
      applyRestSettings(prefs.rest, true)
    }
  }, [ready, prefs.rest])

  useEffect(() => {
    const onChange = () => void saveRef.current({ rest: normalizeRest(localRestSettings()) })
    window.addEventListener(REST_CHANGED_EVENT, onChange)
    return () => window.removeEventListener(REST_CHANGED_EVENT, onChange)
  }, [])

  return null
}
