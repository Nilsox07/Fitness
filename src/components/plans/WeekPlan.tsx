import { useState, type CSSProperties, type ReactNode, type Ref } from 'react'
import { Check, ChevronRight, Moon } from 'lucide-react'
import { PremiumSheet } from '../ui/PremiumSheet'
import { SectionHead } from '../ui/f2'
import { SEG_TRACK, Toggle, segBtn } from '../profile/ui'
import { WEEKDAY_SHORT, perDayTotal, weeklyGoal } from '../../lib/schedule'
import {
  setDayFrequency,
  setWeekTotal,
  setWeekday,
  syncPerDay,
  toFlexible,
  toPerDay,
  toWeekdays,
  type Program,
} from '../../lib/programs'
import { Step } from './SetPlanSheet'

export const WEEKDAY_LONG = ['Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag', 'Sonntag']

/** „Ganzkörper A“ → „GK A“, damit der Unterschied in schmale Kästchen passt. */
export const shortDay = (name: string) => (name.startsWith('Ganzkörper ') ? `GK ${name.slice(11)}` : name)

/** Mo–So als Säulen zum Antippen: Training voll, Ruhetag flach. */
export function WeekTiles({
  labels,
  today,
  done,
  onTap,
}: {
  /** Name des Trainingstags je Wochentag, null = Ruhetag */
  labels: readonly (string | null)[]
  today?: number
  /** diese Woche schon trainiert */
  done?: ReadonlySet<number>
  onTap: (i: number) => void
}) {
  return (
    <div className="grid grid-cols-7 gap-1.5">
      {labels.map((name, i) => (
        <button
          key={i}
          type="button"
          onClick={() => onTap(i)}
          aria-label={`${WEEKDAY_LONG[i]}: ${name ?? 'Ruhetag'} – ändern`}
          className="press flex min-w-0 flex-col items-center gap-1.5"
        >
          <span className={`text-[12px] font-semibold ${i === today ? 'text-brand' : 'text-cocoa-muted'}`}>
            {WEEKDAY_SHORT[i]}
          </span>
          <span
            className={`flex h-[84px] w-full items-center justify-center overflow-hidden rounded-[14px] transition-colors ${
              name ? (done?.has(i) ? 'bg-brand text-on-brand' : 'bg-cocoa text-bg') : 'bg-sand text-cocoa-muted'
            }`}
          >
            {name ? (
              // hochkant: so passt auch „Oberkörper“ in eine schmale Säule
              <span className="max-h-[76px] rotate-180 truncate text-[12px] font-semibold [writing-mode:vertical-rl]">
                {shortDay(name)}
              </span>
            ) : (
              <Moon size={14} />
            )}
          </span>
        </button>
      ))}
    </div>
  )
}

/**
 * „Deine Woche“ direkt auf der Plan-Seite: flexibel (nur wie oft pro Woche) oder feste Tage (Wochentag
 * antippen, Trainingstag wählen). Jede Änderung gilt sofort – kein Speichern, keine weiteren Modi.
 */
