// Bausteine für „Essen eintragen“ (F2): Mahlzeit-Umschalter, Suchfeld, große Wege-Kacheln, kompakte
// „Mehr“-Kacheln, Mengenwahl mit −/+ und Nährwert-Vorschau als dunkle Kachel mit Tacho.
// Die Abläufe selbst (Speichern, KI, Barcode …) stehen in pages/Nutrition.tsx.

import { useEffect, useState, type FormEvent, type ReactNode } from 'react'
import { ArrowRight, Lock, Minus, Plus, Search, X } from 'lucide-react'
import { BigNum, Gauge, Label } from '../ui/f2'
import { MacroTrio } from './MacroTrio'
import { NutrientExtras } from './NutrientExtras'
import { stepAmount } from './portion'
import { haptic } from '../../lib/native'
import { fmtInt } from '../../lib/nutritionHome'
import { MEALS, MEAL_LABEL, type Meal } from '../../types'

/** Mahlzeit wählen (Frühstück · Mittag · Abend · Snack) – aktiver Teil gleitet als dunkles Rechteck. */
export function MealSwitch({ value, onChange }: { value: Meal; onChange: (m: Meal) => void }) {
  const idx = Math.max(0, MEALS.indexOf(value))
  return (
    <div role="radiogroup" aria-label="Mahlzeit" className="relative grid grid-cols-4 rounded-[14px] bg-cream p-1">
      <span
        aria-hidden
        className="absolute inset-y-1 left-1 rounded-[12px] bg-cocoa transition-transform duration-[400ms] ease-[cubic-bezier(0.3,1.2,0.4,1)]"
        style={{ width: 'calc((100% - 8px) / 4)', transform: `translateX(${idx * 100}%)` }}
      />
      {MEALS.map((m, i) => (
        <button
          key={m}
          type="button"
          role="radio"
          aria-checked={i === idx}
          onClick={() => {
            if (i === idx) return
            void haptic()
            onChange(m)
          }}
          className={`relative h-9 truncate px-1 text-[14px] font-semibold transition-colors duration-300 ${
            i === idx ? 'text-bg' : 'text-cocoa-light'
          }`}
        >
          {MEAL_LABEL[m]}
        </button>
      ))}
    </div>
  )
}

/** Großes Suchfeld (Kapsel). Mit Text: runder Knopf zum Suchen in der Datenbank und ein ×. */
export function FoodSearchField({
  value,
  onChange,
  onSubmit,
  busy = false,
  autoFocus = false,
  placeholder = 'Lebensmittel suchen',
}: {
  value: string
  onChange: (v: string) => void
  onSubmit: () => void
  busy?: boolean
  autoFocus?: boolean
  placeholder?: string
}) {
  const has = value.trim().length > 0
  return (
    <form
      role="search"
      className="relative"
      onSubmit={(e: FormEvent) => {
        e.preventDefault()
        if (has) onSubmit()
      }}
    >
      <Search
        size={19}
        className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-cocoa-muted"
        aria-hidden
      />
      <input
        className="h-[54px] w-full rounded-full bg-cream pl-12 pr-[6.25rem] text-[16px] text-cocoa outline-none ring-0 transition placeholder:text-cocoa-muted focus:ring-2 focus:ring-brand [&::-webkit-search-cancel-button]:appearance-none"
        type="search"
        enterKeyHint="search"
        autoComplete="off"
        autoFocus={autoFocus}
        aria-label="Lebensmittel suchen"
        placeholder={placeholder}
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
      {has && (
        <div className="absolute right-1.5 top-1/2 flex -translate-y-1/2 items-center gap-1">
          <button
            type="button"
            className="grid h-10 w-10 place-items-center rounded-full text-cocoa-muted transition active:scale-90"
            onClick={() => onChange('')}
            aria-label="Suche leeren"
          >
            <X size={18} />
          </button>
          <button
            type="submit"
            disabled={busy}
            className="grid h-[42px] w-[42px] place-items-center rounded-full bg-cocoa text-bg transition active:scale-90 disabled:opacity-60"
            aria-label="In der Datenbank suchen"
          >
            <ArrowRight size={19} strokeWidth={2.4} />
          </button>
        </div>
      )}
    </form>
  )
}

/**
 * Großer Weg zum Eintragen (Foto, Barcode, Sprechen …) als Kachel in einer Reihe.
 * `dark` = die eine dunkle Kachel (Hauptweg), `locked` = nur mit Buddy Plus (Schloss).
 */
