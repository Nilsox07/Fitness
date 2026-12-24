import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Activity,
  Armchair,
  Bell,
  Bike,
  Check,
  ChevronLeft,
  CircleSlash,
  Download,
  Droplet,
  Dumbbell,
  Flame,
  Footprints,
  Hammer,
  HeartPulse,
  House,
  Info,
  Sprout,
  Target,
  Timer,
  Trees,
  TrendingUp,
  Trophy,
  Users,
  Utensils,
  Watch,
  type LucideIcon,
} from 'lucide-react'
import { MyBuddy } from '../buddy/MyBuddy'
import { HERO_CLS, HERO_SUB } from '../health/ui'
import type { BuddyMood } from '../../lib/buddyMood'
import { usePrefs } from '../../lib/prefs'
import { useAuth } from '../../lib/auth'
import { useUserPrefs } from '../../hooks/usePrefsSync'
import { useCreateExercise, useExercises } from '../../hooks/useExercises'
import { nextPlanPosition, useAddPlanExercise, useCreatePlan, usePlans } from '../../hooks/usePlans'
import { useNutritionSettings, useUpsertNutritionSettings } from '../../hooks/useNutrition'
import { useUpsertBodyWeight } from '../../hooks/useBodyWeight'
import { useLibrary } from '../library/useLibrary'
import { getLinks, normalize, setLinks } from '../../lib/exerciseLibrary'
import { planStarter } from '../../lib/starterSets'
import { addAndActivate, newProgramId } from '../../lib/programs'
import { withWidget } from '../../lib/dashboard'
import { markSeen } from '../../lib/whatsnew'
import { isNative, requestNotifyPermission } from '../../lib/native'
import { computeTargets, defaultWaterTarget } from '../../lib/nutrition'
import { useBackClose } from '../../lib/backStack'
import { consentFromMeta, hasValidConsent } from '../../lib/consent'
import { localDate } from '../../lib/day'
import {
  CARDIO_KINDS,
  DAILY,
  DEFAULT_ANSWERS,
  EQUIPMENT,
  FOCUSES,
  GOALS,
  MINUTES,
  PLACES,
  WEEKDAYS,
  activityFor,
  buildCardioPlan,
  buildSchedule,
  buildTemplate,
  cardioTitle,
  dayList,
  nutritionGoalFor,
  starterProgramName,
  suggestCardioPerWeek,
  suggestDays,
  toggleEquip,
  togglePlace,
  weekPlanNames,
  type CardioKind,
  type CardioSession,
  type Daily,
  type Experience,
  type Focus,
  type OnboardingAnswers,
} from '../../lib/onboarding'
import {
  EMPTY_BODY,
  bodyFieldError,
  normalizeDraft,
  parseBody,
  stepOrder,
  type BodyText,
  type IntroDraft,
  type IntroStep,
} from '../../lib/onboardingFlow'
import type { Sex } from '../../types'
import { errText } from '../../lib/errorText'

/** Symbole statt Emojis – neutral wie im Rest der App. */
const OB_ICON: Record<string, LucideIcon> = {
  muscle: Dumbbell,
  lose: Flame,
  fit: HeartPulse,
  strength: Trophy,
  endurance: Activity,
  gym: Dumbbell,
  home: House,
  outdoor: Trees,
  sitting: Armchair,
  mixed: Footprints,
  active: Hammer,
  run: Activity,
  bike: Bike,
  walk: Footprints,
  any: Timer,
  none: CircleSlash,
  new: Sprout,
  some: TrendingUp,
  pro: Trophy,
}
function obIcon(id: string, size = 20) {
  const I = OB_ICON[id] ?? Dumbbell
  return <I size={size} />
}
export const OPEN_ONBOARDING_EVENT = 'open-onboarding'

/** Nur die Plan-Fragen öffnen (Profil/Pläne → „Plan neu erstellen“) – ohne Begrüßung und Einrichtung. */
export function openPlanWizard(): void {
  window.dispatchEvent(new Event(OPEN_ONBOARDING_EVENT))
}

/**
 * Zeigt die Einführung beim ersten Start – und auf Wunsch die Plan-Fragen erneut.
 * Automatisch erst, wenn die echten Einstellungen geladen sind (nicht nur Cache, offline oder Fehler –
 * sonst sähen bestehende Konten die Einführung) und die Einwilligung vorliegt (die kommt zuerst).
 */
export function OnboardingHost() {
  const { user } = useAuth()
  const { prefs, source } = useUserPrefs()
  const [manual, setManual] = useState(false)
  const [closed, setClosed] = useState(false)
  // Einmal geöffnet, bleibt es offen bis zum Schließen (auch wenn „onboarded“ beim Speichern wechselt)
  const [auto, setAuto] = useState(false)
  const consentOk = hasValidConsent(prefs.consent) || hasValidConsent(consentFromMeta(user?.user_metadata))
  useEffect(() => {
    if (source !== null && consentOk && !prefs.onboarded) setAuto(true)
  }, [source, consentOk, prefs.onboarded])
  useEffect(() => {
    const on = () => {
      setClosed(false)
      setManual(true)
    }
    window.addEventListener(OPEN_ONBOARDING_EVENT, on)
    return () => window.removeEventListener(OPEN_ONBOARDING_EVENT, on)
  }, [])
  const open = !closed && (manual || auto)
  if (!open) return null
  return (
    <Onboarding
      mode={manual && !auto ? 'plan' : 'intro'}
      onClose={() => {
        setClosed(true)
        setManual(false)
        setAuto(false)
      }}
    />
  )
}

type Step = IntroStep

const LIMITS_HINT =
  'Bitte kläre dein Training vorher mit Ärztin/Arzt oder Physio ab. Wir erstellen keinen medizinischen Plan.'

/** Zwischenstand der Einführung (pro Gerät) – Weitermachen, wenn die App mittendrin geschlossen wurde. */
const DRAFT_KEY = 'onboarding_draft'
function readDraft(uid: string | undefined): IntroDraft | null {
  if (!uid) return null
  try {
    return normalizeDraft(JSON.parse(localStorage.getItem(DRAFT_KEY) || 'null'), uid)
  } catch {
    return null
  }
}
function writeDraft(d: IntroDraft | null) {
  try {
    if (d) localStorage.setItem(DRAFT_KEY, JSON.stringify(d))
    else localStorage.removeItem(DRAFT_KEY)
  } catch {
    /* ignore */
  }
}

