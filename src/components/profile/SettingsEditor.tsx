import { useEffect, useState, type ReactNode } from 'react'
import { Check, ChevronRight, Minus, Plus } from 'lucide-react'
import { useUserPrefs } from '../../hooks/usePrefsSync'
import { usePrograms } from '../../hooks/usePrograms'
import { useNutritionSettings } from '../../hooks/useNutrition'
import { usePrefs } from '../../lib/prefs'
import { getRestRules, getRestSeconds, setRestRules, setRestSeconds, type RestRules } from '../../lib/workoutSession'
import { definesDays, describeSchedule, weeklyGoal } from '../../lib/schedule'
import { describeProgram } from '../../lib/programs'
import { DEFAULT_KCAL_BONUS, DEFAULT_MEAL_SPLIT, mealSplitSum, type MealSplit } from '../../lib/userPrefs'
import { DAY_CUTOFF_H } from '../../lib/day'
import { fmtLiters } from '../../lib/nutritionHome'
import { MEALS, MEAL_LABEL } from '../../types'
import { Toggle } from './ui'
import { BigNum } from '../ui/f2'
import { enter } from '../home/motion'
import { WeatherLocation } from './WeatherLocation'
import type { DropMode, SetScheme, WarmupMode } from '../../lib/setScheme'

const REST_DEFAULT = 120
const HERO_BTN =
  'grid h-11 w-11 place-items-center rounded-full bg-bg/10 transition active:scale-90 disabled:opacity-30 dark:bg-white/10'

function fmtRest(sec: number): string {
  const m = Math.floor(sec / 60)
  const s = sec % 60
  return `${m}:${String(s).padStart(2, '0')}`
}

/** „Meine Einstellungen": Wochenziel, Kalorien-Bonus, Mahlzeiten, Pause, Tageswechsel. */
export function SettingsEditor({ onOpenRhythm, onOpenGoal }: { onOpenRhythm: () => void; onOpenGoal?: () => void }) {
  const { ready } = useUserPrefs()
  if (!ready) return <div className="h-64 animate-pulse rounded-[24px] bg-sand" aria-hidden />
  return <SettingsEditorInner onOpenRhythm={onOpenRhythm} onOpenGoal={onOpenGoal} />
}

