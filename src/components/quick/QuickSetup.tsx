import type { ReactNode } from 'react'
import { Cable, Check, Dumbbell, Flame, PersonStanding, Play, Sparkles, Weight, Zap } from 'lucide-react'
import {
  EQUIPMENT_OPTIONS,
  FOCUS_OPTIONS,
  INTENSITY_OPTIONS,
  QUICK_MINUTES,
  QUICK_PRESETS,
  WARMUP_SECONDS,
  planStructure,
  type QuickConfig,
  type QuickEquipment,
  type QuickPreset,
} from '../../lib/quickWorkout'
import { SectionTitle } from '../food-progress/ui'
import { BigNum, SectionHead } from '../ui/f2'
import { enter } from '../exercises/muscle'

export type QuickSettings = Omit<QuickConfig, 'seed'>

const EQUIP_ICON: Record<QuickEquipment, ReactNode> = {
  none: <PersonStanding size={16} />,
  dumbbell: <Dumbbell size={16} />,
  band: <Cable size={16} />,
  kettlebell: <Weight size={16} />,
}

/** Auswahl-Kachel: aktiv = schwarz (F2-Umschalter), sonst weiß auf grauem Grund. */
function Tile({
  on,
  onClick,
  children,
  className = '',
  label,
}: {
  on: boolean
  onClick: () => void
  children: ReactNode
  className?: string
  label?: string
}) {
  return (
    <button
      type="button"
      aria-pressed={on}
      aria-label={label}
      onClick={onClick}
      className={`min-h-11 rounded-2xl px-2 py-2.5 text-sm font-semibold transition duration-200 active:scale-[0.97] ${
        on ? 'bg-cocoa text-bg' : 'bg-cream text-cocoa'
      } ${className}`}
    >
      {children}
    </button>
  )
}

/** Einstellungen für ein Schnell-Workout + Vorlagen für den Ein-Tipp-Start. */
export function QuickSetup({
  value,
  onChange,
  onCreate,
  onPreset,
  disabled,
}: {
  value: QuickSettings
  onChange: (v: QuickSettings) => void
  onCreate: () => void
  onPreset: (p: QuickPreset) => void
  disabled?: boolean
}) {
  const set = (patch: Partial<QuickSettings>) => onChange({ ...value, ...patch })
  const structure = planStructure({ ...value, seed: 0 })

  function toggleEquipment(id: QuickEquipment) {
    const has = value.equipment.includes(id)
    const next = has ? value.equipment.filter((e) => e !== id) : [...value.equipment, id]
    set({ equipment: next.length ? next : ['none'] })
  }

  const [featured, ...more] = QUICK_PRESETS

  return (
    <div className="space-y-5">
      {/* Hauptkarte: der Klassiker mit einem Tipp, darunter die übrigen Vorlagen als wischbare Reihe */}
      <section className="space-y-3" style={enter(1)}>
        <div className="hero relative overflow-hidden bg-cocoa p-5 text-bg shadow-[0_18px_40px_-20px_rgb(0_0_0/0.5)] dark:bg-sand-light dark:text-cocoa dark:shadow-none">
          <p className="flex items-center gap-1.5 text-[13px] font-medium text-bg/60 dark:text-cocoa-light">
            <Zap size={13} strokeWidth={2.5} className="text-brand" /> Sofort starten
          </p>
          <h2 className="mt-1 text-[30px] font-bold leading-[1.05] tracking-[-0.035em]">{featured.title}</h2>
          <p className="tabular mt-2 text-sm text-bg/60 dark:text-cocoa-light">{featured.subtitle}</p>
          <button
            type="button"
            className="btn-primary mt-4 h-[54px] w-full gap-2 text-base"
            disabled={disabled}
            onClick={() => onPreset(featured)}
          >
            <Play size={17} className="fill-current" />
            Starten
          </button>
        </div>
        <div className="-mx-4 flex gap-2.5 overflow-x-auto px-4 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {more.map((p, i) => (
            <button
              key={p.id}
              type="button"
              disabled={disabled}
              onClick={() => onPreset(p)}
              className="card press anim-rise flex h-[132px] w-[136px] shrink-0 flex-col justify-between text-left disabled:opacity-60"
              style={{ animationDelay: `${i * 50}ms` }}
              aria-label={`${p.title} starten`}
            >
              <span className="flex w-full items-start justify-between gap-2">
                <BigNum value={p.config.minutes} unit="min" size="lg" />
                <Flame size={16} className="mt-1 shrink-0 text-cocoa-muted" />
              </span>
              <span className="min-w-0">
                <span className="block truncate text-[15px] font-semibold">{p.title}</span>
                <span className="block truncate text-xs text-cocoa-light">{p.subtitle.split(' · ')[0]}</span>
              </span>
            </button>
          ))}
        </div>
      </section>

      <SectionHead title="Eigenes Workout" />

      <section style={enter(2)}>
        <SectionTitle>Dauer</SectionTitle>
        <div className="grid grid-cols-5 gap-2">
          {QUICK_MINUTES.map((m) => (
            <Tile key={m} on={value.minutes === m} onClick={() => set({ minutes: m })} label={`${m} Minuten`}>
              <span className="tabular block text-[22px] font-bold leading-none tracking-[-0.03em]">{m}</span>
              <span className="mt-1 block text-[11px] font-medium opacity-60">Min</span>
            </Tile>
          ))}
        </div>
      </section>

      <section style={enter(3)}>
        <SectionTitle>Ausrüstung</SectionTitle>
        <div className="grid grid-cols-2 gap-2">
          {EQUIPMENT_OPTIONS.map((o) => {
            const on = value.equipment.includes(o.id)
            return (
              <Tile
                key={o.id}
                on={on}
                onClick={() => toggleEquipment(o.id)}
                className="flex items-center gap-2 px-3 text-left"
              >
                {EQUIP_ICON[o.id]}
                <span className="min-w-0 flex-1 truncate text-[13px]">{o.label}</span>
                {on && <Check size={14} strokeWidth={3} className="shrink-0" />}
              </Tile>
            )
          })}
        </div>
      </section>

      <section style={enter(4)}>
        <SectionTitle>Fokus</SectionTitle>
        <div className="flex flex-wrap gap-2">
          {FOCUS_OPTIONS.map((o) => (
            <Tile key={o.id} on={value.focus === o.id} onClick={() => set({ focus: o.id })} className="px-3.5">
              {o.label}
            </Tile>
          ))}
        </div>
      </section>

      <section style={enter(5)}>
        <SectionTitle>Intensität</SectionTitle>
        <div className="grid grid-cols-3 gap-2">
          {INTENSITY_OPTIONS.map((o) => (
            <Tile key={o.id} on={value.intensity === o.id} onClick={() => set({ intensity: o.id })}>
              <span className="block">{o.label}</span>
              <span className="tabular mt-0.5 block text-[11px] font-medium opacity-60">
                {o.work}/{o.rest} s
              </span>
            </Tile>
          ))}
        </div>
      </section>

      <div className="space-y-2 pt-1" style={enter(6)}>
        <p className="tabular text-center text-xs text-cocoa-light">
          {structure.stations} Übungen × {structure.rounds} {structure.rounds === 1 ? 'Runde' : 'Runden'} ·{' '}
          {WARMUP_SECONDS} s Aufwärmen
        </p>
        <button
          type="button"
          className="btn-primary h-[54px] w-full gap-2 text-base"
          onClick={onCreate}
          disabled={disabled}
        >
          <Sparkles size={18} />
          Workout erstellen
        </button>
      </div>
    </div>
  )
}
