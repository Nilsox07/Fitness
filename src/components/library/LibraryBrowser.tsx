import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Check, ChevronLeft, ChevronRight, Home, Plus, Search, TriangleAlert } from 'lucide-react'
import { MuscleChip } from '../exercises/MuscleBits'
import { useExercises } from '../../hooks/useExercises'
import {
  LIBRARY_ATTRIBUTION,
  LIBRARY_EQUIPMENT,
  libraryMuscles,
  repRangeFor,
  searchLibrary,
  type LibraryExercise,
} from '../../lib/exerciseLibrary'
import type { Exercise, MuscleGroup } from '../../types'
import { figureForLibraryId } from '../../lib/figure/catalog'
import { ExerciseAnimation } from './ExerciseAnimation'
import { Cues, Steps } from './ExerciseHowTo'
import { useAddFromLibrary, useLibrary, useLibraryLinks } from './useLibrary'
import { VariantsCard } from './VariantsCard'

const PAGE = 40

function Chip({
  on,
  onClick,
  onPage = false,
  children,
}: {
  on: boolean
  onClick: () => void
  /** Auf grauem Seitengrund (statt in einer weißen Karte) */
  onPage?: boolean
  children: ReactNode
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={on}
      className={`flex h-9 shrink-0 items-center gap-1 rounded-[10px] px-3.5 text-[13px] font-semibold transition-colors duration-200 ${
        on ? 'bg-cocoa text-bg' : onPage ? 'bg-cream text-cocoa-light' : 'bg-sand text-cocoa-light'
      }`}
    >
      {children}
    </button>
  )
}

const chipRow = '-mx-4 flex gap-1.5 overflow-x-auto px-4 pb-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden'

export interface LibraryBrowserProps {
  /** `browse`: hinzufügen/öffnen · `pick`: einen Eintrag auswählen (z. B. zum Verknüpfen). */
  mode?: 'browse' | 'pick'
  /** Nach dem Anlegen der eigenen Übung (ohne: Detailansicht bleibt offen). */
  onAdded?: (exercise: Exercise, item: LibraryExercise) => void
  /** Aktion für Einträge, die es schon als eigene Übung gibt (z. B. „Öffnen"). */
  existingAction?: { label: string; run: (exercise: Exercise) => void }
  /** Auswahl im `pick`-Modus. */
  onPick?: (item: LibraryExercise) => void
  pickLabel?: string
  /** Liste ↔ Detail gewechselt (z. B. für den Sheet-Titel). */
  onViewChange?: (selected: LibraryExercise | null) => void
  /** Direkt auf der Seite (nicht im Sheet): Detail mit eigener Überschrift. */
  inline?: boolean
  backLabel?: string
  initialQuery?: string
  /** Hervorgehobener Eintrag (z. B. aktuelle Verknüpfung). */
  currentId?: string | null
  /** Vorschläge über der Liste (nur ohne Suche/Filter), z. B. beim Verknüpfen. */
  suggestions?: LibraryExercise[]
}

/**
 * Übungsbibliothek: Suche, Filter (Muskel, Equipment, Zuhause), Liste mit
 * Vorschaubild und Detailansicht mit Animation & Ausführung. Wird inline
 * (Übungen → „Alle Übungen") und im Bottom-Sheet (`LibrarySheet`) genutzt.
 */
