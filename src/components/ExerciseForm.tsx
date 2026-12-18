import { useState, type Dispatch, type ReactNode, type SetStateAction } from 'react'
import { ChevronDown, Sparkles, TriangleAlert } from 'lucide-react'
import type { ExerciseInput } from '../hooks/useExercises'
import { suggestMuscles } from '../lib/ai'
import { useAiGate } from '../hooks/usePremium'
import { PlusBadge } from './premium/PlusBadge'
import {
  addLadderStep,
  editLadderStep,
  generateLadder,
  ladderFromWeights,
  ladderText,
  splitLadder,
  withAddons,
} from '../lib/weights'
import { MUSCLE_GROUPS, type MuscleGroup } from '../types'
import { errText } from '../lib/errorText'

export const EMPTY_EXERCISE: ExerciseInput = {
  name: '',
  muscle_group: 'Brust',
  notes: null,
  target_rep_min: 8,
  target_rep_max: 12,
  increment: 2.5,
  unilateral: false,
  weight_steps: null,
  secondary_muscles: [],
}

/** Formular-Werte aus einer bestehenden Übung. */
export function exerciseToInput(ex: {
  name: string
  muscle_group: MuscleGroup
  notes: string | null
  target_rep_min: number
  target_rep_max: number
  increment: number
  unilateral: boolean
  weight_steps: string | null
  secondary_muscles?: MuscleGroup[] | null
}): ExerciseInput {
  return {
    name: ex.name,
    muscle_group: ex.muscle_group,
    notes: ex.notes,
    target_rep_min: ex.target_rep_min,
    target_rep_max: ex.target_rep_max,
    increment: ex.increment,
    unilateral: ex.unilateral,
    weight_steps: ex.weight_steps,
    secondary_muscles: ex.secondary_muscles ?? [],
  }
}

/** Ungültige/leere Zahlenfelder absichern (DB verlangt min>0, max>=min, increment>0). */
export function cleanExerciseInput(form: ExerciseInput): ExerciseInput {
  const repMin = Math.max(1, Math.round(form.target_rep_min) || 1)
  const repMax = Math.max(repMin, Math.round(form.target_rep_max) || repMin)
  const increment = form.increment > 0 ? form.increment : 2.5
  return { ...form, target_rep_min: repMin, target_rep_max: repMax, increment }
}

const REP_PRESETS: { label: string; sub: string; min: number; max: number }[] = [
  { label: 'Kraft', sub: '4–8', min: 4, max: 8 },
  { label: 'Aufbau', sub: '8–12', min: 8, max: 12 },
  { label: 'Ausdauer', sub: '12–15', min: 12, max: 15 },
]
const STEP_PRESETS = [1, 2.5, 5]

const num = (v: string) => {
  const n = parseFloat(v.replace(',', '.'))
  return Number.isFinite(n) ? n : NaN
}
const fmt = (n: number) => n.toLocaleString('de-DE', { maximumFractionDigits: 2 })

/** Gleichmäßige Stufen? Dann Start/Abstand/Ende, sonst null (Liste frei bearbeiten). */
function evenLadder(ladder: number[]): { start: number; step: number; max: number } | null {
  if (ladder.length < 2) return null
  const step = Math.round((ladder[1] - ladder[0]) * 100) / 100
  const even = ladder.every((v, i) => i === 0 || Math.abs(v - ladder[i - 1] - step) < 0.01)
  return even ? { start: ladder[0], step, max: ladder[ladder.length - 1] } : null
}

/**
 * Felder einer Übung – in einfachen Schritten: Name & Muskel, Ziel-Wiederholungen,
 * wie das Gewicht an der Maschine verstellt wird, einseitig, Geräte-Notiz.
 */