export function AddTile({
  icon,
  label,
  onClick,
  dark = false,
  locked = false,
}: {
  icon: ReactNode
  label: string
  onClick: () => void
  dark?: boolean
  locked?: boolean
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={locked ? `${label} (Buddy Plus)` : label}
      className={`press relative flex h-[88px] min-w-0 flex-1 flex-col items-center justify-center gap-2 rounded-[22px] ${
        dark ? 'ink bg-cocoa text-bg dark:text-cocoa' : 'bg-cream text-cocoa'
      }`}
    >
      <span
        className={`grid h-10 w-10 place-items-center rounded-full ${
          dark ? 'bg-bg/[0.14] dark:bg-white/10' : 'bg-sand'
        }`}
      >
        {icon}
      </span>
      <span className="max-w-full truncate px-1 text-[13px] font-semibold">{label}</span>
      {locked && <Lock size={12} aria-hidden className="absolute right-3 top-3 opacity-50" />}
    </button>
  )
}

/** Seltenerer Weg als kompakte Kachel (zwei nebeneinander). */
export function MoreTile({
  icon,
  label,
  onClick,
  locked = false,
}: {
  icon: ReactNode
  label: string
  onClick: () => void
  locked?: boolean
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={locked ? `${label} (Buddy Plus)` : label}
      className="press flex h-14 min-w-0 items-center gap-2.5 rounded-[18px] bg-cream pl-2.5 pr-3 text-left text-cocoa"
    >
      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-[12px] bg-sand">{icon}</span>
      <span className="min-w-0 flex-1 truncate text-[14px] font-semibold">{label}</span>
      {locked && <Lock size={13} aria-hidden className="shrink-0 text-cocoa-muted" />}
    </button>
  )
}

const fmtAmount = (v: number) => v.toLocaleString('de-DE', { maximumFractionDigits: 2 })

/**
 * Mengenwahl (weiße Karte): große Zahl zum Eintippen, runde −/+ Knöpfe (Schritt passt sich der Menge an)
 * und Schnellwahlen darunter. `portions` = Portionen (½, 1, 1½ …) statt Gramm.
 */
export function AmountPicker({
  value,
  onChange,
  unit,
  presets,
  last,
  isDrink = false,
  portions = false,
  title = 'Menge',
  lastLabel = 'Wie zuletzt',
}: {
  value: number
  onChange: (v: number) => void
  /** „g“, „ml“ oder „Portion(en)“ */
  unit: string
  presets: number[]
  /** Menge vom letzten Mal (Antippen übernimmt sie) */
  last?: number | null
  isDrink?: boolean
  portions?: boolean
  title?: string
  /** Beschriftung für `last` (z. B. „Wie vorher“ beim Bearbeiten) */
  lastLabel?: string
}) {
  const [text, setText] = useState(fmtAmount(value))
  const [focus, setFocus] = useState(false)
  useEffect(() => {
    if (!focus) setText(fmtAmount(value))
  }, [value, focus])

  function commit(raw: string) {
    const n = parseFloat(raw.replace(',', '.'))
    const v = Number.isFinite(n) && n >= 0 ? (portions ? Math.round(n * 100) / 100 : Math.round(n)) : value
    onChange(v)
    setText(fmtAmount(v))
  }
  function step(dir: 1 | -1) {
    void haptic()
    const base = parseFloat(text.replace(',', '.'))
    const cur = Number.isFinite(base) ? base : value
    const next = portions ? Math.max(0.5, Math.round((cur + dir * 0.5) * 2) / 2) : stepAmount(cur, dir, isDrink)
    onChange(next)
    setText(fmtAmount(next))
  }
  const round =
    'grid h-14 w-14 shrink-0 place-items-center rounded-full bg-sand text-cocoa transition active:scale-90 disabled:opacity-40'

  return (
    <section className="card space-y-3">
      <div className="flex min-h-[20px] items-baseline justify-between gap-2">
        <Label>{title}</Label>
        {last != null && last !== value && (
          <button
            type="button"
            className="tabular -my-2 h-8 text-xs font-semibold text-cocoa-light active:text-cocoa"
            onClick={() => onChange(last)}
          >
            {lastLabel} · {fmtAmount(last)} {portions ? '×' : unit}
          </button>
        )}
      </div>
      <div className="flex items-center gap-2.5">
        <button
          type="button"
          className={round}
          onClick={() => step(-1)}
          disabled={portions ? value <= 0.5 : value <= 0}
          aria-label={`${title} verringern`}
        >
          <Minus size={20} strokeWidth={2.5} />
        </button>
        <label className="flex h-16 min-w-0 flex-1 cursor-text items-baseline justify-center gap-1.5 rounded-[18px] bg-sand-light px-3 pt-3 ring-brand transition focus-within:ring-2 dark:bg-sand/60">
          <input
            type="text"
            inputMode={portions ? 'decimal' : 'numeric'}
            aria-label={`${title} (${unit})`}
            className="tabular min-w-0 bg-transparent text-right text-[34px] font-bold leading-none tracking-[-0.035em] text-cocoa outline-none"
            style={{ width: `${Math.max(2, text.length) + 0.4}ch` }}
            value={text}
            onFocus={(e) => {
              setFocus(true)
              e.currentTarget.select()
            }}
            onBlur={(e) => {
              setFocus(false)
              commit(e.target.value)
            }}
            onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
            onChange={(e) => setText(e.target.value)}
          />
          <span className="shrink-0 text-[15px] font-semibold text-cocoa-muted">{unit}</span>
        </label>
        <button type="button" className={round} onClick={() => step(1)} aria-label={`${title} erhöhen`}>
          <Plus size={20} strokeWidth={2.5} />
        </button>
      </div>
      <div className="-mx-4 flex gap-1.5 overflow-x-auto px-4 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {presets.map((g) => {
          const on = value === g
          return (
            <button
              key={g}
              type="button"
              onClick={() => {
                void haptic()
                onChange(g)
              }}
              aria-pressed={on}
              className={`tabular h-10 shrink-0 rounded-[10px] px-3.5 text-sm font-semibold transition-colors active:scale-95 ${
                on ? 'bg-cocoa text-bg' : 'bg-sand text-cocoa-light'
              }`}
            >
              {portions ? `${fmtAmount(g)}×` : `${g} ${unit}`}
            </button>
          )
        })}
      </div>
    </section>
  )
}