export function LibraryBrowser({
  mode = 'browse',
  onAdded,
  existingAction,
  onPick,
  pickLabel = 'Diese Übung wählen',
  onViewChange,
  inline = false,
  backLabel = 'Bibliothek',
  initialQuery = '',
  currentId = null,
  suggestions = [],
}: LibraryBrowserProps) {
  const { list, error, loading, retry } = useLibrary()
  const { data: mine } = useExercises()
  const { add, error: saveErr, busy } = useAddFromLibrary()
  const picking = mode === 'pick'

  const [query, setQuery] = useState(initialQuery)
  const [muscle, setMuscle] = useState<MuscleGroup | null>(null)
  const [equipment, setEquipment] = useState<string | null>(null)
  const [home, setHome] = useState(false)
  const [limit, setLimit] = useState(PAGE)
  const [selected, setSelected] = useState<LibraryExercise | null>(null)
  // Gerade angelegt (bis die Übungsliste neu geladen ist)
  const [justAdded, setJustAdded] = useState<Map<string, Exercise>>(new Map())
  const rootRef = useRef<HTMLDivElement>(null)
  const listScroll = useRef(0)

  const muscles = useMemo(() => (list ? libraryMuscles(list) : []), [list])
  const results = useMemo(() => {
    if (!list) return []
    const found = searchLibrary(list, { query, muscle, equipment, home })
    // Ohne Suchbegriff: Übungen mit Animation (die gängigen) zuerst, dann alphabetisch
    if (query.trim().length >= 2) return found
    const has = (id: string) => (figureForLibraryId(id) ? 0 : 1)
    return [...found].sort((a, b) => has(a.id) - has(b.id))
  }, [list, query, muscle, equipment, home])
  const { byLibrary } = useLibraryLinks(mine, list)
  const ownedOf = (id: string) => byLibrary.get(id) ?? justAdded.get(id)

  useEffect(() => {
    onViewChange?.(selected)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selected])

  function scroller(): { get: () => number; to: (top: number) => void } {
    const el = rootRef.current?.closest('[role="dialog"]') as HTMLElement | null
    if (el) return { get: () => el.scrollTop, to: (top) => el.scrollTo({ top }) }
    return { get: () => window.scrollY, to: (top) => window.scrollTo({ top }) }
  }

  function open(item: LibraryExercise) {
    listScroll.current = scroller().get()
    setSelected(item)
    requestAnimationFrame(() => scroller().to(0))
  }

  function back() {
    setSelected(null)
    requestAnimationFrame(() => scroller().to(listScroll.current))
  }

  function resetFilters(fn: () => void) {
    fn()
    setLimit(PAGE)
  }

  async function addItem(item: LibraryExercise) {
    if (busy) return
    const created = await add(item)
    if (!created) return
    setJustAdded((m) => new Map(m).set(item.id, created))
    onAdded?.(created, item)
  }

  const footer = <p className="pt-1 text-center text-[11px] text-cocoa-muted">{LIBRARY_ATTRIBUTION}</p>

  // ---- Detailansicht ----
  if (selected) {
    const existing = ownedOf(selected.id)
    const [min, max] = repRangeFor(selected)
    return (
      <div ref={rootRef} className="anim-fade space-y-4">
        <button
          type="button"
          onClick={back}
          className="-my-1 flex h-10 items-center gap-1 text-sm font-semibold text-cocoa-light active:opacity-60"
        >
          <ChevronLeft size={16} /> {backLabel}
        </button>

        {inline && <h2 className="text-[26px] font-bold leading-tight tracking-[-0.03em]">{selected.name_de}</h2>}

        <ExerciseAnimation item={selected} alt={`Animation: ${selected.name_de}`} className="aspect-[4/3] w-full" />

        <div className="flex flex-wrap gap-1.5">
          <MuscleChip muscle={selected.muscle} />
          {selected.secondary.map((m) => (
            <span key={m} className="opacity-70">
              <MuscleChip muscle={m} size="xs" />
            </span>
          ))}
        </div>

        <dl className="grid grid-cols-3 gap-2 text-center">
          {[
            ['Equipment', selected.equipment],
            ['Level', selected.level],
            ['Typ', selected.mechanic],
          ].map(([k, v]) => (
            <div key={k} className={`rounded-2xl px-2 py-2.5 ${inline ? 'bg-cream' : 'bg-sand-light'}`}>
              <dt className="text-[10px] font-semibold uppercase tracking-[0.06em] text-cocoa-muted">{k}</dt>
              <dd className="truncate text-sm font-semibold text-cocoa">{v}</dd>
            </div>
          ))}
        </dl>

        <section className="space-y-2">
          <h3 className="font-semibold">Ausführung</h3>
          <Steps steps={selected.steps_de} />
          <Cues cues={selected.cues_de} mistakes={selected.mistakes_de} />
        </section>

        <p className="text-xs text-cocoa-light">
          {selected.name_en !== selected.name_de && <>Englisch: {selected.name_en} · </>}
          Empfehlung: {min}–{max} Wiederholungen
        </p>

        {saveErr && (
          <p className="flex items-center gap-1.5 text-sm text-red-500 dark:text-red-400">
            <TriangleAlert size={16} className="shrink-0" /> {saveErr}
          </p>
        )}

        {picking ? (
          <button className="btn-primary w-full gap-1.5" onClick={() => onPick?.(selected)}>
            <Check size={18} strokeWidth={2.5} /> {pickLabel}
          </button>
        ) : existing ? (
          <div className="space-y-2">
            <p className="flex flex-wrap items-center justify-center gap-1.5 text-sm font-medium text-success">
              <Check size={16} strokeWidth={3} /> Bereits in deinen Übungen
              {existing.name !== selected.name_de && <span className="text-cocoa-light">(„{existing.name}")</span>}
            </p>
            {existingAction && (
              <button className="btn-primary w-full" onClick={() => existingAction.run(existing)}>
                {existingAction.label}
              </button>
            )}
          </div>
        ) : (
          <button className="btn-primary w-full gap-1.5" onClick={() => addItem(selected)} disabled={busy}>
            <Plus size={18} /> {busy ? 'Füge hinzu…' : 'Zu meinen Übungen hinzufügen'}
          </button>
        )}
        <VariantsCard
          libraryId={selected.id}
          onPick={(item) => {
            // Von Detail zu Detail: Listenposition für „Zurück“ behalten
            setSelected(item)
            requestAnimationFrame(() => scroller().to(0))
          }}
          surface={inline ? 'page' : 'sheet'}
        />
        {footer}
      </div>
    )
  }

  // ---- Liste ----
  const shown = results.slice(0, limit)
  const rowBg = inline ? 'bg-cream' : 'bg-sand-light'
  const unfiltered = !query.trim() && !muscle && !equipment && !home

  const row = (item: LibraryExercise) => {
    const has = !picking && !!ownedOf(item.id)
    const current = picking && item.id === currentId
    return (
      <li key={item.id} className="flex items-center">
        <button
          type="button"
          onClick={() => open(item)}
          className="flex min-w-0 flex-1 items-center gap-3 px-2.5 py-2 text-left"
        >
          <ExerciseAnimation item={item} alt="" still className="h-14 w-14 shrink-0 rounded-xl" />
          <span className="min-w-0 flex-1">
            <span className="block truncate font-semibold text-cocoa">{item.name_de}</span>
            <span className="block truncate text-xs text-cocoa-light">
              {item.muscle} · {item.equipment}
            </span>
          </span>
          {!picking &&
            (has ? (
              <Check size={16} strokeWidth={3} className="shrink-0 text-brand" aria-label="Bereits hinzugefügt" />
            ) : (
              <ChevronRight size={18} className="shrink-0 text-cocoa-muted" />
            ))}
        </button>
        {picking && (
          <button
            type="button"
            onClick={() => onPick?.(item)}
            className={`mr-2.5 h-9 shrink-0 rounded-[10px] px-3.5 text-xs font-semibold transition active:scale-95 ${
              current ? 'bg-sand text-cocoa-light' : 'bg-cocoa text-bg'
            }`}
          >
            {current ? 'Aktuell' : 'Wählen'}
          </button>
        )}
      </li>
    )
  }
  return (
    <div ref={rootRef} className="space-y-3">
      <div className="relative">
        <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-cocoa-muted" />
        <input
          className="input pl-9"
          type="search"
          placeholder="Suchen (deutsch oder englisch) …"
          value={query}
          onChange={(e) => resetFilters(() => setQuery(e.target.value))}
          aria-label="Bibliothek durchsuchen"
        />
      </div>

      {list && (
        <>
          <div className={chipRow}>
            <Chip on={muscle === null} onPage={inline} onClick={() => resetFilters(() => setMuscle(null))}>
              Alle
            </Chip>
            {muscles.map((m) => (
              <Chip
                key={m}
                on={muscle === m}
                onPage={inline}
                onClick={() => resetFilters(() => setMuscle(muscle === m ? null : m))}
              >
                {m}
              </Chip>
            ))}
          </div>
          <div className={chipRow}>
            <Chip on={home} onPage={inline} onClick={() => resetFilters(() => setHome((h) => !h))}>
              <Home size={13} /> Zuhause
            </Chip>
            {LIBRARY_EQUIPMENT.map((eq) => (
              <Chip
                key={eq}
                on={equipment === eq}
                onPage={inline}
                onClick={() => resetFilters(() => setEquipment(equipment === eq ? null : eq))}
              >
                {eq}
              </Chip>
            ))}
          </div>
          <p className="tabular px-1 text-xs text-cocoa-muted">
            {results.length} {results.length === 1 ? 'Übung' : 'Übungen'}
          </p>
        </>
      )}

      {loading && (
        <div className="space-y-px overflow-hidden rounded-2xl" aria-hidden>
          {[0, 1, 2, 3, 4].map((i) => (
            <div key={i} className="h-16 animate-pulse bg-sand" />
          ))}
        </div>
      )}

      {error && (
        <div className={`space-y-2 rounded-2xl p-3 text-sm ${rowBg}`}>
          <p className="flex items-center gap-1.5 text-red-500 dark:text-red-400">
            <TriangleAlert size={16} className="shrink-0" /> {error}
          </p>
          <button className="btn-ghost w-full" onClick={retry}>
            Erneut versuchen
          </button>
        </div>
      )}

      {list && unfiltered && suggestions.length > 0 && (
        <section className="space-y-1.5">
          <h3 className="px-1 text-[12px] font-semibold uppercase tracking-[0.06em] text-cocoa-muted">Vorschläge</h3>
          <ul className={`divide-y divide-sand-dark/40 overflow-hidden rounded-[20px] ${rowBg}`}>
            {suggestions.map(row)}
          </ul>
          <h3 className="px-1 pt-2 text-[12px] font-semibold uppercase tracking-[0.06em] text-cocoa-muted">
            Alle Übungen
          </h3>
        </section>
      )}

      {list && results.length === 0 && (
        <p className="py-6 text-center text-sm text-cocoa-light">Keine Übung gefunden.</p>
      )}

      {shown.length > 0 && (
        <ul className={`divide-y divide-sand-dark/40 overflow-hidden rounded-[20px] ${rowBg}`}>{shown.map(row)}</ul>
      )}

      {results.length > shown.length && (
        <button className="btn-ghost w-full" onClick={() => setLimit((l) => l + PAGE)}>
          Mehr anzeigen ({results.length - shown.length})
        </button>
      )}

      {footer}
    </div>
  )
}