/** Was Buddy pro Schritt sagt (eine Zeile) und die Frage dazu. */
const SAY: Record<Exclude<Step, 'hello' | 'done'>, { mood: BuddyMood; say: string; title: string }> = {
  goal: { mood: 'focus', say: 'Dann weiß ich, worauf wir hinarbeiten.', title: 'Was ist dein Ziel?' },
  body: { mood: 'happy', say: 'Für Kalorien, Pulszonen und Verlauf.', title: 'Ein bisschen über dich' },
  where: { mood: 'focus', say: 'Danach suche ich die Übungen aus.', title: 'Wo trainierst du?' },
  week: { mood: 'cheer', say: 'Ich verteile alles sinnvoll.', title: 'Deine Trainingswoche' },
  fine: { mood: 'focus', say: 'Fast geschafft – noch der Feinschliff.', title: 'Worauf soll ich achten?' },
  modules: { mood: 'happy', say: 'Alles andere blende ich aus.', title: 'Was möchtest du nutzen?' },
  daily: { mood: 'happy', say: 'Ohne Sport – für dein Kalorienziel.', title: 'Wie aktiv ist dein Alltag?' },
  plan: { mood: 'proud', say: 'Fertig! So sieht deine Woche aus.', title: 'Dein Plan steht' },
}