export function ExerciseForm({
  form,
  setForm,
  aiOn,
  autoFocus = false,
  usedWeights,
}: {
  form: ExerciseInput
  setForm: Dispatch<SetStateAction<ExerciseInput>>
  aiOn: boolean
  autoFocus?: boolean
  /** bisher genutzte Gewichte (Vorschlag, falls die Maschinen-Stufen fehlen) */
  usedWeights?: number[]
}) {
  const gate = useAiGate()
  const [suggesting, setSuggesting] = useState(false)
  const [suggestErr, setSuggestErr] = useState<string | null>(null)
  const [moreMuscles, setMoreMuscles] = useState(form.secondary_muscles.length > 0)

  const preset = REP_PRESETS.find((p) => p.min === form.target_rep_min && p.max === form.target_rep_max)
  const [customReps, setCustomReps] = useState(!preset)

  function update(patch: Partial<ExerciseInput>) {
    setForm((f) => ({ ...f, ...patch }))
  }

  function toggleSecondary(g: MuscleGroup) {
    setForm((f) => ({
      ...f,
      secondary_muscles: f.secondary_muscles.includes(g)
        ? f.secondary_muscles.filter((m) => m !== g)
        : [...f.secondary_muscles, g],
    }))
  }

  async function aiSuggestMuscles() {
    if (!form.name.trim() || !gate.requirePlus()) return
    setSuggesting(true)
    setSuggestErr(null)
    try {
      const s = await suggestMuscles(form.name.trim())
      setForm((f) => ({ ...f, muscle_group: s.primary, secondary_muscles: s.secondary.filter((m) => m !== s.primary) }))
      if (s.secondary.length) setMoreMuscles(true)
    } catch (err) {
      setSuggestErr(errText(err, 'KI-Fehler'))
    } finally {
      setSuggesting(false)
    }
  }

  return (
    <div className="space-y-5">
      {/* 1. Übung */}
      <Block title="Übung">
        <input
          className="input"
          placeholder="Name, z. B. Brustpresse"
          value={form.name}
          autoFocus={autoFocus}
          onChange={(e) => update({ name: e.target.value })}
        />
        <div className="flex items-center justify-between pt-1">
          <span className="text-sm text-cocoa-light">Welcher Muskel?</span>
          {aiOn && (
            <button
              type="button"
              onClick={aiSuggestMuscles}
              disabled={suggesting || !form.name.trim()}
              className="flex items-center gap-1 text-xs font-semibold text-brand disabled:opacity-40"
            >
              {suggesting ? (
                '… erkenne'
              ) : (
                <>
                  <Sparkles size={14} /> Erkennen
                  {gate.locked && <PlusBadge />}
                </>
              )}
            </button>
          )}
        </div>
        <Chips
          items={MUSCLE_GROUPS}
          isOn={(g) => g === form.muscle_group}
          onPick={(g) => update({ muscle_group: g, secondary_muscles: form.secondary_muscles.filter((m) => m !== g) })}
        />
        {suggestErr && (
          <p className="flex items-center gap-1 text-xs text-gold">
            <TriangleAlert size={14} className="shrink-0" /> {suggestErr}
          </p>
        )}
        <Disclosure
          open={moreMuscles}
          onToggle={() => setMoreMuscles((v) => !v)}
          label={
            form.secondary_muscles.length
              ? `Hilft auch: ${form.secondary_muscles.join(', ')}`
              : 'Hilft noch anderen Muskeln? (optional)'
          }
        >
          <Chips
            items={MUSCLE_GROUPS.filter((g) => g !== form.muscle_group)}
            isOn={(g) => form.secondary_muscles.includes(g)}
            onPick={toggleSecondary}
            small
          />
        </Disclosure>
      </Block>

      {/* 2. Wiederholungen */}
      <Block title="Ziel-Wiederholungen">
        <div className="grid grid-cols-2 gap-1.5">
          {REP_PRESETS.map((p) => {
            const on = !customReps && preset === p
            return (
              <Seg
                key={p.label}
                on={on}
                onClick={() => {
                  setCustomReps(false)
                  update({ target_rep_min: p.min, target_rep_max: p.max })
                }}
                label={p.label}
                sub={p.sub}
              />
            )
          })}
          <Seg
            on={customReps}
            onClick={() => setCustomReps(true)}
            label="Eigene"
            sub={`${form.target_rep_min}–${form.target_rep_max}`}
          />
        </div>
        {customReps && (
          <div className="flex items-center gap-2">
            <NumField label="von" value={form.target_rep_min} onChange={(v) => update({ target_rep_min: v })} integer />
            <span className="pt-5 text-cocoa-muted">–</span>
            <NumField label="bis" value={form.target_rep_max} onChange={(v) => update({ target_rep_max: v })} integer />
            <span className="pt-5 text-sm text-cocoa-light">Wdh.</span>
          </div>
        )}
        <p className="text-xs text-cocoa-muted">Schaffst du oben im Bereich, schlägt die App mehr Gewicht vor.</p>
      </Block>

      {/* 3. Gewicht */}
      <Block title="Gewicht verstellen">
        <WeightStepsFields form={form} setForm={update} usedWeights={usedWeights} />
      </Block>

      {/* 4. Sonstiges */}
      <Block title="Mehr">
        <button
          type="button"
          onClick={() => update({ unilateral: !form.unilateral })}
          className="flex w-full items-center justify-between gap-3 text-left"
        >
          <span>
            <span className="block text-[15px] font-medium text-cocoa">Einseitig</span>
            <span className="block text-xs text-cocoa-muted">Links und rechts getrennt eintragen</span>
          </span>
          <span
            className={`relative h-7 w-12 shrink-0 rounded-full transition ${form.unilateral ? 'bg-brand' : 'bg-sand-dark'}`}
          >
            <span
              className={`absolute top-0.5 h-6 w-6 rounded-full bg-white transition-all ${
                form.unilateral ? 'left-[22px]' : 'left-0.5'
              }`}
            />
          </span>
        </button>
        <input
          className="input"
          placeholder="Geräte-Einstellung, z. B. Sitz 4, Lehne 2"
          value={form.notes ?? ''}
          onChange={(e) => update({ notes: e.target.value || null })}
        />
      </Block>
    </div>
  )
}

