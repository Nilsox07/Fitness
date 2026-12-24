import { useMemo, useState, type ReactNode } from 'react'
import { Check, ChevronRight, Loader2, Plus, Sparkles, Wand2, X } from 'lucide-react'
import { useExercises } from '../../hooks/useExercises'
import { useAiGate } from '../../hooks/usePremium'
import { usePlanBuilder } from '../../hooks/usePlanBuilder'
import { usePlans } from '../../hooks/usePlans'
import { usePrograms } from '../../hooks/usePrograms'
import { errText } from '../../lib/errorText'
import {
  splitDays,
  splitsFor,
  startSchedule,
  weekPattern,
  type DraftDay,
  type SplitId,
  type SplitOption,
} from '../../lib/newPlan'
import { LEGACY_PROGRAM_NAME, newProgramId, prefillWeekdays, spreadOnWeekdays } from '../../lib/programs'
import { useLibrary } from '../library/useLibrary'
import { openPlanWizard } from '../onboarding/Onboarding'
import { PlusBadge } from '../premium/PlusBadge'
import { SEG_TRACK, segBtn } from '../profile/ui'
import { Label, SectionHead } from '../ui/f2'
import { WeekTiles } from './WeekPlan'
import { enter } from '../exercises/muscle'
import { Sheet } from '../workout/Sheet'
import { AiPlanGeneratorBody } from './AiPlanGenerator'
import { DayPickSheet, exerciseNames } from './DayPickSheet'

/** n gut verteilte Trainingstage in der Woche. */
const spreadDays = (n: number) => prefillWeekdays(['x'], { x: n }, n).map(Boolean)

/**
 * Neuer Plan auf einer Seite: Wochenzahl antippen, Aufteilung antippen, anlegen. Die Trainingstage samt
 * Übungen stehen gleich darunter und lassen sich vorher tauschen, entfernen oder ergänzen.
 */
