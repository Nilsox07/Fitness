import { useMemo, useState, type CSSProperties } from 'react'
import { useNavigate } from 'react-router-dom'
import { ArrowRight, Check, ChevronRight, Plus, Repeat2, TriangleAlert } from 'lucide-react'
import { useExercises } from '../../hooks/useExercises'
import { LEVEL_LABEL, levelHint, variantOptions, type ExerciseVariant } from '../../lib/exerciseVariants'
import { setLink, type LibraryExercise } from '../../lib/exerciseLibrary'
import type { Exercise } from '../../types'
import { PremiumSheet } from '../ui/PremiumSheet'
import { Label } from '../ui/f2'
import { ExerciseAnimation } from './ExerciseAnimation'
import { Cues, Steps } from './ExerciseHowTo'
import { useAddFromLibrary, useLibrary, useLibraryLinks } from './useLibrary'

/** Zeilen bis „Alle anzeigen“. */
const SHOW = 4

/**
 * Varianten einer Übung (anderes Gerät, Griff, Position) mit kurzer Notiz,
 * was sich ändert. Ohne bekannte Familie wird nichts angezeigt.
 *
 * - `onPick`: Eintrag direkt öffnen (z. B. Detailansicht der Bibliothek).
 * - sonst: Vorschau-Sheet mit Animation & Schritten, dort hinzufügen/öffnen und –
 *   mit `exercise` – die Variante als Ausführung der eigenen Übung übernehmen.
 */
export function VariantsCard({
  libraryId,
  exercise,
  onPick,
  surface = 'card',
  style,
}: {
  /** Bibliotheks-ID der aktuellen Übung. */
  libraryId: string | null | undefined
  /** Eigene Übung, deren Varianten gezeigt werden (für „übernehmen“). */
  exercise?: Pick<Exercise, 'id' | 'name'> | null
  onPick?: (item: LibraryExercise) => void
  /** `card`: weiße Karte · `sheet`/`page`: Liste auf grauem Grund (im Sheet bzw. auf der Seite). */
  surface?: 'card' | 'sheet' | 'page'
  style?: CSSProperties
}) {
  const opts = useMemo(() => variantOptions(libraryId), [libraryId])
  const { list } = useLibrary(!!opts)
  const { data: mine } = useExercises()
  const { byLibrary } = useLibraryLinks(mine, list)
  const [all, setAll] = useState(false)
  const [open, setOpen] = useState<ExerciseVariant | null>(null)
  const byId = useMemo(() => new Map((list ?? []).map((e) => [e.id, e])), [list])

  if (!opts) return null
  const shown = all ? opts.options : opts.options.slice(0, SHOW)
  const sub = opts.current ? `${opts.group.name} · ${opts.current.label}` : opts.group.name

  const pick = (x: ExerciseVariant) => {
    const item = byId.get(x.id)
    if (onPick) {
      if (item) onPick(item)
    } else setOpen(x)
  }

  const rows = (
    <ul
      className={
        surface === 'card'
          ? '-mx-2 divide-y divide-sand-dark/40'
          : `divide-y divide-sand-dark/40 overflow-hidden rounded-[20px] ${surface === 'page' ? 'bg-cream' : 'bg-sand-light'}`
      }
    >
      {shown.map((x) => {
        const item = byId.get(x.id)
        const owned = byLibrary.get(x.id)
        const hint = levelHint(opts.current, x)
        return (
          <li key={x.id}>
            <button
              type="button"
              onClick={() => pick(x)}
              disabled={!item && !!onPick}
              className="flex w-full items-center gap-3 rounded-2xl px-2 py-2 text-left transition-colors active:bg-sand-light"
            >
              <ExerciseAnimation
                libraryId={x.id}
                name={item?.name_de ?? null}
                muscle={item?.muscle ?? null}
                alt=""
                still
                className="h-12 w-12 shrink-0 rounded-[14px]"
              />
              <span className="min-w-0 flex-1">
                <span className="flex items-center gap-1.5">
                  <span className="truncate text-[15px] font-semibold text-cocoa">{x.label}</span>
                  {hint && (
                    <span className="shrink-0 rounded-[6px] bg-sand px-1.5 py-px text-[11px] font-semibold text-cocoa-light">
                      {hint}
                    </span>
                  )}
                </span>
                <span className="block truncate text-xs text-cocoa-light">{x.note}</span>
              </span>
              {owned ? (
                <Check size={16} strokeWidth={3} className="shrink-0 text-brand" aria-label="In deinen Übungen" />
              ) : (
                <ChevronRight size={17} className="shrink-0 text-cocoa-muted" />
              )}
            </button>
          </li>
        )
      })}
    </ul>
  )

  const more = opts.options.length > SHOW && (
    <button
      type="button"
      onClick={() => setAll((a) => !a)}
      className="flex h-10 w-full items-center justify-center text-sm font-semibold text-brand active:opacity-60"
    >
      {all ? 'Weniger anzeigen' : `Alle ${opts.options.length} anzeigen`}
    </button>
  )

  return (
    <>
      {surface === 'card' ? (
        <section className="card space-y-2" style={style} aria-label="Varianten">
          <div className="flex items-baseline justify-between gap-3">
            <Label>Varianten</Label>
            <span className="truncate text-xs text-cocoa-muted">{sub}</span>
          </div>
          {rows}
          {more}
        </section>
      ) : (
        <section className="space-y-1.5" style={style} aria-label="Varianten">
          <div className="flex items-baseline justify-between gap-3 px-1">
            <Label>Varianten</Label>
            <span className="truncate text-xs text-cocoa-muted">{sub}</span>
          </div>
          {rows}
          {more}
        </section>
      )}
      {open && (
        <VariantSheet
          variant={open}
          item={byId.get(open.id) ?? null}
          group={opts.group.name}
          own={byLibrary.get(open.id) ?? null}
          exercise={exercise ?? null}
          onClose={() => setOpen(null)}
        />
      )}
    </>
  )
}