/**
 * Wie das Gewicht verstellt wird: freie Gewichte (Schrittweite) oder Maschine mit festen Stufen
 * (Stufenleiter + Zusatzgewichte). Eigenständig, damit es auch im laufenden Training (Drei-Punkte-Menü)
 * angepasst werden kann.
 */
export function WeightStepsFields({
  form,
  setForm,
  usedWeights = [],
}: {
  form: Pick<ExerciseInput, 'increment' | 'weight_steps'>
  setForm: (patch: Partial<ExerciseInput>) => void
  /** bisher genutzte Gewichte dieser Übung – Vorschlag, wenn die Stufen fehlen */
  usedWeights?: number[]
}) {
  const current = splitLadder(form.weight_steps)
  const ladder = current.base
  const [mode, setMode] = useState<'even' | 'steps'>(ladder.length ? 'steps' : 'even')
  // zuletzt gültige Stufen: „Freie Gewichte“ antippen und zurück zu „Maschine“ verliert nichts
  const [kept, setKept] = useState<string | null>(form.weight_steps)
  const initial = evenLadder(ladder)
  const [gen, setGen] = useState({
    start: initial ? fmt(initial.start) : ladder.length ? fmt(ladder[0]) : '',
    step: initial ? fmt(initial.step) : '',
    max: initial ? fmt(initial.max) : ladder.length ? fmt(ladder[ladder.length - 1]) : '',
  })
  const [customStep, setCustomStep] = useState(!STEP_PRESETS.includes(form.increment))
  const update = setForm
  const fromHistory = ladder.length ? [] : ladderFromWeights(usedWeights)

  function setSteps(text: string | null) {
    if (text) setKept(text)
    update({ weight_steps: text })
  }

  function updateGen(next: typeof gen) {
    setGen(next)
    const steps = generateLadder(num(next.start), [num(next.step)], num(next.max))
    // halb getippte Werte (Feld gerade leer, „1“ statt „120“) löschen die Stufen nicht
    if (steps.length < 2) return
    setSteps(ladderText(steps, (form.weight_steps ? current : splitLadder(kept)).addons))
  }

  return (
    <>
      <div className="grid grid-cols-2 gap-1.5">
        <Seg
          on={mode === 'even'}
          onClick={() => {
            setMode('even')
            if (form.weight_steps) setKept(form.weight_steps)
            update({ weight_steps: null })
          }}
          label="Freie Gewichte"
          sub="Hanteln, Scheiben"
        />
        <Seg
          on={mode === 'steps'}
          onClick={() => {
            setMode('steps')
            if (form.weight_steps) return
            if (kept) update({ weight_steps: kept })
            else if (gen.start && gen.step && gen.max) updateGen(gen)
          }}
          label="Maschine"
          sub="feste Stufen"
        />
      </div>

      {mode === 'even' ? (
        <>
          <span className="block pt-1 text-sm text-cocoa-light">Um wie viel kg steigerst du?</span>
          <div className="grid grid-cols-4 gap-1.5">
            {STEP_PRESETS.map((s) => (
              <Seg
                key={s}
                on={!customStep && form.increment === s}
                onClick={() => {
                  setCustomStep(false)
                  update({ increment: s })
                }}
                label={`${fmt(s)} kg`}
              />
            ))}
            <Seg on={customStep} onClick={() => setCustomStep(true)} label="Andere" />
          </div>
          {customStep && (
            <NumField label="kg pro Schritt" value={form.increment} onChange={(v) => update({ increment: v })} />
          )}
        </>
      ) : (
        <>
          <span className="block pt-1 text-sm text-cocoa-light">Wie sind die Stufen an der Maschine?</span>
          <div className="flex items-end gap-2">
            <TextNum label="leichteste" value={gen.start} onChange={(v) => updateGen({ ...gen, start: v })} />
            <TextNum label="Abstand" value={gen.step} onChange={(v) => updateGen({ ...gen, step: v })} />
            <TextNum label="schwerste" value={gen.max} onChange={(v) => updateGen({ ...gen, max: v })} />
          </div>
          {fromHistory.length > 0 && (
            <button
              type="button"
              onClick={() => setSteps(ladderText(fromHistory, splitLadder(kept).addons))}
              className="w-full rounded-2xl bg-sand px-3 py-2.5 text-left text-sm transition active:scale-[0.98]"
            >
              <span className="block font-semibold text-cocoa">Aus deinen Sätzen übernehmen</span>
              <span className="tabular block truncate text-xs text-cocoa-muted">
                {fromHistory.map(fmt).join(' · ')} kg
              </span>
            </button>
          )}
          <LadderEditor ladder={ladder} onChange={(l) => setSteps(ladderText(l, current.addons))} />
          {ladder.length > 0 && (
            <AddonPicker base={ladder} addons={current.addons} onChange={(a) => setSteps(ladderText(ladder, a))} />
          )}
        </>
      )}
    </>
  )
}