function Onboarding({ mode, onClose }: { mode: 'intro' | 'plan'; onClose: () => void }) {
  const planOnly = mode === 'plan'
  const navigate = useNavigate()
  const { user } = useAuth()
  const { prefs, save } = useUserPrefs()
  const mods = usePrefs()
  const { data: settings } = useNutritionSettings()
  const upsertNutrition = useUpsertNutritionSettings()
  const upsertWeight = useUpsertBodyWeight()
  const { list } = useLibrary()
  const { data: mine } = useExercises()
  const { data: plans } = usePlans()
  const createEx = useCreateExercise()
  const createPlan = useCreatePlan()
  const addPlanEx = useAddPlanExercise()

  // Zwischenstand vom letzten Mal (nur Einführung)
  const [draft] = useState(() => (planOnly ? null : readDraft(user?.id)))
  const [step, setStep] = useState<Step>(draft?.step ?? (planOnly ? 'goal' : 'hello'))
  const [a, setA] = useState<OnboardingAnswers>(
    () =>
      draft?.answers ?? {
        ...DEFAULT_ANSWERS,
        goal: prefs.fitGoal ?? 'muscle',
        gymDays: suggestDays(3),
      },
  )
  const [limitsNote, setLimitsNote] = useState(draft?.limitsNote ?? '')
  const [useNutrition, setUseNutrition] = useState(draft?.modules.nutrition ?? mods.showNutrition)
  const [useWatch, setUseWatch] = useState(draft?.modules.watch ?? mods.hasWatch)
  const [useSocial, setUseSocial] = useState(draft?.modules.social ?? mods.showSocial)
  const [useCycle, setUseCycle] = useState(draft?.modules.cycle ?? mods.hasCycle)
  const [sex, setSex] = useState<Sex | null>(draft?.sex ?? settings?.sex ?? null)
  const [bodyText, setBodyText] = useState<BodyText>(draft?.body ?? EMPTY_BODY)
  const [busy, setBusy] = useState<string | null>(null)
  const [notify, setNotify] = useState(false)
  const [err, setErr] = useState<string | null>(null)

  // Vorhandene Körperdaten (z. B. aus dem Ernährungsmodul) übernehmen, solange nichts eingetragen ist
  useEffect(() => {
    if (!settings || draft) return
    setBodyText((t) =>
      t.age || t.height || t.weight
        ? t
        : { ...t, age: String(settings.age), height: String(settings.height_cm), weight: String(settings.weight_kg) },
    )
    setSex(settings.sex === 'f' ? 'f' : 'm')
  }, [settings, draft])
  const bodyVals = sex ? parseBody(sex, bodyText) : null
  // Form wie bisher (für das Kalorienziel beim Speichern)
  const body = {
    sex: sex ?? 'm',
    age: bodyVals?.age ?? 30,
    height: bodyVals?.height ?? 175,
    weight: bodyVals?.weight ?? 75,
  }

  const order: Step[] = stepOrder(planOnly, useNutrition && !!settings)
  const idx = Math.max(0, order.indexOf(step))
  const next = () => setStep(order[Math.min(order.length - 1, idx + 1)])
  const back = () => idx > 0 && setStep(order[idx - 1])
  const set = <K extends keyof OnboardingAnswers>(k: K, v: OnboardingAnswers[K]) => setA((x) => ({ ...x, [k]: v }))
  // Android-Zurück: einen Schritt zurück (im ersten Schritt normal zurück)
  useBackClose(() => !busy && back(), idx > 0 && step !== 'done')

  // Zwischenstand merken – beim nächsten Start geht es hier weiter
  useEffect(() => {
    if (planOnly || !user?.id || step === 'done') return
    writeDraft({
      uid: user.id,
      step,
      answers: a,
      sex,
      body: bodyText,
      limitsNote,
      modules: { nutrition: useNutrition, watch: useWatch, social: useSocial, cycle: useCycle },
    })
  }, [planOnly, user?.id, step, a, sex, bodyText, limitsNote, useNutrition, useWatch, useSocial, useCycle])

  const template = useMemo(() => buildTemplate(a), [a])
  const cardio = useMemo(() => buildCardioPlan(a), [a])
  const week = weekPlanNames(
    template.plans.map((p) => p.name),
    a.gymDays,
  )
  // Kalorienziel für die Vorschau (gleiche Rechnung wie beim Speichern)
  const kcalPreview = useMemo(() => {
    if (!useNutrition) return null
    const b = planOnly
      ? settings
        ? { sex: settings.sex, age: settings.age, height: settings.height_cm, weight: settings.weight_kg }
        : null
      : bodyVals
    if (!b) return null
    return computeTargets({
      sex: b.sex,
      age: b.age,
      height_cm: b.height,
      weight_kg: b.weight,
      activity: activityFor(a.gymDays.length + (cardio?.sessions.length ?? 0), a.daily),
      goal: nutritionGoalFor(a.goal, a.experience),
    })
  }, [useNutrition, planOnly, settings, bodyVals, a, cardio])

  async function skip() {
    markSeen()
    writeDraft(null)
    await save({ onboarded: true })
    onClose()
  }

  /** Schon Daten in einer anderen App: Einführung als erledigt merken und zum Import. */
  async function toImport() {
    markSeen()
    writeDraft(null)
    await save({ onboarded: true })
    onClose()
    navigate('/profile?s=import')
  }

  /**
   * Körperdaten immer speichern (auch ohne Ernährungsmodul): Gewicht als erster Eintrag im Verlauf,
   * Körperwerte für Pulszonen und Kalorienverbrauch, Zielgewicht. Mit Ernährung speichert `finish`
   * die Körperwerte samt Kalorienziel.
   */
  async function saveBody() {
    if (planOnly || !bodyVals) return
    await upsertWeight.mutateAsync({ date: localDate(), weight_kg: bodyVals.weight })
    if (!useNutrition) {
      const goal = nutritionGoalFor(a.goal, a.experience)
      const activity = activityFor(a.gymDays.length + (cardio?.sessions.length ?? 0), a.daily)
      const t = computeTargets({
        sex: bodyVals.sex,
        age: bodyVals.age,
        height_cm: bodyVals.height,
        weight_kg: bodyVals.weight,
        activity,
        goal,
      })
      await upsertNutrition.mutateAsync({
        sex: bodyVals.sex,
        age: bodyVals.age,
        height_cm: bodyVals.height,
        weight_kg: bodyVals.weight,
        activity,
        goal,
        kcal_target: t.kcal,
        protein_target: t.protein,
        carbs_target: t.carbs,
        fat_target: t.fat,
        water_target_ml: settings?.water_target_ml ?? defaultWaterTarget(bodyVals.weight),
      })
    }
    if (bodyVals.target !== null)
      await save({ targetWeight: bodyVals.target, targetWeightSince: prefs.targetWeightSince ?? localDate() })
  }

  /** „Los geht’s“: erst Körperdaten, dann Plan anlegen (finish). Offline gar nicht erst anfangen. */
  async function start() {
    if (busy) return
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      setErr('Du bist offline. Verbinde dich kurz – dann lege ich deinen Plan an.')
      return
    }
    setErr(null)
    try {
      setBusy('Körperdaten speichern …')
      await saveBody()
    } catch (e) {
      setBusy(null)
      setErr(`Das hat nicht geklappt (${errText(e, 'Fehler')}). Nochmal versuchen?`)
      return
    }
    setBusy(null)
    if (notify) void requestNotifyPermission()
    await finish()
  }

  // Fertig: Einführung schließen und los (beim neuen Plan zeigt „done“ eine kurze Bestätigung)
  useEffect(() => {
    if (step !== 'done') return
    writeDraft(null)
    if (planOnly) return
    onClose()
    navigate('/today')
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step])

  async function finish() {
    if (!list || !mine || !plans || busy) return
    setErr(null)
    try {
      // 1. Übungen + Pläne (Vorhandenes wird wiederverwendet)
      setBusy('Übungen anlegen …')
      const prev = planStarter(
        template,
        mine,
        plans.map((p) => p.name),
        list,
        getLinks(),
      )
      const idByLib = new Map(prev.existing)
      const links: Record<string, string> = {}
      for (const c of prev.create) {
        const created = await createEx.mutateAsync(c.input)
        idByLib.set(c.lib, created.id)
        links[created.id] = c.lib
      }
      if (Object.keys(links).length) setLinks(links)

      setBusy('Pläne anlegen …')
      const planIds = new Map<string, string>()
      let pos = nextPlanPosition(plans)
      for (const p of prev.plans) {
        const have = plans.find((x) => normalize(x.name) === normalize(p.name))
        if (have) {
          planIds.set(p.name, have.id)
          continue
        }
        const plan = await createPlan.mutateAsync({ name: p.name, position: pos++ })
        const ids = p.libs.map((l) => idByLib.get(l)).filter((x): x is string => !!x)
        for (const [position, exercise_id] of ids.entries()) {
          await addPlanEx.mutateAsync({ plan_id: plan.id, exercise_id, position })
        }
        planIds.set(p.name, plan.id)
      }

      // 2. Ernährung (nur wenn gewünscht; beim neuen Plan mit den gespeicherten Körperdaten)
      if (useNutrition && (!planOnly || settings)) {
        setBusy('Kalorienziel berechnen …')
        // Beim neuen Plan die gespeicherten Körperdaten nehmen (die Fragen dazu gibt es dort nicht)
        const b =
          planOnly && settings
            ? { sex: settings.sex, age: settings.age, height: settings.height_cm, weight: settings.weight_kg }
            : body
        const goal = nutritionGoalFor(a.goal, a.experience)
        const activity = activityFor(a.gymDays.length + (cardio?.sessions.length ?? 0), a.daily)
        const t = computeTargets({
          sex: b.sex,
          age: b.age,
          height_cm: b.height,
          weight_kg: b.weight,
          activity,
          goal,
        })
        await upsertNutrition.mutateAsync({
          sex: b.sex,
          age: b.age,
          height_cm: b.height,
          weight_kg: b.weight,
          activity,
          goal,
          kcal_target: t.kcal,
          protein_target: t.protein,
          carbs_target: t.carbs,
          fat_target: t.fat,
          water_target_ml: settings?.water_target_ml ?? defaultWaterTarget(b.weight),
        })
      }

      // 3. Bereiche (nur im Intro) + Rhythmus + Ausdauer-Plan
      if (!planOnly) {
        mods.setShowNutrition(useNutrition)
        mods.setHasWatch(useWatch)
        mods.setShowSocial(useSocial)
        mods.setHasCycle(useCycle)
      }
      // Ausdauer gewählt → Hybrid-Bereich an (lässt sich im Profil wieder abschalten)
      if (cardio) mods.setHasHybrid(true)
      else if (!planOnly) mods.setHasHybrid(false)
      // Aus den Trainingstagen wird ein aktiver Trainingsplan (ein bisheriger bleibt pausiert erhalten)
      const program = {
        id: newProgramId(),
        name: starterProgramName(template.split, a.gymDays.length),
        dayIds: [...new Set(planIds.values())],
        schedule: buildSchedule(
          planIds,
          template.plans.map((p) => p.name),
          a.gymDays,
          a.flexDays,
        ),
      }
      await save((cur) => ({
        onboarded: true,
        fitGoal: a.goal,
        cardioPlan: cardio,
        dashboard: (() => {
          let d = cardio ? withWidget(prefs.dashboard, 'cardioPlan', 'nextWorkout') : prefs.dashboard
          if (!planOnly && useCycle) d = withWidget(d, 'cycle', 'nextWorkout')
          return d
        })(),
        ...addAndActivate(cur, plans, program),
      }))
      markSeen()
      setBusy(null)
      setStep('done')
    } catch (e) {
      setBusy(null)
      setErr(`Das hat nicht geklappt (${errText(e, 'Fehler')}). Nochmal versuchen?`)
    }
  }

  if (step === 'done') {
    // Einführung: schließt sich direkt (siehe oben). Neuer Plan: kurze Bestätigung.
    if (!planOnly) return null
    return (
      <Screen>
        <div className="flex flex-1 flex-col items-center justify-center gap-4 text-center">
          <MyBuddy size={140} mood="cheer" />
          <h1 className="text-[30px] font-bold leading-[1.1] tracking-[-0.035em]">Neuer Plan steht!</h1>
          <p className="max-w-[18rem] text-[15px] text-cocoa-light">Pläne und Trainingstage sind aktualisiert.</p>
          {a.limits && <LimitsHint note={limitsNote} />}
        </div>
        <button
          className="btn-primary h-[54px] w-full text-base"
          onClick={() => {
            onClose()
            navigate('/plans')
          }}
        >
          Zu meinen Plänen
        </button>
      </Screen>
    )
  }

  const fieldErr = bodyFieldError(bodyText)
  const canNext = step === 'week' ? a.gymDays.length > 0 : step === 'body' ? !!bodyVals : true
  const ready = !!list && !!mine && !!plans
  const ask = step !== 'hello' ? SAY[step] : null
  const questions = order.length - 2

  return (
    <Screen>
      {/* Kopf: zurück · Fortschritt in Segmenten · überspringen */}
      <div className="flex items-center gap-3">
        <button
          aria-label="Zurück"
          onClick={back}
          disabled={idx === 0 || !!busy}
          className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-cream text-cocoa transition active:scale-90 disabled:opacity-0"
        >
          <ChevronLeft size={20} />
        </button>
        <div
          className="flex flex-1 gap-1"
          role="progressbar"
          aria-valuemin={1}
          aria-valuemax={order.length}
          aria-valuenow={idx + 1}
          aria-label={`Schritt ${idx + 1} von ${order.length}`}
        >
          {order.map((s, i) => (
            <span
              key={s}
              className={`h-1.5 flex-1 rounded-full transition-colors duration-500 ${i <= idx ? 'bg-brand' : 'bg-sand-dark/70'}`}
            />
          ))}
        </div>
        <button
          className="py-2 text-sm font-semibold text-cocoa-light"
          onClick={planOnly ? onClose : skip}
          disabled={!!busy}
        >
          {planOnly ? 'Abbrechen' : 'Überspringen'}
        </button>
      </div>

      <div key={step} className="anim-fade -mx-1 flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-1 pb-2 pt-4">
        {ask && <Ask mood={ask.mood} say={ask.say} title={ask.title} compact={step === 'plan'} />}

        {step === 'hello' && (
          <div className="flex flex-1 flex-col items-center justify-center text-center">
            <MyBuddy size={132} mood="happy" />
            <h1 className="mt-3 text-[32px] font-bold leading-[1.05] tracking-[-0.035em]">Hi, ich bin Buddy!</h1>
            <p className="mt-2 max-w-[19rem] text-[15px] leading-snug text-cocoa-light">
              {questions} kurze Fragen, dann steht dein persönlicher Plan. Dauert etwa zwei Minuten.
            </p>
            <div className="mt-6 w-full divide-y divide-sand-dark/40 overflow-hidden rounded-[24px] bg-cream text-left">
              <Perk icon={Dumbbell} title="Dein Trainingsplan" sub="Trainingstage, Übungen, Wiederholungen" />
              <Perk icon={Target} title="Deine Ziele" sub="Kalorien, Eiweiß und Wunschgewicht" />
              <Perk icon={TrendingUp} title="Dein Fortschritt" sub="Rekorde, Serien und Verlauf" />
            </div>
          </div>
        )}

        {step === 'goal' && (
          <>
            <div className="grid grid-cols-2 gap-2.5" role="radiogroup" aria-label="Ziel">
              {GOALS.map((g, i) => (
                <BigTile
                  key={g.id}
                  on={a.goal === g.id}
                  wide={i === GOALS.length - 1 && GOALS.length % 2 === 1}
                  icon={obIcon(g.id)}
                  label={g.label}
                  onClick={() => {
                    set('goal', g.id)
                    if (a.cardio) set('cardioPerWeek', suggestCardioPerWeek(g.id))
                  }}
                />
              ))}
            </div>
            <Group label="Erfahrung mit Krafttraining">
              <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label="Erfahrung">
                {LEVELS.map((l) => (
                  <SmallTile
                    key={l.id}
                    on={a.experience === l.id}
                    label={l.label}
                    sub={l.sub}
                    onClick={() => set('experience', l.id)}
                  />
                ))}
              </div>
            </Group>
          </>
        )}

        {step === 'body' && (
          <>
            <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Geschlecht">
              {(
                [
                  ['m', 'Mann'],
                  ['f', 'Frau'],
                ] as const
              ).map(([id, l]) => (
                <SmallTile key={id} on={sex === id} label={l} onClick={() => setSex(id)} />
              ))}
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <NumTile
                label="Alter"
                unit="Jahre"
                placeholder="z. B. 30"
                value={bodyText.age}
                error={fieldErr.age}
                onChange={(v) => setBodyText((t) => ({ ...t, age: v }))}
              />
              <NumTile
                label="Größe"
                unit="cm"
                placeholder="z. B. 175"
                value={bodyText.height}
                error={fieldErr.height}
                onChange={(v) => setBodyText((t) => ({ ...t, height: v }))}
              />
              <NumTile
                label="Gewicht"
                unit="kg"
                placeholder="z. B. 75"
                decimal
                value={bodyText.weight}
                error={fieldErr.weight}
                onChange={(v) => setBodyText((t) => ({ ...t, weight: v }))}
              />
              <NumTile
                label="Zielgewicht"
                unit="kg"
                placeholder="optional"
                decimal
                value={bodyText.target}
                error={fieldErr.target}
                onChange={(v) => setBodyText((t) => ({ ...t, target: v }))}
              />
            </div>
            <Group label="Dein Alltag (ohne Sport)">
              <DailyPicker value={a.daily} onChange={(v) => set('daily', v)} />
            </Group>
          </>
        )}

        {step === 'where' && (
          <>
            <div className="grid grid-cols-3 gap-2" role="group" aria-label="Orte">
              {PLACES.map((p) => (
                <SmallTile
                  key={p.id}
                  role="checkbox"
                  on={a.places.includes(p.id)}
                  icon={obIcon(p.id, 22)}
                  label={PLACE_SHORT[p.id]}
                  onClick={() => setA((x) => togglePlace(x, p.id))}
                  tall
                />
              ))}
            </div>
            {a.places.includes('home') && (
              <Group label="Was hast du zuhause?">
                <div className="flex flex-wrap gap-2" role="group" aria-label="Geräte zuhause">
                  {EQUIPMENT.map((e) => {
                    const on = a.equipment.includes(e.id)
                    return (
                      <button
                        key={e.id}
                        aria-pressed={on}
                        onClick={() => set('equipment', toggleEquip(a.equipment, e.id))}
                        className={`h-10 rounded-[12px] px-3.5 text-[14px] font-semibold transition-colors ${
                          on ? 'bg-cocoa text-bg' : 'bg-cream text-cocoa'
                        }`}
                      >
                        {e.label}
                      </button>
                    )
                  })}
                </div>
              </Group>
            )}
            <Group label="Wie lange pro Training?">
              <div className="grid grid-cols-4 gap-2" role="radiogroup" aria-label="Zeit pro Training">
                {MINUTES.map((m) => (
                  <SmallTile key={m} on={a.minutes === m} label={`${m} Min`} onClick={() => set('minutes', m)} />
                ))}
              </div>
            </Group>
          </>
        )}

        {step === 'week' && (
          <>
            <Group
              label="Krafttraining pro Woche"
              right={a.flexDays ? 'Tage egal' : a.gymDays.length ? dayList(a.gymDays) : 'Tage wählen'}
            >
              <div className="grid grid-cols-4 gap-2" role="radiogroup" aria-label="Trainings pro Woche">
                {[2, 3, 4, 5].map((n) => (
                  <SmallTile
                    key={n}
                    on={a.gymDays.length === n}
                    label={`${n}×`}
                    onClick={() => set('gymDays', suggestDays(n))}
                  />
                ))}
              </div>
              <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Wann">
                <SmallTile on={!a.flexDays} label="Feste Tage" onClick={() => set('flexDays', false)} />
                <SmallTile
                  on={a.flexDays}
                  label="Flexibel"
                  onClick={() =>
                    setA((x) => ({ ...x, flexDays: true, gymDays: x.gymDays.length ? x.gymDays : suggestDays(3) }))
                  }
                />
              </div>
              {a.flexDays ? (
                <p className="px-1 text-[13px] leading-snug text-cocoa-light">
                  Du trainierst, wann es passt. Reihenfolge egal, du kannst jederzeit tauschen.
                </p>
              ) : (
                <DayPicker value={a.gymDays} onChange={(d) => set('gymDays', d)} />
              )}
            </Group>
            <Group label="Ausdauer dazu?" right={a.cardio ? `${a.cardioPerWeek}× pro Woche` : undefined}>
              <div className="grid grid-cols-5 gap-1.5" role="radiogroup" aria-label="Ausdauer">
                {(['none', ...CARDIO_KINDS.map((c) => c.id)] as (CardioKind | 'none')[]).map((id) => (
                  <SmallTile
                    key={id}
                    on={(a.cardio ?? 'none') === id}
                    icon={obIcon(id)}
                    label={CARDIO_SHORT[id]}
                    tall
                    compact
                    onClick={() =>
                      id === 'none'
                        ? setA((x) => ({ ...x, cardio: null, cardioPerWeek: 0 }))
                        : setA((x) => ({
                            ...x,
                            cardio: id,
                            cardioPerWeek: x.cardioPerWeek || suggestCardioPerWeek(x.goal),
                          }))
                    }
                  />
                ))}
              </div>
              {a.cardio && (
                <div className="grid grid-cols-4 gap-2" role="radiogroup" aria-label="Ausdauer pro Woche">
                  {[1, 2, 3, 4].map((n) => (
                    <SmallTile
                      key={n}
                      on={a.cardioPerWeek === n}
                      label={`${n}×`}
                      onClick={() => set('cardioPerWeek', n)}
                    />
                  ))}
                </div>
              )}
            </Group>
          </>
        )}

        {step === 'fine' && (
          <>
            <Group label="Schwerpunkt – eine Übung extra">
              <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Schwerpunkt">
                {FOCUSES.map((f) => (
                  <SmallTile
                    key={f.id}
                    on={a.focus === f.id}
                    label={f.label}
                    onClick={() => set('focus', f.id as Focus)}
                  />
                ))}
              </div>
            </Group>
            <Group label="Verletzungen oder Beschwerden?">
              <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Beschwerden">
                <SmallTile on={!a.limits} label="Nein" onClick={() => set('limits', false)} />
                <SmallTile on={a.limits} label="Ja – leichter planen" onClick={() => set('limits', true)} />
              </div>
              {a.limits && (
                <>
                  <textarea
                    value={limitsNote}
                    onChange={(e) => setLimitsNote(e.target.value.slice(0, 200))}
                    rows={2}
                    placeholder="Was genau? (optional)"
                    aria-label="Beschwerden (optional)"
                    className="w-full resize-none rounded-[18px] bg-cream px-4 py-3 text-[16px] outline-none placeholder:text-cocoa-muted focus:ring-2 focus:ring-cocoa"
                  />
                  <LimitsHint />
                </>
              )}
            </Group>
          </>
        )}

        {step === 'daily' && <DailyPicker value={a.daily} onChange={(v) => set('daily', v)} />}

        {step === 'modules' && (
          <div className="space-y-2">
            <ToggleCard
              icon={<Utensils size={20} />}
              label="Ernährung"
              sub="Kalorien & Eiweiß im Blick"
              on={useNutrition}
              onChange={setUseNutrition}
            />
            <ToggleCard
              icon={<Watch size={20} />}
              label="Uhr & Health Connect"
              sub="Schlaf, Puls und Schritte"
              on={useWatch}
              onChange={setUseWatch}
            />
            <ToggleCard
              icon={<Users size={20} />}
              label="Freunde"
              sub="Duelle & Bestenliste"
              on={useSocial}
              onChange={setUseSocial}
            />
            <ToggleCard
              icon={<Droplet size={20} />}
              label="Zyklus"
              sub="Periode & Phase, privat"
              on={useCycle}
              onChange={setUseCycle}
            />
            {isNative() && (
              <ToggleCard
                icon={<Bell size={20} />}
                label="Erinnerungen"
                sub="Training, Trinken, Schlafenszeit"
                on={notify}
                onChange={setNotify}
              />
            )}
          </div>
        )}

        {step === 'plan' && (
          <>
            <PlanHero
              title={template.title}
              sub={`${a.gymDays.length}× Kraft à ${a.minutes} Min${cardio ? ` · ${cardio.sessions.length}× Ausdauer` : ''}`}
              week={week}
              flexible={a.flexDays}
              cardio={cardio?.sessions ?? []}
              kcal={kcalPreview ? { kcal: kcalPreview.kcal, protein: kcalPreview.protein } : null}
            />
            <PlanList
              plans={template.plans.map((p) => ({
                name: p.name,
                days: a.flexDays ? '' : dayList(a.gymDays.filter((d) => week[d] === p.name)),
                exercises: p.exercises.map((e) => e.name),
              }))}
              cardio={cardio?.sessions ?? []}
            />
            {a.limits && (
              <p className="flex items-start gap-2 px-1 text-[13px] leading-snug text-cocoa-light">
                <Info size={15} className="mt-0.5 shrink-0 text-gold" />
                Leichterer Plan wegen Beschwerden – bitte vorher ärztlich abklären.
              </p>
            )}
            {err && <p className="text-center text-sm text-gold">{err}</p>}
          </>
        )}
      </div>

      {step === 'plan' ? (
        <button
          className="btn-primary h-[54px] w-full text-base"
          onClick={planOnly ? finish : start}
          disabled={!!busy || !ready || a.gymDays.length === 0}
        >
          {busy ?? (ready ? (planOnly ? 'Plan übernehmen' : 'Los geht’s') : 'Lädt …')}
        </button>
      ) : (
        <button className="btn-primary h-[54px] w-full text-base" onClick={next} disabled={!canNext}>
          {step === 'hello' ? 'Los geht’s' : 'Weiter'}
        </button>
      )}
      {step === 'hello' && (
        <button
          className="-mt-1 flex h-10 items-center justify-center gap-1.5 text-[14px] text-cocoa-light active:opacity-60"
          onClick={() => void toImport()}
        >
          <Download size={15} />
          Schon Daten in einer anderen App? <span className="font-semibold text-cocoa">Übernehmen</span>
        </button>
      )}
    </Screen>
  )
}

