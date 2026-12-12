import { useDietStyle } from '../../hooks/useNutrition'
import { useEffect, useState } from 'react'
import { Bell, BellRing, Check, Send } from 'lucide-react'
import { useAuth } from '../../lib/auth'
import { isNative, notifyPermission, requestNotifyPermission, sendTestReminder } from '../../lib/native'
import { enablePush, pushSupported, sendTestPush } from '../../lib/push'
import { fcmRegistered, registerFcm } from '../../lib/fcm'
import { localDate, shiftDate } from '../../lib/day'
import { usePrefs } from '../../lib/prefs'
import { useShareCheat } from '../../hooks/useShareCheat'
import { useUserPrefs } from '../../hooks/usePrefsSync'
import { NOTIFY_GROUPS, NOTIFY_ITEMS, deviceTimeZone, type NotifyKind, type NotifySetting } from '../../lib/notify'
import { Group, Toggle } from './ui'
import { errText } from '../../lib/errorText'

const WEEKDAYS = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So']

/** Ist auf DIESEM Gerät ein Push-Abo aktiv (App: Benachrichtigungen erlaubt)? */
function useDeviceSubscribed(): [boolean | null, () => void] {
  const [state, setState] = useState<boolean | null>(null)
  const check = () => {
    if (isNative()) {
      void notifyPermission().then((g) => setState(!!g))
      return
    }
    if (!pushSupported || Notification.permission !== 'granted') {
      setState(false)
      return
    }
    navigator.serviceWorker.ready
      .then((r) => r.pushManager.getSubscription())
      .then((s) => setState(!!s))
      .catch(() => setState(false))
  }
  useEffect(check, [])
  return [state, check]
}

