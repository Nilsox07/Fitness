// „Jetzt dran“: die (höchstens drei) Dinge, die gerade anstehen – mit Knopf direkt daneben.
// Was gerade nicht dran ist, taucht nicht auf (Logik in src/lib/nextUp.ts).

import type { ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { Check, Droplet, Dumbbell, HeartPulse, Moon, Pill, Sparkles, Utensils } from 'lucide-react'
import type { TodaySummary } from '../../hooks/useToday'
import { useUserPrefs } from '../../hooks/usePrefsSync'
import { useFoodEntries } from '../../hooks/useNutrition'
import { useSetWater } from '../../hooks/useWater'
import { useJournal, useSaveJournal } from '../../hooks/useJournal'
import { useSupplementLog, useSupplements, useToggleDose } from '../../hooks/useSupplements'
import { useSleepPlan } from '../../hooks/useRecovery'
import { useManualActivities } from '../../hooks/useManualActivities'
import { usePrefs } from '../../lib/prefs'
import { dosesFor } from '../../lib/supplements'
import { weekdayIndex } from '../../lib/schedule'
import { cardioTitle } from '../../lib/onboarding'
import { sportById } from '../../lib/sports'
import { FEEL_LABEL } from '../../lib/journal'
import { nextUp, type NextItem, type NextKind } from '../../lib/nextUp'
import { FEEL_ICON } from '../journal/habitIcons'
import { haptic } from '../../lib/native'
import { Label } from '../ui/f2'
import type { Meal } from '../../types'

const ICON: Record<NextKind, ReactNode> = {
  feel: <Sparkles size={18} />,
  workout: <Dumbbell size={18} />,
  cardio: <HeartPulse size={18} />,
  meal: <Utensils size={18} />,
  water: <Droplet size={18} />,
  supplement: <Pill size={18} />,
  bedtime: <Moon size={18} />,
}

const pill = 'press shrink-0 rounded-[10px] bg-cocoa px-3.5 py-2 text-[13px] font-semibold text-bg'

export function NextUpCard({
  t,
  style,
  skip = [],
}: {
  t: TodaySummary
  style?: React.CSSProperties
  /** Was schon woanders groß steht (z. B. Training in der Hauptkarte) */
  skip?: NextKind[]
}) {
  const navigate = useNavigate()
  const { showNutrition, hasWatch, hasHybrid } = usePrefs()
  const { prefs, save } = useUserPrefs()
  const { data: food } = useFoodEntries(t.day)
  const setWater = useSetWater()
  const { data: journal = [] } = useJournal()
  const saveJournal = useSaveJournal()
  const { data: supps = [] } = useSupplements()
  const { data: suppLog = [] } = useSupplementLog(t.day)
  const toggleDose = useToggleDose()
  const plan = useSleepPlan()
  const { data: manual = [] } = useManualActivities()

  const now = new Date()
  const hour = now.getHours()
  const hhmm = `${String(hour).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`
  const todayEntry = journal.find((e) => e.date === t.day)
  const session = prefs.cardioPlan?.sessions.find((s) => s.day === weekdayIndex(t.day))
  const cardioDone =
    prefs.cardioDone.includes(t.day) || manual.some((a) => a.date === t.day && sportById(a.sport).cardio)
  const due = showNutrition ? dosesFor(t.day, supps, suppLog).find((d) => !d.taken && d.slot <= hhmm) : undefined
  const logged: Partial<Record<Meal, boolean>> = {}
  for (const e of food ?? []) logged[(e.meal ?? 'snack') as Meal] = true

  const items = nextUp({
    hour,
    showNutrition,
    hasWatch,
    hasHybrid,
    trainedToday: t.trainedToday,
    restDay: t.restDay,
    nextWorkout: t.nextWorkout,
    cardioToday: session ? cardioTitle(session) : null,
    cardioDone,
    mealsLogged: logged,
    waterMl: t.waterMl,
    waterTarget: t.waterTarget,
    supplementDue: due ? { name: due.supplement.name, time: due.slot } : null,
    bedAt: plan?.bedAt ?? null,
    feelAnswered: todayEntry?.feel != null,
  }).filter((it) => !skip.includes(it.kind))

  function action(it: NextItem): ReactNode {
    switch (it.kind) {
      case 'feel':
        return null
      case 'workout':
        return (
          <button className={pill} onClick={() => navigate('/')}>
            Start
          </button>
        )
      case 'cardio':
        return (
          <button className={pill} onClick={() => void save({ cardioDone: [...prefs.cardioDone, t.day] })}>
            Abhaken
          </button>
        )
      case 'meal':
        return (
          <button className={pill} onClick={() => navigate('/nutrition?add=menu')}>
            Eintragen
          </button>
        )
      case 'water':
        return (
          <button
            className={pill}
            onClick={() => {
              setWater.mutate({ date: t.day, ml: t.waterMl + 250 })
              void haptic('success')
            }}
          >
            +250 ml
          </button>
        )
      case 'supplement':
        return (
          <button
            className={pill}
            onClick={() =>
              due && toggleDose.mutate({ supplementId: due.supplement.id, date: t.day, slot: due.slot, taken: true })
            }
          >
            Genommen
          </button>
        )
      case 'bedtime':
        return (
          <button className={pill} onClick={() => navigate('/sleep')}>
            Details
          </button>
        )
    }
  }

  const feel = items.find((it) => it.kind === 'feel')
  const rest = items.filter((it) => it.kind !== 'feel')

  return (
    <section className="space-y-2.5" style={style} aria-label="Jetzt dran">
      <Label className="px-1">Jetzt dran</Label>
      {items.length === 0 && (
        <p className="card flex items-center gap-3 text-sm text-cocoa-light">
          <span className="grid h-9 w-9 place-items-center rounded-full bg-brand text-on-brand">
            <Check size={16} strokeWidth={3} />
          </span>
          Alles erledigt für jetzt – stark.
        </p>
      )}
      {feel && (
        <div className="card space-y-3">
          <p className="text-[15px] font-semibold">{feel.title}</p>
          <div className="grid grid-cols-5 gap-1.5">
            {[1, 2, 3, 4, 5].map((v) => {
              const Icon = FEEL_ICON[v]
              return (
                <button
                  key={v}
                  aria-label={FEEL_LABEL[v]}
                  onClick={() => saveJournal.mutate({ date: t.day, tags: todayEntry?.tags ?? [], feel: v })}
                  className="press flex flex-col items-center gap-1 rounded-2xl bg-sand py-2.5 text-cocoa"
                >
                  <Icon size={19} />
                  <span className="text-[10px] font-semibold text-cocoa-light">{FEEL_LABEL[v]}</span>
                </button>
              )
            })}
          </div>
        </div>
      )}
      {rest.length > 0 && (
        <div className="-mx-4 flex gap-2.5 overflow-x-auto px-4 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {rest.map((it, i) => (
            <div
              key={it.kind}
              className={`card anim-rise flex shrink-0 items-center gap-3 ${rest.length === 1 ? 'w-full' : 'w-[284px]'}`}
              style={{ animationDelay: `${i * 60}ms` }}
            >
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-[14px] bg-sand text-cocoa">
                {ICON[it.kind]}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[15px] font-semibold">{it.title}</span>
                {it.sub && <span className="block truncate text-xs text-cocoa-light">{it.sub}</span>}
              </span>
              {action(it)}
            </div>
          ))}
        </div>
      )}
    </section>
  )
}