export function WeekPlan({
  program,
  days,
  today,
  done,
  onChange,
  onRotation,
  hint,
  sectionRef,
  style,
}: {
  program: Program
  days: { id: string; name: string }[]
  /** heutiger Wochentag (0 = Mo) */
  today: number
  done: ReadonlySet<number>
  onChange: (p: Program) => void
  /** Reihenfolge ohne Wochentage bearbeiten */
  onRotation: () => void
  /** Zeile unter den Wochentagen: gerade dazugekommen, diese Woche getauscht … */
  hint?: string | null
  sectionRef?: Ref<HTMLElement>
  style?: CSSProperties
}) {
  const [pick, setPick] = useState<number | null>(null)
  const s = program.schedule
  const type = s?.type ?? 'flexible'
  const nameOf = (id: string | null) => (id ? (days.find((d) => d.id === id)?.name ?? null) : null)
  /** Häufigkeit je Training – nur wenn gewünscht, sonst zählt allein die Wochenzahl */
  const perDay = s?.type === 'flexible' && s.perDay ? syncPerDay(s.perDay, program.dayIds) : null
  const total = perDayTotal(perDay ?? undefined)

  return (
    <section ref={sectionRef} className="scroll-mt-4 space-y-2.5" style={style}>
      <SectionHead title="Deine Woche" />
      <div className="card space-y-4">
        <div className={`${SEG_TRACK} grid-cols-2`} role="radiogroup" aria-label="Art der Woche">
          <Seg on={type === 'flexible'} onClick={() => type !== 'flexible' && onChange(toFlexible(program))}>
            Flexibel
          </Seg>
          <Seg on={type === 'weekdays'} onClick={() => type !== 'weekdays' && onChange(toWeekdays(program))}>
            Feste Tage
          </Seg>
        </div>

        {type === 'flexible' && (
          <div className="space-y-3">
            {perDay ? (
              <ul className="space-y-1.5">
                {days.map((d) => (
                  <li key={d.id} className="flex items-center gap-3">
                    <span className="min-w-0 flex-1 truncate text-[15px] font-semibold">{d.name}</span>
                    <Step
                      label={`${d.name} pro Woche`}
                      value={perDay[d.id] ?? 1}
                      min={1}
                      max={Math.max(perDay[d.id] ?? 1, 7 - (total - (perDay[d.id] ?? 0)))}
                      format={(v) => `${v}×`}
                      onChange={(n) => onChange(setDayFrequency(program, d.id, n))}
                    />
                  </li>
                ))}
              </ul>
            ) : (
              <div className="flex items-center gap-3">
                <span className="min-w-0 flex-1">
                  <span className="block text-[15px] font-semibold">Pro Woche</span>
                  <span className="block text-xs text-cocoa-light">Reihenfolge egal</span>
                </span>
                <Step
                  label="Trainings pro Woche"
                  value={weeklyGoal(s)}
                  min={1}
                  max={7}
                  format={(v) => `${v}×`}
                  onChange={(n) => onChange(setWeekTotal(program, n))}
                />
              </div>
            )}
            {(days.length > 1 || perDay) && (
              <div className="flex items-center justify-between gap-3 border-t border-sand-dark/40 pt-3">
                <span className="text-sm text-cocoa-light">Je Training festlegen</span>
                <Toggle
                  checked={!!perDay}
                  label="Je Training festlegen"
                  onChange={(on) => onChange(on ? toPerDay(program) : toFlexible(program))}
                />
              </div>
            )}
          </div>
        )}

        {s?.type === 'weekdays' && <WeekTiles labels={s.days.map(nameOf)} today={today} done={done} onTap={setPick} />}
        {s?.type === 'weekdays' && hint && <p className="text-sm text-cocoa-light">{hint}</p>}

        {s?.type === 'rotation' && (
          <button type="button" onClick={onRotation} className="flex w-full items-center gap-3 text-left">
            <span className="min-w-0 flex-1">
              <span className="block text-[15px] font-semibold">Feste Reihenfolge</span>
              <span className="block truncate text-xs text-cocoa-light">
                {s.steps.map((id) => nameOf(id) ?? 'Ruhe').join(' → ')}
              </span>
            </span>
            <ChevronRight size={16} className="shrink-0 text-cocoa-muted" />
          </button>
        )}
      </div>

      {pick !== null && (
        <PremiumSheet title={WEEKDAY_LONG[pick]} onClose={() => setPick(null)}>
          <div className="space-y-2">
            {[...days, null].map((d) => {
              const on = s?.type === 'weekdays' && s.days[pick] === (d?.id ?? null)
              return (
                <button
                  key={d?.id ?? 'rest'}
                  type="button"
                  aria-pressed={on}
                  onClick={() => {
                    onChange(setWeekday(program, pick, d?.id ?? null))
                    setPick(null)
                  }}
                  className={`press flex h-[60px] w-full items-center gap-3 rounded-[20px] px-4 text-left text-[17px] font-semibold ${
                    on ? 'bg-cocoa text-bg' : 'bg-cream text-cocoa'
                  }`}
                >
                  {!d && <Moon size={17} className="opacity-60" />}
                  <span className="min-w-0 flex-1 truncate">{d?.name ?? 'Ruhetag'}</span>
                  {on && <Check size={18} strokeWidth={2.5} />}
                </button>
              )
            })}
          </div>
        </PremiumSheet>
      )}
    </section>
  )
}

function Seg({ on, onClick, children }: { on: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" role="radio" aria-checked={on} onClick={onClick} className={segBtn(on)}>
      {children}
    </button>
  )
}
