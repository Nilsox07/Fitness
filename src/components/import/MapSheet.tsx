import { useMemo, useState, type ReactNode } from 'react'
import { Ban, BookOpen, Check, Footprints, Plus, Search } from 'lucide-react'
import { PremiumSheet } from '../ui/PremiumSheet'
import { Label } from '../ui/f2'
import { normalize, searchLibrary, type LibraryExercise } from '../../lib/exerciseLibrary'
import { cardioSport, libraryGuess, type ForeignExercise, type MapTarget } from '../../lib/importers/exerciseMatch'
import { SPORTS } from '../../lib/sports'
import type { Exercise } from '../../types'

const CARDIO_SPORTS = SPORTS.filter((s) => s.cardio || s.id === 'other')

/** Eine fremde Übung zuordnen: eigene Übung, Bibliothek, neu anlegen, Ausdauer oder weglassen. */
export function MapSheet({
  fx,
  current,
  own,
  library,
  byLibrary,
  onPick,
  onClose,
}: {
  fx: ForeignExercise
  current: MapTarget | undefined
  own: Exercise[]
  library: LibraryExercise[] | null
  byLibrary: ReadonlyMap<string, string>
  onPick: (t: MapTarget) => void
  onClose: () => void
}) {
  const [query, setQuery] = useState('')
  const q = normalize(query)

  /** Bibliotheks-Treffer → eigene Übung, falls schon vorhanden */
  const fromLib = (e: LibraryExercise): MapTarget => {
    const o = byLibrary.get(e.id)
    return o ? { kind: 'own', id: o } : { kind: 'library', id: e.id }
  }
  const suggestions = useMemo(() => (library ? libraryGuess(fx.name, fx.muscle, library, 3) : []), [fx, library])
  const ownList = useMemo(
    () =>
      own
        .filter((e) => !q || normalize(e.name).includes(q))
        .sort((a, b) => a.name.localeCompare(b.name, 'de'))
        .slice(0, q ? 30 : 60),
    [own, q],
  )
  const libList = useMemo(
    () => (library && q ? searchLibrary(library, { query }).slice(0, 12) : []),
    [library, q, query],
  )
  const ownById = useMemo(() => new Map(own.map((e) => [e.id, e])), [own])

  const same = (t: MapTarget) =>
    !!current && current.kind === t.kind && (!('id' in current) || !('id' in t) || current.id === t.id)
  const pick = (t: MapTarget) => {
    onPick(t)
    onClose()
  }
  const canCardio = fx.withTime + fx.withDistance > 0
  const sport = current?.kind === 'cardio' ? current.sport : (fx.cardio ?? cardioSport(fx.name) ?? 'other')

  return (
    <PremiumSheet
      title={fx.name}
      subtitle={`${fx.sets.toLocaleString('de-DE')} ${fx.sets === 1 ? 'Satz' : 'Sätze'} · ${fx.workouts.toLocaleString('de-DE')} ${fx.workouts === 1 ? 'Training' : 'Trainings'}`}
      onClose={onClose}
    >
      <div className="relative">
        <Search size={16} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-cocoa-muted" />
        <input
          className="input bg-cream pl-10"
          type="search"
          placeholder="Übung suchen"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </div>

      {!q && suggestions.length > 0 && (
        <Section title="Vorschläge">
          {suggestions.map((e) => {
            const t = fromLib(e)
            const mine = t.kind === 'own' ? ownById.get(t.id) : undefined
            return (
              <Item
                key={e.id}
                label={mine?.name ?? e.name_de}
                hint={mine ? 'Deine Übung' : `Aus der Bibliothek · ${e.equipment}`}
                active={same(t)}
                onClick={() => pick(t)}
              />
            )
          })}
        </Section>
      )}

      {ownList.length > 0 && (
        <Section title="Deine Übungen">
          {ownList.map((e) => (
            <Item
              key={e.id}
              label={e.name}
              hint={e.muscle_group}
              active={same({ kind: 'own', id: e.id })}
              onClick={() => pick({ kind: 'own', id: e.id })}
            />
          ))}
        </Section>
      )}

      {libList.length > 0 && (
        <Section title="Aus der Bibliothek">
          {libList.map((e) => {
            const t = fromLib(e)
            return (
              <Item
                key={e.id}
                icon={<BookOpen size={16} />}
                label={e.name_de}
                hint={`${e.muscle} · ${e.equipment}`}
                active={same(t)}
                onClick={() => pick(t)}
              />
            )
          })}
        </Section>
      )}

      {q && !ownList.length && !libList.length && (
        <p className="px-1 text-sm text-cocoa-muted">Nichts gefunden – leg sie einfach neu an.</p>
      )}

      <Section title="Oder">
        <Item
          icon={<Plus size={16} />}
          label="Neu anlegen"
          hint={`Als „${fx.name}“`}
          active={current?.kind === 'new'}
          onClick={() => pick({ kind: 'new' })}
        />
        {canCardio && (
          <Item
            icon={<Footprints size={16} />}
            label="Als Ausdauer-Einheit"
            hint="Zeit und Strecke statt Sätzen"
            active={current?.kind === 'cardio'}
            onClick={() => onPick({ kind: 'cardio', sport })}
          />
        )}
        {current?.kind === 'cardio' && (
          <div className="flex flex-wrap gap-1.5 px-4 pb-3 pt-1">
            {CARDIO_SPORTS.map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => pick({ kind: 'cardio', sport: s.id })}
                className={`h-9 rounded-[10px] px-3 text-[13px] font-semibold transition-colors ${
                  current.sport === s.id ? 'bg-cocoa text-bg' : 'bg-sand text-cocoa-light'
                }`}
              >
                {s.label}
              </button>
            ))}
          </div>
        )}
        <Item
          icon={<Ban size={16} />}
          label="Nicht übernehmen"
          hint="Diese Sätze bleiben draußen"
          active={current?.kind === 'skip'}
          onClick={() => pick({ kind: 'skip' })}
        />
      </Section>
    </PremiumSheet>
  )
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-2">
      <Label className="px-1">{title}</Label>
      <div className="divide-y divide-sand-dark/40 overflow-hidden rounded-[24px] bg-cream">{children}</div>
    </section>
  )
}

function Item({
  label,
  hint,
  icon,
  active,
  onClick,
}: {
  label: string
  hint?: string
  icon?: ReactNode
  active: boolean
  onClick: () => void
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className="flex min-h-[3.25rem] w-full items-center gap-3 px-4 py-2.5 text-left transition-colors active:bg-sand/60"
    >
      {icon && (
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-[12px] bg-sand text-cocoa">{icon}</span>
      )}
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[15px] font-semibold">{label}</span>
        {hint && <span className="block truncate text-xs text-cocoa-light">{hint}</span>}
      </span>
      {active && (
        <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-cocoa text-bg">
          <Check size={14} strokeWidth={3} />
        </span>
      )}
    </button>
  )
}
