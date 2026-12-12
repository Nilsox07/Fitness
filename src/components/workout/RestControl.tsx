import { useCallback, useEffect, useRef, useState } from 'react'
import { Settings2, Timer, X } from 'lucide-react'
import { PremiumSheet } from '../ui/PremiumSheet'
import { InfoTip } from '../ui/InfoTip'
import {
  getExerciseRest,
  getRestMode,
  getRestSeconds,
  setExerciseRest,
  setRestMode,
  setRestSeconds,
  type RestMode,
} from '../../lib/workoutSession'
import {
  cancelRestDone,
  exactAlarmsAllowed,
  isNative,
  liveStart,
  liveStop,
  openExactAlarmSettings,
  scheduleRestDone,
} from '../../lib/native'

const PRESETS = [60, 90, 120, 180]

function beep() {
  try {
    const Ctx =
      window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
    const ctx = new Ctx()
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.connect(gain)
    gain.connect(ctx.destination)
    osc.frequency.value = 880
    gain.gain.setValueAtTime(0.001, ctx.currentTime)
    gain.gain.exponentialRampToValueAtTime(0.4, ctx.currentTime + 0.02)
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.5)
    osc.start()
    osc.stop(ctx.currentTime + 0.5)
  } catch {
    /* kein Ton – egal */
  }
  try {
    navigator.vibrate?.([200, 80, 200])
  } catch {
    /* keine Vibration – egal */
  }
}

export interface RestTimer {
  left: number | null
  /** Eingestellte Standardpause */
  total: number
  /** Länge der gerade laufenden Pause (für den Balken) */
  running: number
  mode: RestMode
  start: (sec?: number) => void
  stop: () => void
  add: (delta: number) => void
  setTotal: (sec: number) => void
  setMode: (m: RestMode) => void
}

/** Pausentimer auf Basis einer Endzeit (bleibt korrekt, auch wenn das Handy kurz schläft). */
export function useRestTimer(): RestTimer {
  const [total, setTotalState] = useState(getRestSeconds)
  const [mode, setModeState] = useState<RestMode>(getRestMode)
  const [endAt, setEndAt] = useState<number | null>(null)
  const [running, setRunning] = useState(total)
  const [left, setLeft] = useState<number | null>(null)
  const beeped = useRef(false)

  useEffect(() => {
    if (endAt == null) {
      setLeft(null)
      return
    }
    beeped.current = false
    // „Los!" kurz stehen lassen, dann ausblenden — aber nur, wenn inzwischen keine
    // neue Pause gestartet wurde (Timeout wird beim Wechsel von endAt verworfen).
    let hide: ReturnType<typeof setTimeout> | undefined
    const tick = () => {
      const l = Math.ceil((endAt - Date.now()) / 1000)
      setLeft(l)
      if (l <= 0 && !beeped.current) {
        beeped.current = true
        beep()
        // App ist offen: Ton reicht, die geplante Benachrichtigung wieder wegnehmen
        if (document.visibilityState === 'visible') void cancelRestDone()
        hide = setTimeout(() => setEndAt((cur) => (cur === endAt ? null : cur)), 1200)
      }
    }
    tick()
    const id = setInterval(tick, 250)
    return () => {
      clearInterval(id)
      if (hide) clearTimeout(hide)
    }
  }, [endAt])

  // Android: Countdown auf dem Sperrbildschirm + „Pause vorbei“, auch wenn die App im Hintergrund ist
  // oder das Handy gesperrt. Neu planen nur, wenn sich die Endzeit wirklich ändert (Start, ±15 s).
  useEffect(() => {
    if (endAt == null || endAt <= Date.now()) {
      void liveStop('rest')
      if (endAt == null) void cancelRestDone()
      return
    }
    void liveStart({ kind: 'rest', title: 'Satzpause', body: 'Gleich geht’s weiter', endsAt: endAt })
    void scheduleRestDone(endAt)
  }, [endAt])

  const start = useCallback(
    (sec?: number) => {
      const d = sec ?? total
      setRunning(d)
      setEndAt(Date.now() + d * 1000)
    },
    [total],
  )
  const stop = useCallback(() => setEndAt(null), [])
  const add = useCallback(
    (delta: number) => setEndAt((e) => (e == null ? e : Math.max(Date.now(), e + delta * 1000))),
    [],
  )
  const setTotal = useCallback((sec: number) => {
    setTotalState(sec)
    setRestSeconds(sec)
  }, [])
  const setMode = useCallback((m: RestMode) => {
    setModeState(m)
    setRestMode(m)
  }, [])

  return { left, total, running, mode, start, stop, add, setTotal, setMode }
}