function Block({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-2">
      <h3 className="px-1 text-xs font-semibold uppercase tracking-wide text-cocoa-muted">{title}</h3>
      <div className="space-y-2 rounded-2xl bg-sand-light p-3 dark:bg-sand/60">{children}</div>
    </section>
  )
}

function Seg({ on, onClick, label, sub }: { on: boolean; onClick: () => void; label: string; sub?: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={on}
      className={`min-w-0 rounded-2xl px-2 py-2.5 text-center transition active:scale-95 ${
        on ? 'bg-cocoa text-bg' : 'bg-sand text-cocoa'
      }`}
    >
      <span className="block truncate text-sm font-semibold">{label}</span>
      {sub && <span className={`block truncate text-[11px] ${on ? 'opacity-60' : 'text-cocoa-muted'}`}>{sub}</span>}
    </button>
  )
}

function Chips<T extends string>({
  items,
  isOn,
  onPick,
  small = false,
}: {
  items: readonly T[]
  isOn: (v: T) => boolean
  onPick: (v: T) => void
  small?: boolean
}) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {items.map((g) => {
        const on = isOn(g)
        return (
          <button
            key={g}
            type="button"
            aria-pressed={on}
            onClick={() => onPick(g)}
            className={`rounded-[10px] font-medium transition active:scale-95 ${small ? 'h-8 px-3 text-xs' : 'h-9 px-3.5 text-sm'} ${
              on ? 'bg-cocoa text-bg' : 'bg-sand text-cocoa-light'
            }`}
          >
            {g}
          </button>
        )
      })}
    </div>
  )
}

