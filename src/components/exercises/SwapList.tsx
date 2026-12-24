import { useMemo, useState, type ReactNode } from 'react'
import { Loader2, RefreshCw, Search, ThumbsDown } from 'lucide-react'
import { useExercises } from '../../hooks/useExercises'
import { useDislikes } from '../../hooks/useDislikes'
import { useLastTimes } from '../../hooks/useLastTimes'
import { COMMON_LIBS } from '../../lib/starterSets'
import { librarySwaps, ownSwaps } from '../../lib/swap'
import { useAddFromLibrary, useLibrary, useLibraryLinks } from '../library/useLibrary'
import { ExerciseAnimation } from '../library/ExerciseAnimation'
import { PremiumSheet } from '../ui/PremiumSheet'
import { Toggle } from '../profile/ui'
import { Label } from '../ui/f2'
import { ExercisePicker } from '../plans/ExercisePickerSheet'
import { ExerciseThumb } from './ExerciseThumbRow'

export interface SwapTarget {
  /** eigene Übung (fehlt bei Vorlagen-Übungen, die es noch nicht gibt) */
  id?: string
  name: string
  muscle?: string
  lib?: string
}

const SHOWN = 5

/** Ersatz für eine Übung: eigene mit „zuletzt …“, dann Varianten aus der Bibliothek, dann freie Suche. */
export function SwapList({
  target,
  exclude,
  onPick,
  onSearch,
}: {
  target: SwapTarget
  /** schon im Training */
  exclude: readonly string[]
  onPick: (id: string) => void
  onSearch: () => void
}) {
  const { data: mine } = useExercises()
  const { list } = useLibrary()
  const { byExercise, byLibrary } = useLibraryLinks(mine, list)
  const { last, line } = useLastTimes()
  const { dislikes, has, toggle } = useDislikes()
  const { add, pendingId, busy, error } = useAddFromLibrary()
  const [more, setMore] = useState(false)

  const { own, library } = useMemo(() => {
    const lib = target.lib ?? (target.id ? byExercise.get(target.id)?.id : undefined) ?? null
    const muscle = target.muscle ?? list?.find((e) => e.id === lib)?.muscle ?? ''
    const t = { name: target.name, muscle, lib }
    return {
      own: ownSwaps({
        target: t,
        mine: mine ?? [],
        libOf: (id) => byExercise.get(id)?.id ?? null,
        lastDone: (id) => last.get(id)?.date ?? null,
        exclude: new Set([...exclude, ...(target.id ? [target.id] : [])]),
        dislikes,
      }),
      library: list
        ? librarySwaps({ target: t, list, common: COMMON_LIBS, owned: new Set(byLibrary.keys()), dislikes })
        : [],
    }
  }, [target, mine, list, byExercise, byLibrary, last, exclude, dislikes])

  const shown = more ? own : own.slice(0, SHOWN)
  return (
    <div className="space-y-4">
      {own.length > 0 && (
        <section className="space-y-2">
          <Label className="px-1">Deine Übungen</Label>
          <ul className="divide-y divide-sand-dark/40 overflow-hidden rounded-[24px] bg-cream">
            {shown.map((e) => (
              <SwapRow
                key={e.id}
                art={<ExerciseThumb exercise={e} muscle={e.muscle_group} className="h-11 w-11" />}
                title={e.name}
                sub={line(e.id)}
                disabled={busy}
                onClick={() => onPick(e.id)}
              />
            ))}
          </ul>
          {own.length > shown.length && (
            <button
              type="button"
              className="h-11 w-full text-sm font-semibold text-cocoa-light active:opacity-60"
              onClick={() => setMore(true)}
            >
              {own.length - shown.length} weitere zeigen
            </button>
          )}
        </section>
      )}
      {library.length > 0 && (
        <section className="space-y-2">
          <Label className="px-1">Neu ausprobieren</Label>
          <ul className="divide-y divide-sand-dark/40 overflow-hidden rounded-[24px] bg-cream">
            {library.map((e) => (
              <SwapRow
                key={e.id}
                art={<ExerciseAnimation item={e} alt="" still className="h-11 w-11 shrink-0 rounded-[14px]" />}
                title={e.name_de}
                sub={e.equipment}
                pending={pendingId === e.id}
                disabled={busy}
                onClick={() => void add(e).then((ex) => ex && onPick(ex.id))}
              />
            ))}
          </ul>
        </section>
      )}
      {error && <p className="px-1 text-sm text-gold">{error}</p>}
      <div className="divide-y divide-sand-dark/40 overflow-hidden rounded-[24px] bg-cream">
        <button
          type="button"
          className="flex min-h-[56px] w-full items-center gap-3 px-4 py-2 text-left text-[15px] font-semibold active:bg-sand-light"
          onClick={onSearch}
        >
          <Search size={17} className="shrink-0 text-cocoa-light" /> Andere Übung suchen
        </button>
        <div className="flex min-h-[56px] items-center gap-3 px-4 py-2">
          <ThumbsDown size={17} className="shrink-0 text-cocoa-light" />
          <span className="min-w-0 flex-1">
            <span className="block text-[15px] font-semibold">Mag ich nicht</span>
            <span className="block truncate text-xs text-cocoa-light">{target.name} nicht mehr vorschlagen</span>
          </span>
          <Toggle
            checked={has(target.name)}
            label={`${target.name} nicht mehr vorschlagen`}
            onChange={() => void toggle(target.name)}
          />
        </div>
      </div>
    </div>
  )
}

function SwapRow({
  art,
  title,
  sub,
  pending = false,
  disabled,
  onClick,
}: {
  art: ReactNode
  title: string
  sub: string
  pending?: boolean
  disabled: boolean
  onClick: () => void
}) {
  return (
    <li>
      <button
        type="button"
        className="flex w-full items-center gap-3 px-3 py-2.5 text-left transition active:bg-sand-light disabled:opacity-60"
        onClick={onClick}
        disabled={disabled}
        aria-label={`Durch ${title} ersetzen`}
      >
        {art}
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[15px] font-semibold">{title}</span>
          <span className="tabular block truncate text-xs text-cocoa-light">{sub}</span>
        </span>
        {pending ? (
          <Loader2 size={17} className="mr-1 shrink-0 animate-spin text-cocoa-muted" />
        ) : (
          <RefreshCw size={16} className="mr-1 shrink-0 text-cocoa-muted" />
        )}
      </button>
    </li>
  )
}

/** Fenster „Übung tauschen“ für Pläne (im laufenden Training steckt `SwapList` im eigenen Fenster). */
export function SwapSheet({
  target,
  exclude,
  busy = false,
  onPick,
  onClose,
}: {
  target: SwapTarget
  exclude: readonly string[]
  busy?: boolean
  onPick: (id: string) => void
  onClose: () => void
}) {
  const { data: mine } = useExercises()
  const [search, setSearch] = useState(false)
  if (search)
    return (
      <ExercisePicker
        single
        title="Übung tauschen"
        subtitle={`Statt ${target.name}`}
        selected={exclude}
        exercises={mine ?? []}
        onAdd={onPick}
        onRemove={() => undefined}
        onClose={() => setSearch(false)}
      />
    )
  return (
    <PremiumSheet title="Übung tauschen" subtitle={`Statt ${target.name}`} onClose={onClose} busy={busy}>
      <SwapList target={target} exclude={exclude} onPick={onPick} onSearch={() => setSearch(true)} />
    </PremiumSheet>
  )
}
