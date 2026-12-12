// Bausteine der „Heute“-Seite (F2): dunkle Trainingskarte mit Wochen-Säulen, Buddy mit Sprechblase.
import { useState, type CSSProperties } from 'react'
import { useNavigate } from 'react-router-dom'
import { ChevronRight, Dumbbell, Play, Plus, Sparkles } from 'lucide-react'
import { useHeroBuddy } from '../home/useHeroBuddy'
import { useBriefing } from '../buddy/useBriefing'
import { openBuddySheet } from '../buddy/BuddySheet'
import { MyBuddy } from '../buddy/MyBuddy'
import { splitHeadline } from '../../lib/headline'
import { PlusBadge } from '../premium/PlusBadge'
import { useTodayPlan } from '../../hooks/useTodayPlan'
import { usePlans } from '../../hooks/usePlans'
import { PlanPickerSheet } from '../home/PlanPicker'
import type { TodaySummary } from '../../hooks/useToday'
import { estimateMinutes } from '../../lib/home'
import { WeekBars } from '../ui/f2'

const DAY = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So']
const HERO =
  'hero relative overflow-hidden bg-cocoa p-5 text-bg shadow-[0_18px_40px_-20px_rgb(0_0_0/0.5)] dark:bg-sand-light dark:text-cocoa dark:shadow-none'
const SUB = 'text-bg/60 dark:text-cocoa-light'

/** Hauptelement von „Heute“: was heute im Training dran ist – mit Woche als Säulen und Start. */
export function TrainingHero({ t, style }: { t: TodaySummary; style?: CSSProperties }) {
  const navigate = useNavigate()
  const { plan, exercises, fromRhythm, isRest, trainedToday, week, loading, programName, inPlan, lastDone } =
    useTodayPlan(t.trainingDay)
  const { data: plans } = usePlans()
  const [pickOpen, setPickOpen] = useState(false)
  const days = week.map((d, i) => ({
    label: DAY[i],
    done: d.trained,
    today: d.date === t.trainingDay,
    planned: d.planned && d.date > t.trainingDay,
  }))

  let kicker: React.ReactNode = 'Heute dran'
  let title = ''
  let sub = ''
  let button: React.ReactNode = null
  if (trainedToday) {
    kicker = 'Heute geschafft'
    title = 'Stark gemacht'
    sub = t.streakWeeks > 1 ? `${t.streakWeeks} Wochen am Stück dabei` : 'Erholung zählt jetzt genauso'
    button = (
      <button
        className="press flex h-[54px] w-full items-center justify-center gap-1 rounded-full bg-bg/[0.12] text-[15px] font-semibold dark:bg-white/10"
        onClick={() => navigate('/?view=verlauf')}
      >
        Verlauf ansehen <ChevronRight size={17} />
      </button>
    )
  } else if (!plan) {
    kicker = "Los geht's"
    title = 'Dein erster Plan'
    sub = 'Übungen und Gewichte stehen dann bereit'
    button = (
      <div className="grid grid-cols-[1fr_auto] gap-2">
        <button className="btn-primary h-[54px] gap-2 text-base" onClick={() => navigate('/plans')}>
          <Plus size={18} strokeWidth={2.6} /> Plan erstellen
        </button>
        <button
          className="press h-[54px] rounded-full bg-bg/[0.12] px-5 text-[15px] font-semibold dark:bg-white/10"
          onClick={() => navigate('/?start=free')}
        >
          Frei
        </button>
      </div>
    )
  } else {
    const min = estimateMinutes(exercises.length)
    const prog = programName ? <span className="truncate">&nbsp;· {programName}</span> : null
    kicker = isRest ? (
      <span className="flex min-w-0">
        <span className="shrink-0">Laut Rhythmus Ruhetag</span>
        {prog}
      </span>
    ) : fromRhythm ? (
      <span className="flex min-w-0">
        <span className="shrink-0">Heute dran</span>
        {prog}
      </span>
    ) : (
      <span className="flex min-w-0 items-center gap-1.5">
        <Sparkles size={12} className="shrink-0" />
        <span className="flex min-w-0">
          <span className="shrink-0">Vorschlag</span>
          {prog}
        </span>
      </span>
    )
    title = plan.name
    sub = `${exercises.length} Übungen${min > 0 ? ` · ca. ${min} Min` : ''}`
    const hasOthers = (plans?.length ?? 0) > 1
    button = (
      <div className={hasOthers ? 'grid grid-cols-[1fr_auto] gap-2' : ''}>
        <button
          className={`${
            isRest ? 'press rounded-full bg-bg/[0.12] dark:bg-white/10' : 'btn-primary'
          } flex h-[54px] w-full items-center justify-center gap-2 text-base font-semibold`}
          onClick={() => navigate(`/?start=${plan.id}`)}
        >
          {isRest ? <Dumbbell size={17} /> : <Play size={16} fill="currentColor" />}
          {isRest ? 'Trotzdem trainieren' : 'Training starten'}
        </button>
        {hasOthers && (
          <button
            className="press h-[54px] rounded-full bg-bg/[0.12] px-5 text-[15px] font-semibold dark:bg-white/10"
            onClick={() => setPickOpen(true)}
            aria-label="Anderen Trainingstag starten"
          >
            Anderer
          </button>
        )}
      </div>
    )
  }

  return (
    <section className={HERO} style={style} aria-label="Training heute">
      {loading ? (
        <div className="h-[230px]" aria-hidden />
      ) : (
        <div className="flex flex-col gap-[18px]">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className={`text-[13px] font-medium ${SUB}`}>{kicker}</p>
              <h2 className="mt-1 truncate text-[32px] font-bold leading-none tracking-[-0.035em]">{title}</h2>
              <p className={`mt-2 truncate text-sm ${SUB}`}>{sub}</p>
            </div>
            <button
              type="button"
              onClick={() => navigate('/?view=verlauf')}
              className="shrink-0 text-right"
              aria-label={`${t.weekDone} von ${t.weekGoal} Trainings diese Woche – Verlauf`}
            >
              <span className="tabular block text-[40px] font-bold leading-none tracking-[-0.04em]">
                {t.weekDone}
                <span className="opacity-40">/{t.weekGoal}</span>
              </span>
              <span className={`mt-1 block text-xs ${SUB}`}>diese Woche</span>
            </button>
          </div>
          {days.length > 0 && <WeekBars days={days} />}
          {button}
        </div>
      )}
      {pickOpen && plans && (
        <PlanPickerSheet
          plans={plans}
          highlightId={plan?.id ?? null}
          highlightLabel={fromRhythm ? 'Heute dran' : 'Vorschlag'}
          exerciseCount={(p) => p.exercise_ids.length}
          lastDone={lastDone}
          today={t.trainingDay}
          busy={false}
          onPick={(p) => navigate(`/?start=${p.id}`)}
          onClose={() => setPickOpen(false)}
          inPlan={inPlan}
          programName={programName}
        />
      )}
    </section>
  )
}