/** Profil → Benachrichtigungen: Gerät aktivieren, dann jede Erinnerung einzeln an/aus + Uhrzeit. */
export function NotificationSettings() {
  const { user } = useAuth()
  const { prefs, save, ready } = useUserPrefs()
  const [subscribed, recheck] = useDeviceSubscribed()
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<string | null>(null)
  const shareCheat = useShareCheat()
  const { showNutrition, showSocial, hasWatch } = usePrefs()
  // Essensfenster nur für Leute, die Intervallfasten machen
  const fasting = useDietStyle().fasting !== 'none'
  // Gruppen ausgeblendeter Module nicht anbieten
  const groups = NOTIFY_GROUPS.filter((g) => (g !== 'Ernährung' || showNutrition) && (g !== 'Community' || showSocial))

  // Zeitzone mitschicken, damit der Server die Uhrzeiten richtig umrechnet – erst nach dem Laden,
  // sonst würde ein Speichern auf Basis der Standardwerte die echten Einstellungen überschreiben
  useEffect(() => {
    if (!ready) return
    const tz = deviceTimeZone()
    if (prefs.tz !== tz) void save({ tz })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, prefs.tz])

  function update(kind: NotifyKind, patch: Partial<NotifySetting>) {
    void save({ notify: { ...prefs.notify, [kind]: { ...prefs.notify[kind], ...patch } } })
  }

  async function activate() {
    if (!user) return
    setBusy(true)
    setMsg(null)
    try {
      if (isNative()) {
        const ok = await requestNotifyPermission()
        // Zusätzlich für Server-Push (Freunde, wenn die App länger zu ist) anmelden – falls eingebaut
        if (ok) await registerFcm(user.id, shiftDate(localDate(), 1))
        recheck()
        setMsg(
          ok
            ? 'Aktiviert – teste es gleich mit „Testen“.'
            : 'Nicht erlaubt. Du kannst es in den Android-Einstellungen der App nachholen.',
        )
        return
      }
      await enablePush(user.id)
      recheck()
      setMsg('Aktiviert – teste es gleich mit „Testen“.')
    } catch (e) {
      setMsg(errText(e, 'Aktivieren fehlgeschlagen.'))
    } finally {
      setBusy(false)
    }
  }

  async function test() {
    setBusy(true)
    setMsg(null)
    try {
      if (isNative()) {
        // Mit Server-Push den ganzen Weg testen (Server → Firebase → Handy), sonst lokal
        if (fcmRegistered()) setMsg(await sendTestPush())
        else setMsg((await sendTestReminder()) ? 'Kommt in 5 Sekunden.' : 'Senden fehlgeschlagen.')
        return
      }
      setMsg(await sendTestPush())
    } catch {
      setMsg('Senden fehlgeschlagen.')
    } finally {
      setBusy(false)
    }
  }

  const isIos = /iPhone|iPad|iPod/.test(navigator.userAgent)
  const standalone = window.matchMedia?.('(display-mode: standalone)').matches

  return (
    <div className="space-y-6">
      <section className="hero anim-rise bg-cocoa p-5 text-bg dark:bg-sand-light dark:text-cocoa">
        <div className="flex items-center gap-3">
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-bg/10 dark:bg-white/10">
            {subscribed ? <BellRing size={20} /> : <Bell size={20} />}
          </span>
          <div className="min-w-0 flex-1">
            <div className="text-[17px] font-semibold leading-snug">
              {subscribed ? 'Auf diesem Gerät an' : 'Auf diesem Gerät aus'}
            </div>
            <div className="truncate text-[13px] text-bg/60 dark:text-cocoa-light">
              {subscribed ? 'Buddy meldet sich nur, wenn etwas fehlt' : 'Einmal erlauben, dann unten auswählen'}
            </div>
          </div>
          {subscribed && <Check size={20} strokeWidth={3} className="shrink-0 text-brand" aria-label="Aktiv" />}
        </div>
        <div className="mt-4 flex gap-2">
          {!subscribed && (
            <button
              className="btn-primary h-12 flex-1 gap-1.5"
              onClick={activate}
              disabled={busy || !(pushSupported || isNative())}
            >
              <Bell size={16} /> Aktivieren
            </button>
          )}
          <button
            className="btn h-12 flex-1 gap-1.5 bg-bg/10 text-bg dark:bg-white/5 dark:text-cocoa"
            onClick={test}
            disabled={busy}
          >
            <Send size={15} /> Testen
          </button>
        </div>
        {msg && <p className="anim-fade mt-2.5 text-[13px] text-bg/70 dark:text-cocoa-light">{msg}</p>}
        {!pushSupported && !isNative() && (
          <p className="mt-2.5 text-[13px] text-bg/70 dark:text-cocoa-light">
            {isIos && !standalone
              ? 'Auf dem iPhone nur mit der App auf dem Home-Bildschirm (Teilen → „Zum Home-Bildschirm“).'
              : 'Dieser Browser unterstützt keine Push-Benachrichtigungen.'}
          </p>
        )}
      </section>

      {groups.map((g) => (
        <Group
          key={g}
          title={g}
          footer={g === 'Community' ? 'Deine Cheat-Meals teilst du nur mit dem zweiten Schalter.' : undefined}
        >
          {NOTIFY_ITEMS.filter(
            (i) => i.group === g && (i.kind !== 'fasting' || fasting) && (i.kind !== 'bedtime' || hasWatch),
          ).map((item) => {
            const s = prefs.notify[item.kind]
            return (
              <div key={item.kind} className="px-4 py-3">
                <div className="flex items-center gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="text-[15px] font-semibold">{item.label}</div>
                    <div className="line-clamp-2 text-xs leading-snug text-cocoa-light">{item.hint}</div>
                  </div>
                  {s.on && s.time && (
                    <input
                      type="time"
                      step={300}
                      aria-label={`Uhrzeit ${item.label}`}
                      className="tabular h-10 w-[5.25rem] shrink-0 rounded-[10px] bg-sand px-2 text-center text-sm font-semibold outline-none focus:ring-2 focus:ring-ruby [&::-webkit-calendar-picker-indicator]:hidden"
                      value={s.time}
                      onChange={(e) => e.target.value && update(item.kind, { time: e.target.value })}
                    />
                  )}
                  <Toggle checked={s.on} onChange={(on) => update(item.kind, { on })} label={item.label} />
                </div>
                {s.on && s.days && (
                  <div className="mt-2.5 flex gap-1.5" role="group" aria-label={`Tage ${item.label}`}>
                    {WEEKDAYS.map((d, i) => {
                      const on = s.days!.includes(i)
                      return (
                        <button
                          key={d}
                          type="button"
                          aria-pressed={on}
                          onClick={() => {
                            const days = on ? s.days!.filter((x) => x !== i) : [...s.days!, i]
                            if (days.length) update(item.kind, { days: days.sort() })
                          }}
                          className={`h-9 flex-1 rounded-[10px] text-xs font-semibold transition-colors duration-200 active:scale-95 ${
                            on ? 'bg-cocoa text-bg' : 'bg-sand text-cocoa-light'
                          }`}
                        >
                          {d}
                        </button>
                      )
                    })}
                  </div>
                )}
              </div>
            )
          })}
          {g === 'Community' && (
            <div className="flex items-center gap-3 px-4 py-3">
              <div className="min-w-0 flex-1">
                <div className="text-[15px] font-semibold">Meine Cheat-Meals teilen</div>
                <div className="text-xs leading-snug text-cocoa-light">Freunde bekommen dann einen Cheat-Alarm</div>
              </div>
              <Toggle checked={shareCheat.on} onChange={shareCheat.set} label="Meine Cheat-Meals teilen" />
            </div>
          )}
        </Group>
      ))}

      <p className="px-1 text-xs leading-relaxed text-cocoa-muted">
        Höchstens einmal am Tag und nur, wenn noch etwas fehlt · Zeitzone {prefs.tz ?? deviceTimeZone()}
      </p>
    </div>
  )
}