const LEVELS: { id: Experience; label: string; sub: string }[] = [
  { id: 'new', label: 'Neu dabei', sub: 'Neu oder Pause' },
  { id: 'some', label: 'Etwas', sub: 'Unter 1 Jahr' },
  { id: 'pro', label: 'Erfahren', sub: 'Über 1 Jahr' },
]
const PLACE_SHORT: Record<string, string> = { gym: 'Studio', home: 'Zuhause', outdoor: 'Draußen' }
const CARDIO_SHORT: Record<CardioKind | 'none', string> = {
  none: 'Nein',
  run: 'Laufen',
  bike: 'Rad',
  walk: 'Gehen',
  any: 'Egal',
}
const DAILY_SHORT: Record<Daily, { label: string; sub: string }> = {
  sitting: { label: 'Sitzend', sub: 'Büro, Homeoffice' },
  mixed: { label: 'Teils aktiv', sub: 'Viel auf den Beinen' },
  active: { label: 'Aktiv', sub: 'Handwerk, Pflege' },
}

function Screen({ children }: { children: ReactNode }) {
  return (
    <div
      className="anim-fade fixed inset-0 z-[90] flex flex-col bg-bg text-cocoa"
      role="dialog"
      aria-label="Einrichtung"
    >
      <div className="mx-auto flex w-full max-w-md flex-1 flex-col gap-3 overflow-hidden px-5 pb-[calc(env(safe-area-inset-bottom)+16px)] pt-[calc(env(safe-area-inset-top)+12px)]">
        {children}
      </div>
    </div>
  )
}