export function NewPlan({ onDone }: { onDone: () => void }) {
  const { data: plans } = usePlans()
  const { data: exercises } = useExercises()
  const programs = usePrograms()
  const builder = usePlanBuilder()
  const library = useLibrary()
  const gate = useAiGate()
  const [perWeek, setPerWeek] = useState(3)
  const [choice, setChoice] = useState<SplitId | 'own'>(() => splitsFor(3)[0].id)
  /** Aufteilung selbst angetippt? Sonst folgt sie der Empfehlung zur Wochenzahl */
  const [picked, setPicked] = useState(false)
  /** null = unverändert aus der Aufteilung */
  const [edited, setEdited] = useState<DraftDay[] | null>(null)
  const [pick, setPick] = useState<null | 'add' | string>(null)
  /** feste Wochentage (Mo–So, true = Training); null = flexibel */
  const [fixed, setFixed] = useState<boolean[] | null>(null)
  const [aiOpen, setAiOpen] = useState(false)
  const [saving, setSaving] = useState(false)
  const [err, setErr] = useState<string | null>(null)

  const exById = useMemo(() => new Map((exercises ?? []).map((e) => [e.id, e])), [exercises])
  const splits = splitsFor(perWeek)
  const split = splits.find((s) => s.id === choice)
  const days = edited ?? (split ? splitDays(split, plans ?? []) : [])
  const needsLibrary = days.some((d) => d.from.kind === 'template')
  const ready = builder.ready && programs.ready && (!needsLibrary || !!library.list)

  function changeWeek(n: number) {
    setPerWeek(n)
    if (fixed) setFixed(spreadDays(n))
    // Eigene Zusammenstellung bleibt; sonst gilt die Empfehlung, außer die gewählte Aufteilung passt noch
    if (edited) return
    const next = splitsFor(n)
    if (!picked || !next.some((s) => s.id === choice)) setChoice(next[0].id)
  }

  function choose(id: SplitId | 'own') {
    setPicked(true)
    setChoice(id)
    setEdited(id === 'own' ? [] : null)
    if (id === 'own') setPick('add')
  }

  const linesOf = (d: DraftDay): string => {
    if (d.from.kind === 'template') return d.from.exercises.map((e) => e.name).join(', ')
    const own = d.from.kind === 'own' ? d.from.id : null
    const ids = d.from.kind === 'list' ? d.from.ids : (plans?.find((p) => p.id === own)?.exercise_ids ?? [])
    return ids.length ? exerciseNames(ids, exById) : 'Leer – Übungen wählst du gleich danach'
  }

  async function create() {
    if (saving || !ready || !plans || days.length === 0) return
    setSaving(true)
    setErr(null)
    try {
      const before = plans
      const ids = [...new Set(await builder.buildDays(days, library.list))]
      await programs.create(
        {
          id: newProgramId(),
          name: split?.title ?? LEGACY_PROGRAM_NAME,
          dayIds: ids,
          schedule: fixed?.some(Boolean)
            ? { type: 'weekdays', days: spreadOnWeekdays(fixed, ids) }
            : startSchedule(ids, perWeek),
        },
        before,
      )
      onDone()
    } catch (e) {
      setErr(`Hat nicht geklappt: ${errText(e, 'unbekannter Fehler')}`)
      setSaving(false)
    }
  }

  return (
    <div className="space-y-5">
      {/* 1. Wie oft? */}
      <section className="hero bg-cocoa p-5 text-bg dark:bg-sand-light dark:text-cocoa" style={enter(0)}>
        <p className="text-[13px] font-medium text-bg/60 dark:text-cocoa-light">Neuer Plan</p>
        <h1 className="mt-1 text-[30px] font-bold leading-tight tracking-[-0.035em]">Wie oft pro Woche?</h1>
        <div className="mt-4 flex h-[104px] items-end gap-1.5" role="radiogroup" aria-label="Trainings pro Woche">
          {[1, 2, 3, 4, 5, 6, 7].map((n) => {
            const on = n === perWeek
            return (
              <button
                key={n}
                type="button"
                role="radio"
                aria-checked={on}
                aria-label={`${n}× pro Woche`}
                onClick={() => changeWeek(n)}
                className="flex h-full min-w-0 flex-1 items-end"
              >
                <span
                  className={`tabular grid w-full place-items-start justify-center rounded-[14px] pt-2.5 text-[19px] font-bold leading-none transition-colors duration-200 ${
                    on
                      ? 'bg-brand text-on-brand'
                      : n < perWeek
                        ? 'bg-bg/25 dark:bg-white/20'
                        : 'bg-bg/10 text-bg/60 dark:bg-white/[0.07] dark:text-cocoa-light'
                  }`}
                  style={{ height: `${40 + n * 9}%`, maxHeight: '100%' }}
                >
                  {n}
                </span>
              </button>
            )
          })}
        </div>
      </section>

      {/* 2. Aufteilung */}
      <section className="space-y-2.5" style={enter(1)}>
        <SectionHead title="Aufteilung" />
        <div className="space-y-2" role="radiogroup" aria-label="Aufteilung">
          {splits.map((s, i) => (
            <SplitCard
              key={s.id}
              split={s}
              perWeek={perWeek}
              on={choice === s.id && !edited}
              best={i === 0 && splits.length > 1}
              onClick={() => choose(s.id)}
            />
          ))}
          <button
            type="button"
            role="radio"
            aria-checked={!!edited}
            onClick={() => (edited ? setPick('add') : choose('own'))}
            className={`press flex w-full items-center gap-3 rounded-[24px] px-4 py-3.5 text-left ${
              edited ? 'ink bg-cocoa text-bg dark:text-cocoa' : 'bg-cream text-cocoa'
            }`}
          >
            <span className="min-w-0 flex-1">
              <span className="block text-[17px] font-bold tracking-[-0.01em]">Eigene Aufteilung</span>
              <span className="block truncate text-xs opacity-60">Trainingstage selbst zusammenstellen</span>
            </span>
            <Mark on={!!edited} />
          </button>
        </div>
      </section>

      {/* 3. Was dabei herauskommt – änderbar, aber nichts davon ist Pflicht */}
      <section className="space-y-2.5" style={enter(2)}>
        <SectionHead title="Deine Trainingstage" />
        <div className="overflow-hidden rounded-[24px] bg-cream">
          <ul className="divide-y divide-sand-dark/40">
            {days.map((d, i) => (
              <li key={d.key} className="flex items-center gap-1 pr-1.5">
                <button
                  type="button"
                  onClick={() => setPick(d.key)}
                  aria-label={`${d.name} tauschen`}
                  className="flex min-w-0 flex-1 items-center gap-3 py-3 pl-4 text-left transition active:opacity-60"
                >
                  <span className="tabular grid h-10 w-10 shrink-0 place-items-center rounded-[14px] bg-sand text-[17px] font-bold">
                    {i + 1}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-2">
                      <span className="truncate text-[15px] font-semibold">{d.name}</span>
                      {d.from.kind === 'own' && (
                        <span className="shrink-0 rounded-[8px] bg-sand px-2 py-0.5 text-[11px] font-semibold text-cocoa-light">
                          von dir
                        </span>
                      )}
                    </span>
                    <span className="line-clamp-2 text-xs leading-snug text-cocoa-light">{linesOf(d)}</span>
                  </span>
                </button>
                <button
                  type="button"
                  className="grid h-11 w-11 shrink-0 place-items-center rounded-full text-cocoa-muted active:bg-sand"
                  aria-label={`${d.name} entfernen`}
                  onClick={() => setEdited(days.filter((x) => x.key !== d.key))}
                >
                  <X size={17} />
                </button>
              </li>
            ))}
          </ul>
          <button
            type="button"
            className={`flex w-full items-center gap-3 px-4 py-3 text-left text-[15px] font-semibold transition active:bg-sand-light ${
              days.length ? 'border-t border-sand-dark/40' : ''
            }`}
            onClick={() => setPick('add')}
          >
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-[14px] bg-sand">
              <Plus size={18} strokeWidth={2.5} />
            </span>
            Trainingstag hinzufügen
          </button>
        </div>
      </section>

      {/* 4. Freiwillig: feste Wochentage */}
      <section className="space-y-2.5" style={enter(3)}>
        <SectionHead title="Wochentage" />
        <div className="card space-y-4">
          <div className={`${SEG_TRACK} grid-cols-2`} role="radiogroup" aria-label="Wochentage">
            <button
              type="button"
              role="radio"
              aria-checked={!fixed}
              onClick={() => setFixed(null)}
              className={segBtn(!fixed)}
            >
              Flexibel
            </button>
            <button
              type="button"
              role="radio"
              aria-checked={!!fixed}
              onClick={() => setFixed((f) => f ?? spreadDays(perWeek))}
              className={segBtn(!!fixed)}
            >
              Feste Tage
            </button>
          </div>
          {fixed ? (
            <WeekTiles
              labels={spreadOnWeekdays(
                fixed,
                days.map((d) => d.name),
              )}
              onTap={(i) => {
                const next = fixed.map((x, k) => (k === i ? !x : x))
                const n = next.filter(Boolean).length
                if (n === 0) return
                setFixed(next)
                setPerWeek(n)
              }}
            />
          ) : (
            <p className="text-sm text-cocoa-light">Du trainierst, wann es passt – Buddy schlägt vor, was dran ist.</p>
          )}
        </div>
      </section>

      {/* Selten: vorschlagen lassen */}
      <section className="space-y-2.5" style={enter(4)}>
        <Label className="px-1">Lieber vorschlagen lassen</Label>
        <div className="divide-y divide-sand-dark/40 overflow-hidden rounded-[24px] bg-cream">
          <LinkRow
            icon={<Wand2 size={17} />}
            title="Buddy fragt kurz nach"
            sub="Ziel, Ort und Dauer – dann steht der Plan"
            onClick={openPlanWizard}
          />
          {gate.enabled && (exercises?.length ?? 0) > 0 && (
            <LinkRow
              icon={<Sparkles size={17} />}
              title="Mit KI aus deinem Wunsch"
              sub="Einfach eintippen, was du willst"
              right={gate.locked && <PlusBadge />}
              onClick={() => gate.requirePlus() && setAiOpen(true)}
            />
          )}
        </div>
      </section>

      {/* Fester Knopf */}
      <div className="h-16" aria-hidden />
      <div
        className="pointer-events-none fixed inset-x-0 z-10 mx-auto max-w-md space-y-2 px-4"
        style={{ bottom: 'calc(88px + env(safe-area-inset-bottom))' }}
      >
        {(err || (needsLibrary && library.error)) && (
          <p role="alert" className="pointer-events-auto rounded-[14px] bg-cream px-4 py-3 text-sm text-gold">
            {err ?? 'Vorlagen konnten nicht laden.'}{' '}
            {!err && (
              <button className="font-semibold underline" onClick={library.retry}>
                Nochmal versuchen
              </button>
            )}
          </p>
        )}
        <button
          className="btn-primary pointer-events-auto h-[54px] w-full gap-2 text-base"
          onClick={create}
          disabled={saving || !ready || days.length === 0}
        >
          {saving ? <Loader2 size={18} className="animate-spin" /> : <Check size={18} strokeWidth={2.5} />}
          {saving
            ? 'Lege an …'
            : days.length === 0
              ? 'Wähle einen Trainingstag'
              : `Plan anlegen · ${days.length} ${days.length === 1 ? 'Tag' : 'Tage'}`}
        </button>
      </div>

      {pick && (
        <DayPickSheet
          title={pick === 'add' ? 'Trainingstag hinzufügen' : 'Trainingstag tauschen'}
          exclude={days.flatMap((d) => (d.from.kind === 'own' ? [d.from.id] : []))}
          onPick={(d) => {
            setEdited(pick === 'add' ? [...days, d] : days.map((x) => (x.key === pick ? d : x)))
            setPick(null)
          }}
          onClose={() => setPick(null)}
        />
      )}
      {aiOpen && (
        <Sheet title="KI-Plan" onClose={() => setAiOpen(false)}>
          <AiPlanGeneratorBody
            onClose={() => setAiOpen(false)}
            onUse={(d) => {
              setChoice('own')
              setEdited(d)
              setAiOpen(false)
            }}
          />
        </Sheet>
      )}
    </div>
  )
}