function SettingsEditorInner({ onOpenRhythm, onOpenGoal }: { onOpenRhythm: () => void; onOpenGoal?: () => void }) {
  const { prefs, save, source } = useUserPrefs()
  const programs = usePrograms()
  const { showNutrition } = usePrefs()
  const { data: nutrition } = useNutritionSettings()

  // Wochenziel kommt aus dem Rhythmus des aktiven Trainingsplans. Direkt änderbar nur ohne feste Tage
  // und ohne Häufigkeit je Trainingstag – sonst geht's zum Plan.
  const schedule = programs.active?.schedule ?? null
  const perDay = schedule?.type === 'flexible' && !!schedule.perDay
  const flexible = !definesDays(schedule) && !perDay
  const [perWeek, setPerWeek] = useState(weeklyGoal(schedule))
  const [bonus, setBonus] = useState(prefs.kcalBonus)
  const [bonusMode, setBonusMode] = useState(prefs.kcalBonusMode)
  const [targetMode, setTargetMode] = useState(prefs.kcalTargetMode)
  const [split, setSplit] = useState<MealSplit>(prefs.mealSplit)
  const [rest, setRest] = useState(getRestSeconds())
  const [rules, setRules] = useState<RestRules>(getRestRules())
  const savedRules = getRestRules()
  const [cutoff, setCutoff] = useState(prefs.dayCutoff)
  const [showSugar, setShowSugar] = useState(prefs.showSugar)
  const [showSalt, setShowSalt] = useState(prefs.showSalt)
  const [scheme, setScheme] = useState<SetScheme>(prefs.setScheme)
  const [busy, setBusy] = useState(false)
  const [saved, setSaved] = useState(false)

  // „Gespeichert“ kurz zeigen, dann verschwindet die schwebende Leiste wieder
  useEffect(() => {
    if (!saved) return
    const t = window.setTimeout(() => setSaved(false), 1600)
    return () => window.clearTimeout(t)
  }, [saved])

  const sum = mealSplitSum(split)
  const splitOk = sum === 100
  const dirty =
    (flexible && perWeek !== weeklyGoal(schedule)) ||
    bonus !== prefs.kcalBonus ||
    bonusMode !== prefs.kcalBonusMode ||
    targetMode !== prefs.kcalTargetMode ||
    MEALS.some((m) => split[m] !== prefs.mealSplit[m]) ||
    rest !== getRestSeconds() ||
    rules.warmupToWarmup !== savedRules.warmupToWarmup ||
    rules.warmupToWorking !== savedRules.warmupToWorking ||
    rules.beforeDrop !== savedRules.beforeDrop ||
    cutoff !== prefs.dayCutoff ||
    showSugar !== prefs.showSugar ||
    showSalt !== prefs.showSalt ||
    scheme.working !== prefs.setScheme.working ||
    scheme.warmup !== prefs.setScheme.warmup ||
    scheme.drop !== prefs.setScheme.drop

  const change =
    <T,>(set: (v: T) => void) =>
    (v: T) => {
      setSaved(false)
      set(v)
    }

  async function submit() {
    if (!splitOk) return
    setBusy(true)
    try {
      setRestSeconds(rest)
      setRestRules(rules)
      await save({
        kcalBonus: bonus,
        kcalBonusMode: bonusMode,
        kcalTargetMode: targetMode,
        mealSplit: split,
        dayCutoff: cutoff,
        showSugar,
        showSalt,
        setScheme: scheme,
      })
      // Wochenziel nur übernehmen, wenn geändert (sonst bleibt „kein Rhythmus“ bestehen) – im aktiven Plan
      if (flexible && perWeek !== weeklyGoal(schedule)) await programs.setActiveSchedule({ type: 'flexible', perWeek })
      setSaved(true)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="space-y-5">
      {/* Hauptkarte: das Wochenziel – die Zahl, an der sich Serie, Heute und Erinnerungen ausrichten */}
      <section className="hero bg-cocoa p-5 text-bg dark:bg-sand-light dark:text-cocoa" style={enter(1)}>
        <p className="text-[13px] font-medium text-bg/60 dark:text-cocoa-light">Wochenziel</p>
        <div className="mt-1 flex items-end justify-between gap-3">
          <BigNum value={`${flexible ? perWeek : weeklyGoal(schedule)}×`} unit="Trainings pro Woche" size="xl" />
          {flexible ? (
            <div className="flex shrink-0 gap-2 pb-0.5">
              <button
                type="button"
                className={HERO_BTN}
                aria-label="Wochenziel verringern"
                disabled={perWeek <= 1}
                onClick={() => change(setPerWeek)(Math.max(1, perWeek - 1))}
              >
                <Minus size={18} />
              </button>
              <button
                type="button"
                className={HERO_BTN}
                aria-label="Wochenziel erhöhen"
                disabled={perWeek >= 7}
                onClick={() => change(setPerWeek)(Math.min(7, perWeek + 1))}
              >
                <Plus size={18} />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={onOpenRhythm}
              className="flex h-11 shrink-0 items-center gap-1 rounded-[12px] bg-bg/10 px-3.5 text-sm font-semibold dark:bg-white/10"
            >
              Plan <ChevronRight size={16} />
            </button>
          )}
        </div>
        <p className="mt-3 truncate text-[13px] text-bg/60 dark:text-cocoa-light">
          {flexible
            ? 'Ohne feste Tage – trainier, wann es passt'
            : `${programs.active?.name ?? 'Dein Plan'} · ${perDay ? describeProgram(programs.active) : describeSchedule(schedule)}`}
        </p>
      </section>

      <Section title="Training">
        <Line
          label="Standard-Pause"
          hint="Zwischen Arbeitssätzen"
          trailing={
            <Counter
              value={rest}
              min={15}
              max={600}
              step={15}
              label="Standard-Pause"
              format={fmtRest}
              onChange={change(setRest)}
            />
          }
        />
        <Line
          label="Aufwärm-Pause"
          hint="Zwischen Aufwärmsätzen"
          trailing={
            <Counter
              value={rules.warmupToWarmup}
              min={0}
              max={300}
              step={15}
              label="Pause zwischen Aufwärmsätzen"
              format={fmtRest}
              onChange={change((v: number) => setRules((r) => ({ ...r, warmupToWarmup: v })))}
            />
          }
        />
        <Line
          label="Nach dem Aufwärmen"
          hint="Vor dem ersten Arbeitssatz"
          trailing={
            <Counter
              value={rules.warmupToWorking}
              min={0}
              max={300}
              step={15}
              label="Pause nach dem Aufwärmen"
              format={fmtRest}
              onChange={change((v: number) => setRules((r) => ({ ...r, warmupToWorking: v })))}
            />
          }
        />
        <Line
          label="Vor einem Dropsatz"
          hint="0:00 = sofort weiter"
          trailing={
            <Counter
              value={rules.beforeDrop}
              min={0}
              max={120}
              step={5}
              label="Pause vor Dropsatz"
              format={fmtRest}
              onChange={change((v: number) => setRules((r) => ({ ...r, beforeDrop: v })))}
            />
          }
        />
        <Line
          label="Tageswechsel"
          hint="Bis dahin gilt der Vortag"
          trailing={
            <Counter
              value={cutoff}
              min={0}
              max={6}
              label="Tageswechsel"
              format={(v) => `${String(v).padStart(2, '0')}:00`}
              onChange={change(setCutoff)}
            />
          }
        />
      </Section>

      <Section title="Sätze">
        <Line
          label="Arbeitssätze"
          hint="Für neue Übungen"
          trailing={
            <Counter
              value={scheme.working}
              min={1}
              max={8}
              label="Arbeitssätze"
              format={(v) => `${v}`}
              onChange={change((v: number) => setScheme((x) => ({ ...x, working: v })))}
            />
          }
        />
        <Line
          label="Aufwärmsätze"
          hint="Auto: bei kaltem Muskel"
          trailing={
            <ModePick
              value={scheme.warmup}
              onChange={(warmup: WarmupMode) => change(setScheme)({ ...scheme, warmup })}
            />
          }
        />
        <Line
          label="Dropsätze"
          hint="Auto: wie gewohnt"
          trailing={
            <ModePick value={scheme.drop} onChange={(drop: DropMode) => change(setScheme)({ ...scheme, drop })} />
          }
        />
      </Section>

      <WeatherLocation />

      {showNutrition && (
        <Section title="Ernährung">
          <Line
            label="Kalorienziel nach Aktivität"
            hint="Täglich aus Schritten & Training"
            trailing={
              <Toggle
                checked={targetMode === 'activity'}
                onChange={(v: boolean) => change(setTargetMode)(v ? 'activity' : 'fixed')}
                label="Kalorienziel nach Aktivität"
              />
            }
          />
          {targetMode === 'fixed' && (
            <div className="space-y-2 px-4 py-3">
              <div>
                <div className="text-[15px] font-semibold">Bonus an Trainingstagen</div>
                <div className="text-xs text-cocoa-light">
                  {bonusMode === 'auto' ? 'Hälfte der Trainings-kcal' : 'Feste kcal, wenn du trainiert hast'}
                </div>
              </div>
              <div className="grid grid-cols-2 gap-1 rounded-[14px] bg-sand p-1 text-sm font-semibold">
                {(
                  [
                    ['auto', 'Nach Training'],
                    ['fixed', 'Pauschal'],
                  ] as const
                ).map(([m, l]) => (
                  <button
                    key={m}
                    onClick={() => change(setBonusMode)(m)}
                    aria-pressed={bonusMode === m}
                    className={`min-h-[40px] rounded-[10px] py-1.5 transition-colors duration-200 ${bonusMode === m ? 'bg-cocoa text-bg' : 'text-cocoa-light'}`}
                  >
                    {l}
                  </button>
                ))}
              </div>
              {bonusMode === 'fixed' && (
                <>
                  <div className="flex justify-end">
                    <span className="tabular text-sm font-semibold">+{bonus} kcal</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={600}
                    step={25}
                    value={bonus}
                    onChange={(e) => change(setBonus)(Number(e.target.value))}
                    aria-label="Kalorien-Bonus an Trainingstagen"
                    className="w-full accent-[rgb(var(--c-ruby))]"
                  />
                  <div className="flex justify-between text-[11px] text-cocoa-muted">
                    <span>0</span>
                    <span>Standard {DEFAULT_KCAL_BONUS}</span>
                    <span>600</span>
                  </div>
                </>
              )}
            </div>
          )}

          <div className="space-y-2 px-4 py-3">
            <div className="flex items-baseline justify-between gap-2">
              <div>
                <div className="text-[15px] font-semibold">Mahlzeiten-Aufteilung</div>
                <div className="text-xs text-cocoa-light">In % vom Tagesziel</div>
              </div>
              <span
                className={`tabular flex shrink-0 items-center gap-1 text-xs font-semibold ${
                  splitOk ? 'text-cocoa-light' : 'text-gold'
                }`}
                aria-live="polite"
              >
                {splitOk && <Check size={13} strokeWidth={3} />}
                Summe {sum} %
              </span>
            </div>
            <div className="divide-y divide-sand-dark/40">
              {MEALS.map((m) => (
                <div key={m} className="flex items-center justify-between gap-3 py-1.5">
                  <span className="text-sm">{MEAL_LABEL[m]}</span>
                  <Counter
                    value={split[m]}
                    min={0}
                    max={100}
                    step={5}
                    label={MEAL_LABEL[m]}
                    format={(v) => `${v} %`}
                    onChange={(v) => change(setSplit)({ ...split, [m]: v })}
                  />
                </div>
              ))}
            </div>
            {!splitOk && (
              <p className="text-xs text-gold">
                Zusammen 100 % ({sum > 100 ? `${sum - 100} % zu viel` : `${100 - sum} % fehlen`}).
              </p>
            )}
            {MEALS.some((m) => split[m] !== DEFAULT_MEAL_SPLIT[m]) && (
              <button
                type="button"
                className="text-xs font-semibold text-brand"
                onClick={() => change(setSplit)(DEFAULT_MEAL_SPLIT)}
              >
                Auf 25 / 35 / 30 / 10 zurücksetzen
              </button>
            )}
          </div>

          <Line
            label="Zucker anzeigen"
            hint="Z. B. bei Diabetes"
            trailing={<Toggle checked={showSugar} onChange={change(setShowSugar)} label="Zucker anzeigen" />}
          />
          <Line
            label="Salz anzeigen"
            hint="Z. B. bei Bluthochdruck"
            trailing={<Toggle checked={showSalt} onChange={change(setShowSalt)} label="Salz anzeigen" />}
          />

          {onOpenGoal && (
            <button type="button" className="w-full text-left active:bg-sand/60" onClick={onOpenGoal}>
              <Line
                label="Wasserziel"
                hint="In „Ziel & Körperdaten“"
                trailing={
                  <span className="flex shrink-0 items-center gap-1 text-sm text-cocoa-light">
                    {nutrition?.water_target_ml ? `${fmtLiters(nutrition.water_target_ml)} l` : null}
                    <ChevronRight size={18} className="text-cocoa-muted" />
                  </span>
                }
              />
            </button>
          )}
        </Section>
      )}

      <div className="space-y-1 pb-20">
        {source === 'local' && (
          <p className="text-center text-xs text-cocoa-muted">Wird vorerst nur auf diesem Gerät gespeichert.</p>
        )}
        <p className="text-center text-xs text-cocoa-muted">
          Standard: Bonus nach Training · 25/35/30/10 % · {fmtRest(REST_DEFAULT)} Pause ·{' '}
          {String(DAY_CUTOFF_H).padStart(2, '0')}
          :00 Uhr
        </p>
      </div>

      {/* Speichern schwebt über der Menüleiste, sobald etwas geändert ist */}
      {(dirty || saved) && (
        <div className="anim-rise fixed inset-x-0 bottom-[calc(88px+env(safe-area-inset-bottom))] z-30 mx-auto w-full max-w-md px-4">
          <button
            className="btn-primary h-[52px] w-full gap-2 text-base shadow-[0_10px_30px_-12px_rgb(0_0_0/0.45)]"
            onClick={submit}
            disabled={busy || !splitOk || !dirty || saved}
          >
            {saved ? (
              <>
                <Check size={18} strokeWidth={2.5} className="anim-check" />
                Gespeichert
              </>
            ) : busy ? (
              'Speichere…'
            ) : !splitOk ? (
              'Aufteilung ergibt nicht 100 %'
            ) : (
              'Speichern'
            )}
          </button>
        </div>
      )}
    </div>
  )
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-2">
      <h2 className="px-1 text-[12px] font-semibold uppercase tracking-[0.06em] text-cocoa-muted">{title}</h2>
      <div className="divide-y divide-sand-dark/40 overflow-hidden rounded-[24px] bg-cream">{children}</div>
    </section>
  )
}