/** Buddy sagt eine Zeile, darunter die Frage. `compact`: Buddy neben Titel und Zeile (Plan-Bildschirm). */
function Ask({
  mood,
  say,
  title,
  compact = false,
}: {
  mood: BuddyMood
  say: string
  title: string
  compact?: boolean
}) {
  if (compact)
    return (
      <div className="flex items-center gap-3">
        <span className="shrink-0">
          <MyBuddy size={52} mood={mood} />
        </span>
        <div className="min-w-0">
          <h1 className="text-[28px] font-bold leading-[1.1] tracking-[-0.03em]">{title}</h1>
          <p className="text-[14px] font-medium text-cocoa-light">{say}</p>
        </div>
      </div>
    )
  return (
    <div className="space-y-2.5">
      <div className="flex items-end gap-2">
        <span className="-mb-1 shrink-0">
          <MyBuddy size={46} mood={mood} />
        </span>
        <p className="anim-bubble origin-bottom-left rounded-[18px] rounded-bl-[6px] bg-cream px-3.5 py-2 text-[14px] font-medium leading-snug">
          {say}
        </p>
      </div>
      <h1 className="text-[28px] font-bold leading-[1.1] tracking-[-0.03em]">{title}</h1>
    </div>
  )
}

/** Beschriftung über einer Gruppe (wie `Label`), rechts optional ein Wert. */
function Group({ label, right, children }: { label: string; right?: string; children: ReactNode }) {
  return (
    <div className="space-y-2">
      <div className="flex items-baseline justify-between gap-2 px-1">
        <p className="text-[12px] font-semibold uppercase tracking-[0.06em] text-cocoa-muted">{label}</p>
        {right && <p className="text-[13px] font-semibold text-cocoa-light">{right}</p>}
      </div>
      {children}
    </div>
  )
}