const mmss = (s: number) => `${Math.floor(Math.max(0, s) / 60)}:${String(Math.max(0, s) % 60).padStart(2, '0')}`

/** Timer-Steuerung für die Aktionsleiste (läuft → Countdown, sonst Start-Button). */
export function RestControl({
  timer,
  exercise,
}: {
  timer: RestTimer
  /** Aktive Übung — für eine eigene Pausenlänge pro Übung */
  exercise?: { id: string; name: string }
}) {
  const [settings, setSettings] = useState(false)
  // Android 14+: ohne „Wecker & Erinnerungen“ kann „Pause vorbei“ bei gesperrtem Handy etwas später kommen
  const [exact, setExact] = useState<boolean | null>(null)
  useEffect(() => {
    if (settings && isNative()) void exactAlarmsAllowed().then(setExact)
  }, [settings])
  const [exRest, setExRestState] = useState<number | null>(null)
  useEffect(() => {
    setExRestState(exercise ? getExerciseRest(exercise.id) : null)
  }, [exercise?.id])
  const base = exRest ?? timer.total

  if (timer.left != null) {
    const pct = Math.max(0, Math.min(100, (timer.left / Math.max(1, timer.running)) * 100))
    const over = timer.left <= 0
    return (
      <div className="anim-fade flex h-12 min-w-0 flex-1 items-center gap-1.5 pl-3">
        <span
          className={`tabular w-[3.6rem] shrink-0 text-[26px] font-bold leading-none tracking-[-0.035em] ${
            over ? 'text-brand' : 'text-cocoa'
          }`}
          aria-live="polite"
        >
          {over ? 'Los!' : mmss(timer.left)}
        </span>
        {/* Restzeit als schmaler Balken, der abläuft */}
        <span className="mx-1 h-1.5 min-w-0 flex-1 overflow-hidden rounded-full bg-sand" aria-hidden>
          <span
            className="block h-full rounded-full bg-brand transition-[width] duration-300 ease-linear"
            style={{ width: `${pct}%` }}
          />
        </span>
        <button
          className="tabular h-12 shrink-0 rounded-[14px] bg-sand px-3 text-[13px] font-semibold text-cocoa transition active:scale-95"
          onClick={() => timer.add(-15)}
          aria-label="15 Sekunden weniger"
        >
          −15
        </button>
        <button
          className="tabular h-12 shrink-0 rounded-[14px] bg-sand px-3 text-[13px] font-semibold text-cocoa transition active:scale-95"
          onClick={() => timer.add(15)}
          aria-label="15 Sekunden mehr"
        >
          +15
        </button>
        <button
          className="grid h-12 w-12 shrink-0 place-items-center rounded-[14px] bg-cocoa text-bg transition active:scale-95"
          onClick={timer.stop}
          aria-label="Pause beenden"
        >
          <X size={18} strokeWidth={2.5} />
        </button>
      </div>
    )
  }

  return (
    <>
      <div className="flex h-12 shrink-0 items-stretch overflow-hidden rounded-[14px] bg-sand">
        <button
          className="tabular flex items-center gap-1.5 pl-3.5 pr-2.5 text-[15px] font-semibold text-cocoa transition active:bg-sand-dark"
          onClick={() => timer.start(base)}
          aria-label="Pause starten"
        >
          <Timer size={17} className="text-cocoa-light" />
          {mmss(base)}
        </button>
        <button
          className="grid w-10 place-items-center pr-1 text-cocoa-muted transition active:bg-sand-dark"
          onClick={() => setSettings(true)}
          aria-label="Timer-Einstellungen"
        >
          <Settings2 size={16} />
        </button>
      </div>

      {settings && (
        <PremiumSheet
          title="Pausentimer"
          subtitle="Pause zwischen den Sätzen"
          leading={
            <span className="grid h-10 w-10 place-items-center rounded-[14px] bg-cream text-cocoa">
              <Timer size={18} />
            </span>
          }
          onClose={() => setSettings(false)}
        >
          <div>
            <div className="mb-1.5 px-1 text-[12px] font-semibold uppercase tracking-[0.06em] text-cocoa-muted">
              Dauer
            </div>
            <div className="mb-2 flex items-center justify-between rounded-[14px] bg-cream p-1">
              <button
                className="grid h-10 w-10 place-items-center rounded-[14px] bg-sand text-lg text-cocoa transition active:scale-90 disabled:opacity-30"
                aria-label="Standard-Pause verringern"
                disabled={timer.total <= 15}
                onClick={() => timer.setTotal(Math.max(15, timer.total - 15))}
              >
                −
              </button>
              <span className="tabular text-[22px] font-bold tracking-[-0.03em]">{mmss(timer.total)}</span>
              <button
                className="grid h-10 w-10 place-items-center rounded-[14px] bg-sand text-lg text-cocoa transition active:scale-90 disabled:opacity-30"
                aria-label="Standard-Pause erhöhen"
                disabled={timer.total >= 600}
                onClick={() => timer.setTotal(Math.min(600, timer.total + 15))}
              >
                +
              </button>
            </div>
            <div className="grid grid-cols-4 gap-2">
              {PRESETS.map((p) => (
                <button
                  key={p}
                  onClick={() => timer.setTotal(p)}
                  className={`btn py-2.5 text-sm ${timer.total === p ? 'bg-cocoa text-bg' : 'bg-cream text-cocoa'}`}
                >
                  {mmss(p)}
                </button>
              ))}
            </div>
          </div>
          {exercise && (
            <div>
              <InfoTip
                className="mb-1.5 px-1 text-[12px] font-semibold uppercase tracking-[0.06em] text-cocoa-muted [&_p]:normal-case [&_p]:tracking-normal"
                info="Schwere Grundübungen (Kniebeuge, Bankdrücken, Kreuzheben) brauchen 2–3 Min, Isolationsübungen (Curls, Seitheben) meist 60–90 s."
              >
                <span className="uppercase">Nur für {exercise.name}</span>
              </InfoTip>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => {
                    setExerciseRest(exercise.id, null)
                    setExRestState(null)
                  }}
                  className={`btn shrink-0 px-3 py-2.5 text-sm ${
                    exRest == null ? 'bg-cocoa text-bg' : 'bg-cream text-cocoa'
                  }`}
                >
                  Standard
                </button>
                <div className="flex flex-1 items-center justify-between rounded-[14px] bg-cream p-1">
                  <button
                    className="grid h-10 w-10 place-items-center rounded-[14px] bg-sand text-lg text-cocoa transition active:scale-90 disabled:opacity-30"
                    aria-label="Übungs-Pause verringern"
                    disabled={(exRest ?? timer.total) <= 15}
                    onClick={() => {
                      const v = Math.max(15, (exRest ?? timer.total) - 15)
                      setExerciseRest(exercise.id, v)
                      setExRestState(v)
                    }}
                  >
                    −
                  </button>
                  <span
                    className={`tabular text-[22px] font-bold tracking-[-0.03em] ${exRest == null ? 'text-cocoa-light' : 'text-cocoa'}`}
                  >
                    {mmss(exRest ?? timer.total)}
                  </span>
                  <button
                    className="grid h-10 w-10 place-items-center rounded-full bg-sand text-lg text-cocoa transition active:scale-90 disabled:opacity-30"
                    aria-label="Übungs-Pause erhöhen"
                    disabled={(exRest ?? timer.total) >= 600}
                    onClick={() => {
                      const v = Math.min(600, (exRest ?? timer.total) + 15)
                      setExerciseRest(exercise.id, v)
                      setExRestState(v)
                    }}
                  >
                    +
                  </button>
                </div>
              </div>
            </div>
          )}
          <div>
            <InfoTip
              className="mb-1.5 px-1 text-[12px] font-semibold uppercase tracking-[0.06em] text-cocoa-muted [&_p]:normal-case [&_p]:tracking-normal"
              info={
                <>
                  „Nach Satz“ startet beim Abhaken ✓. Bei Supersätzen erst, wenn die Runde aus beiden Übungen erledigt
                  ist. Pausen vor Dropsätzen und nach dem Aufwärmen stellst du unter Profil → Meine Einstellungen ein.
                </>
              }
            >
              <span className="uppercase">Automatisch starten</span>
            </InfoTip>
            <div className="grid grid-cols-2 gap-2">
              {(['auto', 'off'] as const).map((m) => (
                <button
                  key={m}
                  onClick={() => timer.setMode(m)}
                  className={`btn py-2.5 text-sm ${timer.mode === m ? 'bg-cocoa text-bg' : 'bg-cream text-cocoa'}`}
                >
                  {m === 'auto' ? 'Nach Satz' : 'Nur manuell'}
                </button>
              ))}
            </div>
            {exact === false && (
              <div className="mt-3 space-y-2 rounded-2xl bg-gold/15 p-3">
                <p className="text-xs leading-relaxed">
                  Damit „Pause vorbei“ auch bei gesperrtem Handy <b>pünktlich</b> kommt, erlaube der App „Wecker &amp;
                  Erinnerungen“.
                </p>
                <button
                  className="btn-primary w-full py-2.5 text-sm"
                  onClick={() => void openExactAlarmSettings().then(setExact)}
                >
                  Erlauben
                </button>
              </div>
            )}
          </div>
        </PremiumSheet>
      )}
    </>
  )
}