/** Vorschau einer Variante: Notiz, Animation, Schritte – hinzufügen/öffnen oder übernehmen. */
function VariantSheet({
  variant,
  item,
  group,
  own,
  exercise,
  onClose,
}: {
  variant: ExerciseVariant
  item: LibraryExercise | null
  group: string
  /** Eigene Übung, die schon mit dieser Variante verknüpft ist. */
  own: Exercise | null
  exercise: Pick<Exercise, 'id' | 'name'> | null
  onClose: () => void
}) {
  const navigate = useNavigate()
  const { add, error, busy } = useAddFromLibrary()
  // Übernehmen nur, wenn die Variante noch keine eigene Übung ist (sonst gäbe es sie doppelt).
  const canAdopt = !!exercise && !own

  async function addOrOpen() {
    if (own) {
      onClose()
      navigate(`/exercises/${own.id}`)
      return
    }
    if (!item) return
    const created = await add(item)
    if (!created) return
    onClose()
    navigate(`/exercises/${created.id}`)
  }

  function adopt() {
    if (!exercise) return
    setLink(exercise.id, variant.id)
    onClose()
  }

  const footer =
    own && own.id === exercise?.id ? undefined : (
      <div className="space-y-2">
        {canAdopt && (
          <button className="btn h-12 w-full gap-2 bg-cream text-cocoa" onClick={adopt} disabled={busy}>
            <Repeat2 size={17} className="shrink-0" />
            <span className="truncate">Für „{exercise.name}“ übernehmen</span>
          </button>
        )}
        <button
          className="btn-primary h-[52px] w-full gap-2 text-base"
          onClick={addOrOpen}
          disabled={busy || (!own && !item)}
        >
          {own ? <ArrowRight size={18} className="shrink-0" /> : <Plus size={18} className="shrink-0" />}
          <span className="truncate">{own ? `„${own.name}“ öffnen` : busy ? 'Füge hinzu…' : 'Zu meinen Übungen'}</span>
        </button>
      </div>
    )

  return (
    <PremiumSheet
      title={item?.name_de ?? variant.label}
      subtitle={`${group} · ${LEVEL_LABEL[variant.level]}`}
      onClose={onClose}
      busy={busy}
      bodyClassName="space-y-3"
      footer={footer}
    >
      <div className="card space-y-3">
        <p className="text-[15px] font-semibold leading-snug text-cocoa">{variant.note}</p>
        <ExerciseAnimation
          item={item}
          libraryId={variant.id}
          alt={`Animation: ${item?.name_de ?? variant.label}`}
          className="aspect-[4/3] w-full"
        />
      </div>
      {item && item.steps_de.length > 0 && (
        <div className="card space-y-3">
          <Label>Ausführung</Label>
          <Steps steps={item.steps_de} />
          <Cues cues={item.cues_de} mistakes={item.mistakes_de} />
        </div>
      )}
      {canAdopt && (
        <p className="px-1 text-xs text-cocoa-light">
          „Übernehmen“ zeigt diese Ausführung bei deiner Übung – dein Verlauf bleibt.
        </p>
      )}
      {error && (
        <p className="flex items-center gap-1.5 px-1 text-sm text-red-500 dark:text-red-400">
          <TriangleAlert size={16} className="shrink-0" /> {error}
        </p>
      )}
    </PremiumSheet>
  )
}
