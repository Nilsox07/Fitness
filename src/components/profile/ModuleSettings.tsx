import { useDietStyle } from '../../hooks/useNutrition'
import { useEffect, useState, type ReactNode } from 'react'
import { Droplet, Dumbbell, HeartPulse, Lock, Sparkles, Users, Utensils, Watch } from 'lucide-react'
import { usePrefs } from '../../lib/prefs'
import { useNutritionSettings } from '../../hooks/useNutrition'
import { useUserPrefs } from '../../hooks/usePrefsSync'
import { lastHealthSync, useHealthSync } from '../../hooks/useHealth'
import { agoText } from '../../lib/health'
import { withWatchWidgets, withWidget } from '../../lib/dashboard'
import {
  LIVE_FASTING_KEY,
  healthAvailability,
  healthConnect,
  healthHasPermissions,
  healthMissing,
  healthOpenSettings,
  isNative,
  liveFastingEnabled,
  liveStop,
} from '../../lib/native'
import { errText } from '../../lib/errorText'
import { Toggle } from './ui'
import { BigNum, Label } from '../ui/f2'

function Switch({ on, onChange, label }: { on: boolean; onChange: (v: boolean) => void; label: string }) {
  return <Toggle checked={on} onChange={onChange} label={label} />
}

/** Zeile der Bereiche-Liste: neutrale Symbol-Kachel, Name, eine Zeile Hinweis, Schalter. */
function ModuleRow({
  icon,
  title,
  hint,
  children,
}: {
  icon: ReactNode
  title: string
  hint: string
  children: ReactNode
}) {
  return (
    <div className="flex min-h-[60px] items-center gap-3 px-4 py-2.5">
      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-[12px] bg-sand text-cocoa">{icon}</span>
      <span className="min-w-0 flex-1">
        <span className="block text-[15px] font-semibold leading-snug">{title}</span>
        <span className="block truncate text-xs text-cocoa-light">{hint}</span>
      </span>
      {children}
    </div>
  )
}

/**
 * Profil → Bereiche: Was man nicht nutzt, verschwindet komplett (Tab, Widgets,
 * Erinnerungen). Die Smartwatch-Funktionen sind ohne Uhr gar nicht sichtbar.
 */