/** Was man bekommt – eine Zeile im Begrüßungs-Bildschirm. */
function Perk({ icon: I, title, sub }: { icon: LucideIcon; title: string; sub: string }) {
  return (
    <div className="flex items-center gap-3 px-4 py-3">
      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-[14px] bg-sand text-cocoa">
        <I size={19} />
      </span>
      <span className="min-w-0">
        <span className="block text-[15px] font-semibold leading-tight">{title}</span>
        <span className="block text-[13px] text-cocoa-light">{sub}</span>
      </span>
    </div>
  )
}

/** Große Auswahlkarte (Ziel): gewählt = dunkel mit Haken. */
function BigTile({
  on,
  onClick,
  icon,
  label,
  wide = false,
}: {
  on: boolean
  onClick: () => void
  icon: ReactNode
  label: string
  wide?: boolean
}) {
  return (
    <button
      role="radio"
      aria-checked={on}
      onClick={onClick}
      className={`press relative flex rounded-[20px] p-3.5 text-left transition-colors duration-200 ${
        wide ? 'col-span-2 min-h-[64px] items-center gap-3' : 'min-h-[96px] flex-col justify-between'
      } ${on ? 'bg-cocoa text-bg' : 'bg-cream text-cocoa'}`}
    >
      <span
        className={`grid h-9 w-9 shrink-0 place-items-center rounded-[12px] ${on ? 'bg-bg/15' : 'bg-sand'}`}
        aria-hidden
      >
        {icon}
      </span>
      <span className={`block pr-5 text-[15px] font-semibold leading-tight ${wide ? '' : 'mt-3'}`}>{label}</span>
      {on && <Tick />}
    </button>
  )
}

