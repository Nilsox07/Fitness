import { useHeroBuddy } from '../components/home/useHeroBuddy'
import { useState } from 'react'
import { Check, Droplet, Lock, Trash2, Watch } from 'lucide-react'
import { enter } from '../components/home/motion'
import { ProgressHeader, SectionLabel } from '../components/progress/ProgressHeader'
import { Group, GroupRow, HERO_SUB, Hero, HeroPill, HeroStats } from '../components/health/ui'
import { InfoTip } from '../components/ui/InfoTip'
import { Ink } from '../components/health/Ink'
import { useCycleActions, useCycleLog, useCyclePeriods, useCycleState } from '../hooks/useCycle'
import { localDate, shiftDate } from '../lib/day'
import { daysBetween } from '../lib/schedule'
import { PHASE_INFO, PHASE_LABEL, SYMPTOMS, trainingHint, type CycleState } from '../lib/cycle'

const dateDe = (d: string) => new Date(d + 'T00:00:00').toLocaleDateString('de-DE', { day: 'numeric', month: 'short' })

/** Zyklus: Phase & Zyklustag, Periode mit einem Tipp eintragen, Symptome, Trainings-Tipp, Verlauf. */
export default function Cycle() {
  const heroBuddy = useHeroBuddy('cycle')
  const today = localDate()
  const { data: periods, isLoading } = useCyclePeriods()
  const state = useCycleState(today)
  const { start, end, remove, wipe } = useCycleActions()
  const { symptoms, set } = useCycleLog(today)
  const [date, setDate] = useState(today)
  const [confirmWipe, setConfirmWipe] = useState(false)

  const last = periods?.[0]
  const running = !!last && !last.end_date && daysBetween(last.start_date, today) < 10
  const busy = start.isPending || end.isPending

  function toggleSymptom(s: string) {
    set.mutate(symptoms.includes(s) ? symptoms.filter((x) => x !== s) : [...symptoms, s])
  }

  return (
    <div className="space-y-4">
      <ProgressHeader title="Zyklus" subtitle="Nur für dich sichtbar" />

      {state ? (
        <Hero buddy={heroBuddy} overline={PHASE_LABEL[state.phase]} value={`Tag ${state.day}`} index={1}>
          <p className={`mt-2 text-sm ${HERO_SUB}`}>
            {state.onPeriod
              ? `Periode läuft · Ø ${state.periodLength} Tage`
              : state.daysUntilNext <= 0
                ? 'Periode wäre jetzt fällig'
                : `Nächste Periode in ${state.daysUntilNext} ${state.daysUntilNext === 1 ? 'Tag' : 'Tagen'}`}
            {state.rough && ' · grobe Schätzung'}
          </p>
          <CycleStrip s={state} />
          <HeroStats>
            <HeroPill value={`${state.length} T.`} label="Ø Zyklus" />
            <HeroPill value={`${state.periodLength} T.`} label="Ø Periode" />
            <HeroPill value={dateDe(state.nextPeriod)} label="Nächste" />
          </HeroStats>
        </Hero>
      ) : (
        <Hero buddy={heroBuddy} overline="Zyklus" index={1}>
          <p className="mt-2 text-[22px] font-bold leading-tight tracking-[-0.02em]">
            Wann hat deine letzte Periode begonnen?
          </p>
          <p className={`mt-2 text-sm ${HERO_SUB}`}>
            {isLoading ? 'Lädt …' : 'Ein Eintrag reicht – danach wird es mit jedem Zyklus genauer.'}
          </p>
        </Hero>
      )}

      {/* Periode eintragen – die eine Hauptaktion */}
      <section className="card space-y-3" style={enter(2)}>
        {running && last ? (
          <button
            className="btn-primary w-full gap-2 py-3"
            disabled={busy}
            onClick={() => end.mutate({ id: last.id, date })}
          >
            <Check size={18} /> Periode beendet
          </button>
        ) : (
          <button className="btn-primary w-full gap-2 py-3" disabled={busy} onClick={() => start.mutate(date)}>
            <Droplet size={18} /> Periode hat begonnen
          </button>
        )}
        <label className="flex items-center justify-between gap-3 px-1 text-sm text-cocoa-light">
          am
          <input
            type="date"
            value={date}
            max={today}
            min={shiftDate(today, -120)}
            onChange={(e) => setDate(e.target.value || today)}
            className="tabular h-10 rounded-[10px] bg-sand px-4 font-semibold text-cocoa outline-none"
          />
        </label>
      </section>

      <section style={enter(3)}>
        <SectionLabel>Wie fühlst du dich heute?</SectionLabel>
        <div className="flex flex-wrap gap-2">
          {SYMPTOMS.map((s) => {
            const on = symptoms.includes(s)
            return (
              <button
                key={s}
                onClick={() => toggleSymptom(s)}
                aria-pressed={on}
                className={`min-h-[2.5rem] rounded-[10px] px-4 text-sm font-semibold transition-colors duration-200 active:scale-95 ${
                  on ? 'bg-cocoa text-bg' : 'bg-cream text-cocoa-light'
                }`}
              >
                {s}
              </button>
            )
          })}
        </div>
      </section>

      {/* Was die Phase fürs Training heißt – als dunkle Tipp-Kachel zwischen Eintragen und Verlauf */}
      {state && (
        <Ink label="Training heute" style={enter(4)}>
          <InfoTip className="text-[15px] font-semibold leading-snug" info={PHASE_INFO[state.phase]}>
            {trainingHint(state)}
          </InfoTip>
        </Ink>
      )}

      {!!periods?.length && (
        <section style={enter(5)}>
          <SectionLabel>Letzte Perioden</SectionLabel>
          <Group>
            {periods.slice(0, 8).map((p) => (
              <GroupRow
                key={p.id}
                title={`${dateDe(p.start_date)}${p.end_date ? ` – ${dateDe(p.end_date)}` : ''}`}
                sub={p.end_date ? `${daysBetween(p.start_date, p.end_date) + 1} Tage` : 'läuft / ohne Ende'}
                right={
                  p.source === 'health' ? (
                    <Watch size={16} className="text-cocoa-muted" aria-label="Aus Health Connect" />
                  ) : (
                    <button
                      aria-label="Eintrag löschen"
                      className="-mr-2 grid h-11 w-11 place-items-center rounded-full text-cocoa-muted active:bg-sand"
                      onClick={() => remove.mutate(p.id)}
                    >
                      <Trash2 size={16} />
                    </button>
                  )
                }
              />
            ))}
          </Group>
        </section>
      )}

      <section className="space-y-3 px-1">
        <InfoTip
          className="text-xs text-cocoa-muted"
          info="Zyklusdaten sind Gesundheitsdaten: Nur du kannst sie sehen, sie erscheinen nie in der Community. Die Schätzung ist ein Richtwert und nicht zur Verhütung oder Familienplanung geeignet."
        >
          <span className="flex items-center gap-1.5">
            <Lock size={13} /> Privat · nicht zur Verhütung
          </span>
        </InfoTip>
        {confirmWipe ? (
          <div className="flex items-center gap-2">
            <button className="btn-ghost flex-1 bg-cream py-2.5 text-sm" onClick={() => setConfirmWipe(false)}>
              Abbrechen
            </button>
            <button
              className="btn flex-1 bg-cocoa py-2.5 text-sm text-bg"
              onClick={() => {
                wipe.mutate()
                setConfirmWipe(false)
              }}
            >
              Wirklich alles löschen
            </button>
          </div>
        ) : (
          <button
            className="min-h-[2.75rem] text-xs font-semibold text-cocoa-muted underline"
            onClick={() => setConfirmWipe(true)}
          >
            Alle Zyklusdaten löschen
          </button>
        )}
      </section>
    </div>
  )
}