export function ModuleSettings() {
  const fasting = useDietStyle().fasting !== 'none'
  const {
    showNutrition,
    setShowNutrition,
    showSocial,
    setShowSocial,
    hasWatch,
    setHasWatch,
    hasCycle,
    setHasCycle,
    hasHybrid,
    setHasHybrid,
  } = usePrefs()
  const { data: settings } = useNutritionSettings()
  const [cycleConsent, setCycleConsent] = useState(false)
  const { prefs, save } = useUserPrefs()
  const sync = useHealthSync()
  const native = isNative()
  const [hc, setHc] = useState<'available' | 'not_installed' | 'update_required' | 'unsupported' | null>(null)
  const [granted, setGranted] = useState(false)
  const [missing, setMissing] = useState<string[]>([])
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<string | null>(null)
  const [liveFasting, setLiveFasting] = useState(liveFastingEnabled)
  const [lastSync, setLastSync] = useState(lastHealthSync)
  const [syncing, setSyncing] = useState(false)

  useEffect(() => {
    void healthAvailability().then(setHc)
    void healthHasPermissions().then(setGranted)
    void healthMissing().then(setMissing)
  }, [])

  function enableWatch() {
    setHasWatch(true)
    void save({ dashboard: withWatchWidgets(prefs.dashboard) })
  }

  async function connect() {
    setBusy(true)
    setMsg(null)
    try {
      const ok = await healthConnect()
      setGranted(ok)
      void healthMissing().then(setMissing)
      if (ok) {
        enableWatch()
        setMsg('Verbunden – deine Daten werden jetzt abgeglichen.')
        void sync()
      } else setMsg('Keine Berechtigung erteilt. Du kannst sie in Health Connect jederzeit nachholen.')
    } catch (e) {
      setMsg(errText(e, 'Verbinden hat nicht geklappt.'))
    } finally {
      setBusy(false)
    }
  }

  // Hauptkarte: welche Bereiche gerade an sind (Krafttraining immer)
  const showCycleRow = settings?.sex !== 'm' || hasCycle
  const areas: { on: boolean; icon: ReactNode; label: string }[] = [
    { on: true, icon: <Dumbbell size={17} />, label: 'Krafttraining' },
    { on: showNutrition, icon: <Utensils size={17} />, label: 'Ernährung' },
    { on: hasHybrid, icon: <HeartPulse size={17} />, label: 'Hybrid' },
    { on: showSocial, icon: <Users size={17} />, label: 'Community' },
    { on: hasWatch, icon: <Watch size={17} />, label: 'Uhr' },
    ...(showCycleRow ? [{ on: hasCycle, icon: <Droplet size={17} />, label: 'Zyklus' }] : []),
  ]
  const onCount = areas.filter((a) => a.on).length

  return (
    <div className="space-y-5">
      <section className="hero anim-rise bg-cocoa p-5 text-bg dark:bg-sand-light dark:text-cocoa">
        <p className="text-[13px] font-medium text-bg/60 dark:text-cocoa-light">Deine App</p>
        <BigNum value={onCount} unit={`von ${areas.length} Bereichen an`} size="xl" className="mt-1" />
        <div
          className="mt-4 flex gap-2"
          aria-label={areas
            .filter((a) => a.on)
            .map((a) => a.label)
            .join(', ')}
        >
          {areas.map((a) => (
            <span
              key={a.label}
              aria-hidden
              className={`grid h-10 w-10 place-items-center rounded-[12px] transition-colors ${
                a.on ? 'bg-bg/15 dark:bg-white/15' : 'opacity-30 ring-1 ring-inset ring-bg/20 dark:ring-white/20'
              }`}
            >
              {a.icon}
            </span>
          ))}
        </div>
      </section>

      <section className="anim-rise space-y-2">
        <div className="divide-y divide-sand-dark/40 overflow-hidden rounded-[24px] bg-cream">
          <ModuleRow icon={<Dumbbell size={18} />} title="Krafttraining" hint="Pläne, Sätze, Fortschritt">
            <span className="shrink-0 text-[13px] font-medium text-cocoa-muted">Immer an</span>
          </ModuleRow>
          <ModuleRow icon={<Utensils size={18} />} title="Ernährung" hint="Kalorien, Eiweiß, Wasser, Rezepte">
            <Switch on={showNutrition} label="Ernährung" onChange={setShowNutrition} />
          </ModuleRow>
          <ModuleRow
            icon={<HeartPulse size={18} />}
            title="Hybrid (Kraft + Ausdauer)"
            hint="Ausdauer-Plan & Laufwetter"
          >
            <Switch
              on={hasHybrid}
              label="Hybrid"
              onChange={(v) => {
                setHasHybrid(v)
                if (v && prefs.cardioPlan)
                  void save({ dashboard: withWidget(prefs.dashboard, 'cardioPlan', 'nextWorkout') })
              }}
            />
          </ModuleRow>
          <ModuleRow icon={<Users size={18} />} title="Community" hint="Freunde, Duelle, Bestenliste">
            <Switch on={showSocial} label="Community" onChange={setShowSocial} />
          </ModuleRow>
          <ModuleRow icon={<Watch size={18} />} title="Uhr & Health Connect" hint="Schlaf, Puls, Schritte, Tagesform">
            <Switch on={hasWatch} label="Smartwatch" onChange={(v) => (v ? enableWatch() : setHasWatch(false))} />
          </ModuleRow>
          {showCycleRow && (
            <ModuleRow icon={<Droplet size={18} />} title="Zyklus" hint="Periode & Phase für Tagesform und Gewicht">
              <Switch on={hasCycle} label="Zyklus" onChange={(v) => (v ? setCycleConsent(true) : setHasCycle(false))} />
            </ModuleRow>
          )}
          <ModuleRow icon={<Sparkles size={18} />} title="Spiel-Elemente" hint="Quests, XP und Level-Feiern">
            <Switch on={prefs.playful} label="Spiel-Elemente" onChange={(v) => void save({ playful: v })} />
          </ModuleRow>
        </div>
        <p className="px-1 text-xs text-cocoa-muted">Aus = Tabs, Widgets und Erinnerungen dazu verschwinden.</p>
      </section>

      {cycleConsent && !hasCycle && (
        <section className="card anim-rise space-y-3">
          <h3 className="text-[17px] font-semibold">Zyklus einschalten</h3>
          <p className="text-sm text-cocoa-light">
            Zyklusdaten sind Gesundheitsdaten. Sie sind nur für dich sichtbar, erscheinen nie in der Community und
            lassen sich jederzeit komplett löschen. Die Schätzung ist nicht zur Verhütung geeignet.
          </p>
          <div className="flex gap-2">
            <button className="btn-ghost flex-1" onClick={() => setCycleConsent(false)}>
              Abbrechen
            </button>
            <button
              className="btn-primary flex-1"
              onClick={() => {
                setHasCycle(true)
                setCycleConsent(false)
                void save({ dashboard: withWidget(prefs.dashboard, 'cycle', 'nextWorkout') })
              }}
            >
              Einverstanden
            </button>
          </div>
        </section>
      )}

      {hasWatch && (
        <section className="card anim-rise space-y-3">
          <Label>Uhr verbinden</Label>
          {!native ? (
            <p className="text-sm text-cocoa-light">
              Die Uhr-Daten kommen über <b>Health Connect</b> in der Android-App – von Samsung Galaxy Watch, Pixel
              Watch, Fitbit, Garmin, Polar, Withings, Oura und allen Apps, die dorthin schreiben.
            </p>
          ) : hc === 'not_installed' || hc === 'update_required' ? (
            <>
              <p className="text-sm text-cocoa-light">
                Dafür brauchst du die App <b>Health Connect</b> von Google
                {hc === 'update_required' ? ' in einer neueren Version' : ''}.
              </p>
              <a
                className="btn-primary w-full py-3"
                href="https://play.google.com/store/apps/details?id=com.google.android.apps.healthdata"
              >
                Health Connect im Play Store
              </a>
            </>
          ) : granted ? (
            <>
              <p className="text-[15px] font-semibold text-success">✓ Mit Health Connect verbunden</p>
              {missing.length > 0 && (
                <div className="space-y-2 rounded-2xl bg-sand p-3">
                  <p className="text-xs text-cocoa-light">
                    {missing.length} Datentypen sind noch nicht freigegeben (z. B. Sauerstoff, Atmung, Blutdruck, ältere
                    Daten). Mit Freigabe bekommst du die komplette Auswertung.
                  </p>
                  <button className="btn-primary w-full py-2.5" onClick={connect} disabled={busy}>
                    Alle Daten freigeben
                  </button>
                </div>
              )}
              {agoText(lastSync) && (
                <p className="px-1 text-xs text-cocoa-muted">Zuletzt abgeglichen: {agoText(lastSync)}</p>
              )}
              <div className="grid grid-cols-2 gap-2">
                <button
                  className="btn-ghost py-2.5"
                  disabled={syncing}
                  onClick={async () => {
                    setSyncing(true)
                    await sync()
                    setLastSync(lastHealthSync())
                    setSyncing(false)
                  }}
                >
                  {syncing ? 'Gleiche ab …' : 'Jetzt abgleichen'}
                </button>
                <button className="btn-ghost py-2.5" onClick={() => void healthOpenSettings()}>
                  Berechtigungen
                </button>
              </div>
            </>
          ) : (
            <>
              <p className="text-sm text-cocoa-light">
                Erlaube den Zugriff auf Aktivitäten, Schlaf, Puls und Schritte. Wir speichern nur Zusammenfassungen.
              </p>
              <button className="btn-primary w-full py-3" onClick={connect} disabled={busy}>
                {busy ? 'Verbinde…' : 'Mit Health Connect verbinden'}
              </button>
            </>
          )}
          {msg && <p className="text-xs text-cocoa-light">{msg}</p>}
        </section>
      )}

      {native && showNutrition && fasting && (
        <div className="overflow-hidden rounded-[24px] bg-cream">
          <ModuleRow
            icon={<Lock size={18} />}
            title="Fasten auf dem Sperrbildschirm"
            hint="Countdown bis zum Essensfenster"
          >
            <Switch
              on={liveFasting}
              label="Fasten auf dem Sperrbildschirm"
              onChange={(v) => {
                try {
                  localStorage.setItem(LIVE_FASTING_KEY, v ? '1' : '0')
                } catch {
                  /* ignore */
                }
                setLiveFasting(v)
                if (!v) void liveStop('fasting')
              }}
            />
          </ModuleRow>
        </div>
      )}
    </div>
  )
}