/** Kleiner Haken oben rechts in gewählten Karten. */
function Tick() {
  return (
    <span className="absolute right-3 top-3 grid h-5 w-5 place-items-center rounded-full bg-brand text-on-brand">
      <Check size={12} strokeWidth={3} />
    </span>
  )
}

/** Kompakte Auswahl (Erfahrung, Minuten, Orte …): gewählt = dunkel. */
function SmallTile({
  on,
  onClick,
  label,
  sub,
  icon,
  role = 'radio',
  tall = false,
  compact = false,
}: {
  on: boolean
  onClick: () => void
  label: string
  sub?: string
  icon?: ReactNode
  role?: 'radio' | 'checkbox'
  tall?: boolean
  compact?: boolean
}) {
  return (
    <button
      role={role}
      aria-checked={on}
      onClick={onClick}
      className={`press relative flex min-w-0 flex-col items-center justify-center rounded-[16px] px-1.5 text-center transition-colors duration-200 ${
        tall ? 'min-h-[76px] gap-1.5 py-2.5' : sub ? 'min-h-[60px] py-2' : 'min-h-[46px] py-2'
      } ${on ? 'bg-cocoa text-bg' : 'bg-cream text-cocoa'}`}
    >
      {icon && <span aria-hidden>{icon}</span>}
      <span
        className={`block max-w-full truncate font-semibold leading-tight ${compact ? 'text-[13px]' : 'text-[14px]'}`}
      >
        {label}
      </span>
      {sub && <span className="block text-[11px] leading-tight opacity-60">{sub}</span>}
      {on && role === 'checkbox' && (
        <span className="absolute right-2 top-2 grid h-4 w-4 place-items-center rounded-[5px] bg-brand text-on-brand">
          <Check size={10} strokeWidth={3.5} />
        </span>
      )}
    </button>
  )
}

/** Zahlenfeld als Kachel: Beschriftung, große Zahl, Einheit. Fehler in Gold. */
function NumTile({
  label,
  unit,
  value,
  onChange,
  placeholder,
  error,
  decimal = false,
}: {
  label: string
  unit: string
  value: string
  onChange: (v: string) => void
  placeholder: string
  error?: string
  decimal?: boolean
}) {
  return (
    <label
      className={`flex flex-col rounded-[20px] bg-cream px-4 py-3 transition-shadow ${
        error ? 'ring-2 ring-gold' : 'focus-within:ring-2 focus-within:ring-cocoa'
      }`}
    >
      <span className="flex items-baseline justify-between gap-1">
        <span className="text-[12px] font-semibold uppercase tracking-[0.06em] text-cocoa-muted">{label}</span>
        {error && <span className="text-[11px] font-semibold text-gold">{error}</span>}
      </span>
      <span className="mt-1 flex items-baseline gap-1.5">
        <input
          inputMode={decimal ? 'decimal' : 'numeric'}
          value={value}
          placeholder={placeholder}
          onChange={(e) =>
            onChange(e.target.value.replace(decimal ? /[^0-9.,]/g : /[^0-9]/g, '').slice(0, decimal ? 5 : 3))
          }
          aria-label={label}
          className="tabular h-[30px] w-full min-w-0 bg-transparent text-[30px] font-bold leading-none tracking-[-0.03em] outline-none placeholder:text-[17px] placeholder:font-medium placeholder:tracking-normal placeholder:text-cocoa-muted/60"
        />
        <span className="shrink-0 text-[14px] font-medium text-cocoa-light">{unit}</span>
      </span>
    </label>
  )
}

function DailyPicker({ value, onChange }: { value: Daily; onChange: (v: Daily) => void }) {
  return (
    <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label="Alltag">
      {DAILY.map((d) => (
        <SmallTile
          key={d.id}
          on={value === d.id}
          icon={obIcon(d.id)}
          label={DAILY_SHORT[d.id].label}
          sub={DAILY_SHORT[d.id].sub}
          tall
          onClick={() => onChange(d.id)}
        />
      ))}
    </div>
  )
}

/** Hinweis bei Beschwerden – kein medizinischer Plan. */
function LimitsHint({ note }: { note?: string }) {
  return (
    <div className="flex gap-3 rounded-[20px] bg-cream p-3.5 text-left">
      <Info size={18} className="mt-0.5 shrink-0 text-gold" />
      <div className="space-y-1 text-[13px] leading-snug text-cocoa">
        <p className="font-semibold">{LIMITS_HINT}</p>
        {note?.trim() && <p className="text-cocoa-light">Deine Angabe: {note.trim()}</p>}
      </div>
    </div>
  )
}

function DayPicker({ value, onChange }: { value: number[]; onChange: (d: number[]) => void }) {
  return (
    <div className="grid grid-cols-7 gap-1.5" role="group" aria-label="Trainingstage">
      {WEEKDAYS.map((w, d) => {
        const on = value.includes(d)
        return (
          <button
            key={w}
            aria-pressed={on}
            aria-label={`${w}${on ? ' – Training' : ''}`}
            onClick={() => onChange(on ? value.filter((x) => x !== d) : [...value, d].sort((x, y) => x - y))}
            className={`flex h-[58px] flex-col items-center justify-center rounded-[14px] text-[14px] font-bold transition-colors duration-200 ${
              on ? 'bg-cocoa text-bg' : 'bg-cream text-cocoa'
            }`}
          >
            {w}
            {on ? <Dumbbell size={13} className="mt-1 opacity-80" /> : <span className="mt-1 h-[13px]" />}
          </button>
        )
      })}
    </div>
  )
}

