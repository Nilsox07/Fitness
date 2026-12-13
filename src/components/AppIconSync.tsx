import { useEffect, useState } from 'react'
import { useUserPrefs } from '../hooks/usePrefsSync'
import { iconColorFor } from '../lib/appIcon'
import { ACCENT_EVENT, getAccentId } from '../lib/cosmetics'
import { isNative, setAppIconColor } from '../lib/native'

/**
 * Nur in der Android-App: App-Icon an die App-Farbe angleichen – beim Start und wenn die Farbe oder
 * die Einstellung „App-Icon in App-Farbe“ wechselt. Android prüft selbst, ob schon das richtige Icon aktiv ist.
 */
export function AppIconSync() {
  if (!isNative()) return null
  return <AppIconSyncInner />
}

function AppIconSyncInner() {
  const { prefs, ready } = useUserPrefs()
  const [accent, setAccent] = useState(getAccentId)
  useEffect(() => {
    const on = () => setAccent(getAccentId())
    window.addEventListener(ACCENT_EVENT, on)
    return () => window.removeEventListener(ACCENT_EVENT, on)
  }, [])
  const follow = prefs.iconFollowsAccent
  useEffect(() => {
    // Erst nach dem Laden der Einstellungen – sonst kurz der Standard „an“, obwohl abgeschaltet
    if (ready) void setAppIconColor(iconColorFor(accent, follow))
  }, [ready, accent, follow])
  return null
}