/** Buddy mit Sprechblase – Tagesbriefing (Plus) oder passender Tipp. */
export function TodayBuddy({ style }: { style?: CSSProperties }) {
  const brief = useBriefing()
  const tip = useHeroBuddy('today')
  const hasBrief = !!brief.text
  const [open, setOpen] = useState(false)
  const full = brief.busy ? 'Ich schau mir deinen Tag an …' : hasBrief ? brief.text! : tip.line
  const { head, rest } = splitHeadline(full)
  // Nur sprechen, wenn Buddy etwas Eigenes zu sagen hat (Briefing, Plus-Hinweis oder passender Tipp) –
  // keine Wiederholung dessen, was die Trainingskarte schon zeigt.
  const worth = hasBrief || brief.busy || brief.aiOn || brief.locked || tip.fromTip
  const onTap = rest
    ? () => setOpen((o) => !o)
    : !hasBrief && (brief.aiOn || brief.locked)
      ? () => void brief.load()
      : (tip.onLine ?? (() => openBuddySheet()))
  if (!worth) return null
  return (
    <div className="flex items-end gap-2.5" style={style}>
      <button type="button" onClick={() => openBuddySheet()} aria-label="Buddy öffnen" className="press -mb-1 shrink-0">
        <MyBuddy size={48} mood={brief.busy ? 'focus' : tip.mood} />
      </button>
      <button
        type="button"
        onClick={onTap}
        className="press anim-bubble min-w-0 flex-1 rounded-[22px] rounded-bl-md bg-cream px-4 py-3 text-left"
      >
        <span className="block text-[15px] font-medium leading-snug">{head}</span>
        {open && rest && (
          <span className="anim-fade mt-1.5 block text-[13px] leading-relaxed text-cocoa-light">{rest}</span>
        )}
        {!hasBrief && brief.locked && (
          <span className="mt-1 flex items-center gap-1.5 text-[11px] text-cocoa-muted">
            Tippen für dein Tagesbriefing <PlusBadge />
          </span>
        )}
      </button>
    </div>
  )
}
