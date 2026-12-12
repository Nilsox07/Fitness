// Ort fürs Homescreen-Widget „Laufwetter“ (nur Android-App). Grob gerundet und nur auf diesem Gerät gespeichert.

import { useState } from 'react'
import { MapPin } from 'lucide-react'
import { isNative } from '../../lib/native'
import { usePrefs } from '../../lib/prefs'
import { getWeatherLoc, roundLoc, setWeatherLoc } from '../../lib/outdoorWidget'

export function WeatherLocation() {
  const { hasHybrid } = usePrefs()
  const [loc, setLoc] = useState(getWeatherLoc)
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<string | null>(null)
  if (!isNative() || !hasHybrid) return null

  const locate = () => {
    if (!navigator.geolocation) return setMsg('Standort ist auf diesem Gerät nicht verfügbar.')
    setBusy(true)
    setMsg(null)
    navigator.geolocation.getCurrentPosition(
      (p) => {
        const r = roundLoc(p.coords.latitude, p.coords.longitude)
        setWeatherLoc(r)
        setLoc(r)
        setBusy(false)
      },
      () => {
        setBusy(false)
        setMsg('Kein Standort – erlaube „Ungefährer Standort“ in den App-Einstellungen.')
      },
      { enableHighAccuracy: false, timeout: 15000, maximumAge: 6 * 3600_000 },
    )
  }

  return (
    <section className="space-y-2">
      <h2 className="px-1 text-[12px] font-semibold uppercase tracking-[0.06em] text-cocoa-muted">Wetter-Widget</h2>
      <div className="overflow-hidden rounded-[24px] bg-cream">
        <div className="flex min-h-[56px] items-center gap-3 px-4 py-2.5">
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-[12px] bg-sand text-cocoa">
            <MapPin size={17} />
          </span>
          <div className="min-w-0 flex-1">
            <div className="text-[15px] font-semibold">Ort fürs Laufwetter</div>
            <div className="truncate text-xs text-cocoa-light">
              {loc ? 'Gespeichert · nur hier, ~1 km genau' : 'Für das Widget „Laufwetter“'}
            </div>
          </div>
          <button
            onClick={locate}
            disabled={busy}
            className="h-10 shrink-0 rounded-[10px] bg-cocoa px-3.5 text-[13px] font-semibold text-bg transition active:scale-95 disabled:opacity-50"
          >
            {busy ? 'Suche …' : loc ? 'Aktualisieren' : 'Standort nutzen'}
          </button>
        </div>
        {loc && (
          <button
            onClick={() => {
              setWeatherLoc(null)
              setLoc(null)
            }}
            className="min-h-[44px] w-full border-t border-sand-dark/40 px-4 py-2.5 text-left text-[13px] font-semibold text-cocoa-light"
          >
            Ort entfernen
          </button>
        )}
      </div>
      {msg && <p className="px-1 text-xs text-gold">{msg}</p>}
      <p className="px-1 text-xs text-cocoa-muted">Wetterdaten: Deutscher Wetterdienst (über Bright Sky).</p>
    </section>
  )
}