function ToggleCard({
  icon,
  label,
  sub,
  on,
  onChange,
}: {
  icon: ReactNode
  label: string
  sub: string
  on: boolean
  onChange: (v: boolean) => void
}) {
  return (
    <button
      role="switch"
      aria-checked={on}
      onClick={() => onChange(!on)}
      className={`press flex w-full items-center gap-3 rounded-[20px] px-4 py-3 text-left transition-colors duration-200 ${
        on ? 'bg-cocoa text-bg' : 'bg-cream text-cocoa'
      }`}
    >
      <span
        className={`grid h-10 w-10 shrink-0 place-items-center rounded-[14px] ${on ? 'bg-bg/15' : 'bg-sand'}`}
        aria-hidden
      >
        {icon}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[16px] font-semibold leading-tight">{label}</span>
        <span className={`block text-[13px] ${on ? 'opacity-60' : 'text-cocoa-light'}`}>{sub}</span>
      </span>
      <span
        className={`grid h-6 w-6 shrink-0 place-items-center rounded-[8px] ${
          on ? 'bg-brand text-on-brand' : 'border-2 border-sand-dark'
        }`}
      >
        {on && <Check size={14} strokeWidth={3} />}
      </span>
    </button>
  )
}

/** Der fertige Plan als Hauptkarte: Name, Umfang, Woche als Säulen, Kalorienziel (mit Ernährung). */
function PlanHero({
  title,
  sub,
  week,
  flexible,
  cardio,
  kcal,
}: {
  title: string
  sub: string
  week: (string | null)[]
  /** Keine festen Tage: statt Mo–So nur die Trainings der Reihe nach */
  flexible: boolean
  cardio: CardioSession[]
  kcal: { kcal: number; protein: number } | null
}) {
  return (
    <section className={HERO_CLS}>
      <p className={`text-[12px] font-semibold uppercase tracking-[0.06em] ${HERO_SUB}`}>Dein Training</p>
      <p className="mt-1 text-[26px] font-bold leading-tight tracking-[-0.03em]">{title}</p>
      <p className={`text-[14px] ${HERO_SUB}`}>{sub}</p>
      {flexible && (
        <div className="mt-3 flex gap-1.5" aria-label="Deine Woche">
          {week.filter(Boolean).map((name, i) => (
            <span
              key={i}
              className="anim-grow-y grid h-11 min-w-0 flex-1 place-items-center rounded-[12px] bg-brand text-on-brand"
              style={{ animationDelay: `${100 + i * 50}ms` }}
              aria-label={name ?? undefined}
            >
              <Dumbbell size={15} />
            </span>
          ))}
        </div>
      )}
      <div className={`mt-3 grid-cols-7 gap-1.5 ${flexible ? 'hidden' : 'grid'}`} aria-label="Deine Woche">
        {WEEKDAYS.map((w, d) => {
          const gym = !!week[d]
          const c = cardio.some((s) => s.day === d)
          return (
            <div key={w} className="flex flex-col items-center gap-1.5">
              <div className="flex h-11 w-full items-end">
                {gym || c ? (
                  <span
                    className={`anim-grow-y grid w-full place-items-center gap-0.5 rounded-[12px] ${
                      gym ? 'h-11 bg-brand text-on-brand' : 'h-8 bg-white/15'
                    }`}
                    style={{ animationDelay: `${100 + d * 50}ms` }}
                    aria-label={`${w}: ${gym ? 'Kraft' : ''}${gym && c ? ' + ' : ''}${c ? 'Ausdauer' : ''}`}
                  >
                    <span className="flex items-center gap-0.5">
                      {gym && <Dumbbell size={c ? 12 : 15} />}
                      {c && <HeartPulse size={c && gym ? 12 : 15} />}
                    </span>
                  </span>
                ) : (
                  <span className="h-2.5 w-full rounded-full bg-white/10" aria-label={`${w}: Ruhetag`} />
                )}
              </div>
              <span className={`text-[11px] font-semibold ${HERO_SUB}`}>{w}</span>
            </div>
          )
        })}
      </div>
      {kcal && (
        <div className="mt-3 grid grid-cols-2 gap-3 border-t border-bg/10 pt-3 dark:border-sand-dark/50">
          <p>
            <span className="tabular block text-[22px] font-bold leading-none tracking-[-0.03em]">
              {kcal.kcal.toLocaleString('de-DE')}
              <span className={`ml-1 text-[12px] font-medium tracking-normal ${HERO_SUB}`}>kcal</span>
            </span>
            <span className={`text-[12px] ${HERO_SUB}`}>Kalorienziel pro Tag</span>
          </p>
          <p>
            <span className="tabular block text-[22px] font-bold leading-none tracking-[-0.03em]">
              {kcal.protein}
              <span className={`ml-1 text-[12px] font-medium tracking-normal ${HERO_SUB}`}>g</span>
            </span>
            <span className={`text-[12px] ${HERO_SUB}`}>Eiweiß pro Tag</span>
          </p>
        </div>
      )}
    </section>
  )
}

/** Pläne mit Tagen und Übungen; Ausdauer als eigene Zeile. */
function PlanList({
  plans,
  cardio,
}: {
  plans: { name: string; days: string; exercises: string[] }[]
  cardio: CardioSession[]
}) {
  return (
    <div className="divide-y divide-sand-dark/40 overflow-hidden rounded-[24px] bg-cream">
      {plans.map((p) => (
        <div key={p.name} className="px-4 py-2">
          <div className="flex items-baseline justify-between gap-2">
            <p className="flex min-w-0 items-center gap-1.5 truncate text-[15px] font-bold">
              <Dumbbell size={14} className="shrink-0 text-brand" />
              {p.name}
            </p>
            <p className="shrink-0 text-[12px] font-semibold text-cocoa-muted">{p.days}</p>
          </div>
          <p className="truncate text-[13px] text-cocoa-light">
            {p.exercises.length} Übungen · {p.exercises.join(', ')}
          </p>
        </div>
      ))}
      {cardio.length > 0 && (
        <div className="px-4 py-2">
          <div className="flex items-baseline justify-between gap-2">
            <p className="flex min-w-0 items-center gap-1.5 truncate text-[15px] font-bold">
              <HeartPulse size={14} className="shrink-0 text-brand" />
              Ausdauer
            </p>
            <p className="shrink-0 text-[12px] font-semibold text-cocoa-muted">{dayList(cardio.map((s) => s.day))}</p>
          </div>
          <p className="truncate text-[13px] text-cocoa-light">{[...new Set(cardio.map(cardioTitle))].join(' · ')}</p>
        </div>
      )}
    </div>
  )
}