function Mark({ on }: { on: boolean }) {
  return (
    <span
      aria-hidden
      className={`grid h-7 w-7 shrink-0 place-items-center rounded-full ${
        on ? 'bg-brand text-on-brand' : 'border-2 border-sand-dark'
      }`}
    >
      {on && <Check size={15} strokeWidth={3} />}
    </span>
  )
}

/** Aufteilung mit Wochenablauf: ein Block je Training, gleiche Tage im gleichen Ton. */
function SplitCard({
  split,
  perWeek,
  on,
  best,
  onClick,
}: {
  split: SplitOption
  perWeek: number
  on: boolean
  best: boolean
  onClick: () => void
}) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={on}
      onClick={onClick}
      className={`press block w-full rounded-[24px] p-4 text-left ${
        on ? 'ink bg-cocoa text-bg dark:text-cocoa' : 'bg-cream text-cocoa'
      }`}
    >
      <span className="flex items-center gap-3">
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[17px] font-bold tracking-[-0.01em]">{split.title}</span>
          <span className="block truncate text-xs opacity-60">{best ? `Empfohlen · ${split.hint}` : split.hint}</span>
        </span>
        <Mark on={on} />
      </span>
      <span className="mt-3 flex gap-1" aria-hidden>
        {weekPattern(split.days, perWeek).map((name, i) => {
          const k = split.days.indexOf(name)
          return (
            <span
              key={i}
              className={`min-w-0 flex-1 truncate rounded-[8px] px-1 py-1.5 text-center text-[11px] font-semibold ${
                on
                  ? k % 2
                    ? 'bg-bg/10 dark:bg-white/10'
                    : 'bg-bg/25 dark:bg-white/20'
                  : k % 2
                    ? 'bg-sand-light text-cocoa-light dark:bg-sand/50'
                    : 'bg-sand'
              }`}
            >
              {shortDay(name)}
            </span>
          )
        })}
      </span>
    </button>
  )
}

const shortDay = (name: string) =>
  name.startsWith('Ganzkörper') ? `GK ${name.slice(11)}`.trim() : name.replace('körper', '')

function LinkRow({
  icon,
  title,
  sub,
  right,
  onClick,
}: {
  icon: ReactNode
  title: string
  sub: string
  right?: ReactNode
  onClick: () => void
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex w-full items-center gap-3 px-4 py-3 text-left transition active:bg-sand-light"
    >
      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-[14px] bg-sand text-cocoa">{icon}</span>
      <span className="min-w-0 flex-1">
        <span className="block text-[15px] font-semibold">{title}</span>
        <span className="block truncate text-xs text-cocoa-light">{sub}</span>
      </span>
      {right}
      <ChevronRight size={16} className="shrink-0 text-cocoa-muted" />
    </button>
  )
}