function Disclosure({
  open,
  onToggle,
  label,
  children,
}: {
  open: boolean
  onToggle: () => void
  label: string
  children: ReactNode
}) {
  return (
    <div className="pt-1">
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={open}
        className="flex w-full items-center justify-between gap-2 text-left text-sm text-cocoa-light"
      >
        <span className="min-w-0 truncate">{label}</span>
        <ChevronDown size={16} className={`shrink-0 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && <div className="anim-fade pt-2">{children}</div>}
    </div>
  )
}

function NumField({
  label,
  value,
  onChange,
  integer = false,
}: {
  label: string
  value: number
  onChange: (v: number) => void
  integer?: boolean
}) {
  return (
    <label className="block flex-1">
      <span className="mb-1 block text-[11px] text-cocoa-muted">{label}</span>
      <input
        type="number"
        inputMode={integer ? 'numeric' : 'decimal'}
        className="input text-center"
        value={Number.isFinite(value) ? value : ''}
        onFocus={(e) => e.currentTarget.select()}
        onChange={(e) => onChange(Number(e.target.value))}
      />
    </label>
  )
}

function TextNum({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  return (
    <label className="block min-w-0 flex-1">
      <span className="mb-1 block text-[11px] text-cocoa-muted">{label} (kg)</span>
      <input
        className="input text-center"
        inputMode="decimal"
        value={value}
        onFocus={(e) => e.currentTarget.select()}
        onChange={(e) => onChange(e.target.value)}
      />
    </label>
  )
}

/**
 * Stufen der Maschine: Vorschau aller Werte, jede Stufe antippbar zum Korrigieren
 * (unregelmäßiger Sprung → folgende Stufen verschieben sich mit), Stufen ergänzen/entfernen.
 */
function LadderEditor({ ladder, onChange }: { ladder: number[]; onChange: (l: number[]) => void }) {
  const [sel, setSel] = useState<number | 'new' | null>(null)
  const [val, setVal] = useState('')
  const [shift, setShift] = useState(true)

  function open(i: number | 'new') {
    setSel(i)
    setVal(i === 'new' ? '' : fmt(ladder[i]))
  }
  function apply() {
    // neue Stufen auch mehrere auf einmal („5 9 14 18“) – praktisch bei ungleichmäßigen Maschinen
    if (sel === 'new') onChange(splitLadder(val).base.reduce((l, v) => addLadderStep(l, v), ladder))
    else if (sel != null) onChange(editLadderStep(ladder, sel, num(val), shift))
    setSel(null)
  }

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-1">
        {ladder.map((v, i) => (
          <button
            key={`${i}-${v}`}
            type="button"
            onClick={() => open(i)}
            className={`tabular rounded-lg px-2 py-1 text-xs font-semibold transition active:scale-95 ${
              sel === i ? 'bg-cocoa text-bg' : 'bg-sand text-cocoa'
            }`}
          >
            {fmt(v)}
          </button>
        ))}
        <button
          type="button"
          onClick={() => open('new')}
          className={`rounded-lg px-2 py-1 text-xs font-semibold ${sel === 'new' ? 'bg-cocoa text-bg' : 'text-brand'}`}
        >
          + Stufe
        </button>
      </div>

      {sel != null ? (
        <div className="anim-fade space-y-2 rounded-xl bg-sand p-2.5">
          <div className="flex items-center gap-2">
            <input
              autoFocus
              className="input flex-1 text-center"
              inputMode="decimal"
              placeholder={sel === 'new' ? 'kg, z. B. 5 9 14' : 'kg'}
              value={val}
              onChange={(e) => setVal(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && apply()}
            />
            <button type="button" className="btn-primary px-4 py-2 text-sm" onClick={apply}>
              OK
            </button>
            {sel !== 'new' && (
              <button
                type="button"
                className="rounded-xl px-2 py-2 text-sm font-semibold text-cocoa-muted"
                onClick={() => {
                  onChange(ladder.filter((_, i) => i !== sel))
                  setSel(null)
                }}
              >
                Entfernen
              </button>
            )}
          </div>
          {sel !== 'new' && sel < ladder.length - 1 && (
            <label className="flex items-center gap-2 text-xs text-cocoa-light">
              <input
                type="checkbox"
                checked={shift}
                onChange={(e) => setShift(e.target.checked)}
                className="accent-brand"
              />
              Folgende Stufen um den gleichen Wert mitverschieben
            </label>
          )}
        </div>
      ) : (
        <p className="text-[11px] text-cocoa-muted">
          {ladder.length
            ? `${ladder.length} Stufen · Stimmt eine nicht? Antippen und korrigieren.`
            : 'Noch keine Stufen – oben eintragen oder mit „+ Stufe“, auch mehrere auf einmal (5 9 14).'}
        </p>
      )}
    </div>
  )
}

const ADDON_PRESETS = [1.25, 2.5, 5, 7.5]

/**
 * Zusatzgewichte: Viele Maschinen haben ein kleines Zusatzgewicht (z. B. 2,5 / 5 / 7,5 kg), das man auf
 * jede Stufe legen kann. Der Nutzer wählt, was seine Maschine hat – +/− springt dann auch auf diese Zwischenwerte.
 */
function AddonPicker({
  base,
  addons,
  onChange,
}: {
  base: number[]
  addons: number[]
  onChange: (a: number[]) => void
}) {
  const [custom, setCustom] = useState('')
  const options = [...new Set([...ADDON_PRESETS, ...addons])].sort((a, b) => a - b)
  const toggle = (v: number) =>
    onChange(addons.includes(v) ? addons.filter((x) => x !== v) : [...addons, v].sort((a, b) => a - b))
  const total = withAddons(base, addons).length

  return (
    <div className="space-y-2 border-t border-sand-dark/40 pt-3">
      <span className="block text-sm text-cocoa-light">Zusatzgewicht zum Draufstecken?</span>
      <div className="flex flex-wrap gap-1.5">
        <button
          type="button"
          aria-pressed={addons.length === 0}
          onClick={() => onChange([])}
          className={`rounded-[10px] px-3 py-1.5 text-sm font-medium ${
            addons.length === 0 ? 'bg-cocoa text-bg' : 'bg-sand text-cocoa-light'
          }`}
        >
          Keins
        </button>
        {options.map((v) => (
          <button
            key={v}
            type="button"
            aria-pressed={addons.includes(v)}
            onClick={() => toggle(v)}
            className={`tabular rounded-[10px] px-3 py-1.5 text-sm font-medium ${
              addons.includes(v) ? 'bg-cocoa text-bg' : 'bg-sand text-cocoa-light'
            }`}
          >
            +{fmt(v)} kg
          </button>
        ))}
        <input
          className="input w-20 py-1 text-center text-sm"
          inputMode="decimal"
          placeholder="+ kg"
          value={custom}
          onChange={(e) => setCustom(e.target.value)}
          onKeyDown={(e) => {
            if (e.key !== 'Enter') return
            const v = num(custom)
            if (v > 0 && !addons.includes(v)) onChange([...addons, v].sort((a, b) => a - b))
            setCustom('')
          }}
          onBlur={() => {
            const v = num(custom)
            if (v > 0 && !addons.includes(v)) onChange([...addons, v].sort((a, b) => a - b))
            setCustom('')
          }}
          aria-label="Eigenes Zusatzgewicht in kg"
        />
      </div>
      {addons.length > 0 && base.length > 0 && (
        <p className="text-[11px] text-cocoa-muted">
          Je ein Zusatzgewicht pro Stufe · {total} wählbare Gewichte, z. B.{' '}
          {withAddons(base, addons)
            .slice(0, 6)
            .map((v) => fmt(v))
            .join(' · ')}
          …
        </p>
      )}
    </div>
  )
}