/** Der Zyklus als Tages-Kapseln: Periode Akzent, Eisprung-Fenster heller, heute hoch. */
function CycleStrip({ s }: { s: CycleState }) {
  const n = Math.max(s.length, s.day)
  const ov = s.length - 14
  return (
    <div className="mt-5" aria-hidden>
      <div className="flex h-11 items-end gap-[3px]">
        {Array.from({ length: n }, (_, k) => {
          const d = k + 1
          const today = d === s.day
          const period = d <= s.periodLength
          const fertile = Math.abs(d - ov) <= 1
          return (
            <span
              key={d}
              className={`anim-grow-y min-w-0 flex-1 rounded-full ${today ? 'h-11' : fertile ? 'h-6' : 'h-4'} ${
                period
                  ? 'bg-brand'
                  : today
                    ? 'bg-bg dark:bg-cocoa'
                    : fertile
                      ? 'bg-bg/45 dark:bg-cocoa/45'
                      : d < s.day
                        ? 'bg-bg/25 dark:bg-white/20'
                        : 'bg-bg/[0.12] dark:bg-white/10'
              }`}
              style={{ animationDelay: `${k * 15}ms` }}
            />
          )
        })}
      </div>
      <div className={`mt-2 flex justify-between text-[11px] ${HERO_SUB}`}>
        <span>Periode</span>
        <span>Eisprung ~ Tag {ov}</span>
        <span>Tag {n}</span>
      </div>
    </div>
  )
}