export interface PreviewValues {
  kcal: number
  protein: number
  carbs: number
  fat: number
  fiber: number
  sugar: number
  sat_fat: number
  salt: number
}

/**
 * Nährwert-Vorschau als dunkle Kachel: große kcal-Zahl, mit Tagesziel ein Tacho (blass = schon gegessen,
 * Akzent = diese Portion) und darunter Eiweiß/Kohlenhydrate/Fett als Füllstände.
 */
export function NutritionPreview({
  values,
  day,
  title = 'Diese Portion',
}: {
  values: PreviewValues
  /** Tagesziel und bisher gegessen (ohne diesen Eintrag) – ohne Ziel kein Tacho */
  day?: { target: number; eaten: number } | null
  title?: string
}) {
  const kcal = Math.round(values.kcal)
  const target = day && day.target > 0 ? day.target : 0
  const after = target ? day!.eaten + kcal : 0
  const over = target > 0 && after > target
  const share = target ? Math.round((kcal / target) * 100) : 0
  return (
    <section className="ink anim-fade space-y-4 rounded-[24px] bg-cocoa p-4 text-bg dark:text-cocoa">
      <div className="flex items-center gap-3">
        <div className="min-w-0 flex-1">
          <p className="text-[12px] font-semibold uppercase tracking-[0.06em] text-bg/60 dark:text-cocoa-light">
            {title}
          </p>
          <BigNum value={fmtInt(kcal)} unit="kcal" size="xl" className="mt-1.5" />
          {target > 0 && (
            <p className={`tabular mt-2 text-[13px] ${over ? 'text-gold' : 'text-bg/60 dark:text-cocoa-light'}`}>
              {over ? `${fmtInt(after - target)} kcal über deinem Ziel` : `Danach noch ${fmtInt(target - after)} kcal`}
            </p>
          )}
        </div>
        {target > 0 && (
          <div className="shrink-0">
            <Gauge
              pct={after / target}
              basePct={day!.eaten / target}
              width={112}
              stroke={11}
              trackClass="stroke-bg/[0.14] dark:stroke-white/10"
              baseClass="stroke-cocoa-light dark:stroke-cocoa-muted"
              barClass="stroke-brand"
              overClass="stroke-gold"
            >
              <p className="tabular text-[17px] font-bold leading-none tracking-[-0.02em]">{share} %</p>
              <p className="mt-0.5 text-[10px] text-bg/60 dark:text-cocoa-light">vom Tag</p>
            </Gauge>
          </div>
        )}
      </div>
      <MacroTrio protein={values.protein} carbs={values.carbs} fat={values.fat} dark />
      <NutrientExtras values={values} dark />
    </section>
  )
}