function Line({ label, hint, trailing }: { label: string; hint?: string; trailing: ReactNode }) {
  return (
    <div className="flex min-h-[56px] items-center gap-3 px-4 py-2.5">
      <div className="min-w-0 flex-1">
        <div className="text-[15px] font-semibold leading-snug">{label}</div>
        {hint && <div className="truncate text-xs text-cocoa-light">{hint}</div>}
      </div>
      {trailing}
    </div>
  )
}

function Counter({
  value,
  min,
  max,
  step = 1,
  label,
  format,
  onChange,
}: {
  value: number
  min: number
  max: number
  step?: number
  label: string
  format: (v: number) => string
  onChange: (v: number) => void
}) {
  const btn =
    'grid h-9 w-9 place-items-center rounded-[14px] text-cocoa transition active:bg-sand-dark disabled:opacity-30'
  return (
    <div className="flex shrink-0 items-center gap-0.5 rounded-[14px] bg-sand p-0.5">
      <button
        type="button"
        className={btn}
        aria-label={`${label} verringern`}
        disabled={value <= min}
        onClick={() => onChange(Math.max(min, value - step))}
      >
        <Minus size={15} />
      </button>
      <span className="tabular min-w-[3.25rem] text-center text-sm font-semibold" aria-live="polite">
        {format(value)}
      </span>
      <button
        type="button"
        className={btn}
        aria-label={`${label} erhöhen`}
        disabled={value >= max}
        onClick={() => onChange(Math.min(max, value + step))}
      >
        <Plus size={15} />
      </button>
    </div>
  )
}

/** Auto · Immer · Nie – für Aufwärm- und Dropsätze. */
function ModePick<T extends 'auto' | 'always' | 'never'>({ value, onChange }: { value: T; onChange: (v: T) => void }) {
  const opts = [
    ['auto', 'Auto'],
    ['always', 'Immer'],
    ['never', 'Nie'],
  ] as [T, string][]
  return (
    <div className="flex shrink-0 gap-1 rounded-[14px] bg-sand p-1">
      {opts.map(([id, label]) => (
        <button
          key={id}
          type="button"
          aria-pressed={value === id}
          onClick={() => onChange(id)}
          className={`min-h-[32px] rounded-[10px] px-2.5 py-1 text-xs font-semibold transition-colors duration-200 ${
            value === id ? 'bg-cocoa text-bg' : 'text-cocoa-light'
          }`}
        >
          {label}
        </button>
      ))}
    </div>
  )
}
