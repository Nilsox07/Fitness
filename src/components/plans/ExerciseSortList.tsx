import type { ReactNode } from 'react'
import { GripVertical, RefreshCw, X } from 'lucide-react'
import { SortableSets, type DragHandle } from '../workout/SortableSets'

export interface SortRow {
  id: string
  title: string
  sub?: ReactNode
  /** z. B. Übungsbild; sonst die Nummer */
  art?: ReactNode
}

/** Griff: ziehen, oder mit den Pfeiltasten verschieben. */
function Grip({ handle, label, onStep }: { handle: DragHandle; label: string; onStep: (d: -1 | 1) => void }) {
  return (
    <button
      type="button"
      {...handle}
      aria-label={`${label} verschieben`}
      onKeyDown={(e) => {
        if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return
        e.preventDefault()
        onStep(e.key === 'ArrowUp' ? -1 : 1)
      }}
      className="grid h-12 w-10 shrink-0 cursor-grab place-items-center text-cocoa-muted active:cursor-grabbing"
    >
      <GripVertical size={18} />
    </button>
  )
}

/** Nummerierte Liste (Übungen, Trainingstage): am Griff ziehen, antippen, entfernen. */
export function ExerciseSortList({
  rows,
  onMove,
  onRemove,
  onTap,
  onSwap,
  tapLabel = 'bearbeiten',
}: {
  rows: readonly SortRow[]
  onMove: (from: number, to: number) => void
  onRemove?: (id: string) => void
  onTap?: (id: string) => void
  /** Übung durch eine andere ersetzen */
  onSwap?: (id: string) => void
  tapLabel?: string
}) {
  return (
    <SortableSets
      items={rows}
      hold={0}
      onMove={onMove}
      render={(r, i, handle) => {
        const body = (
          <>
            <span className="tabular w-5 shrink-0 text-center text-[15px] font-bold text-cocoa-muted">{i + 1}</span>
            {r.art}
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[15px] font-semibold">{r.title}</span>
              {r.sub && <span className="line-clamp-2 text-xs leading-snug text-cocoa-light">{r.sub}</span>}
            </span>
          </>
        )
        return (
          <div className="flex min-h-[60px] items-center pr-1">
            <Grip
              handle={handle}
              label={r.title}
              onStep={(d) => i + d >= 0 && i + d < rows.length && onMove(i, i + d)}
            />
            {onTap ? (
              <button
                type="button"
                className="flex min-w-0 flex-1 items-center gap-3 py-2 text-left active:opacity-60"
                onClick={() => onTap(r.id)}
                aria-label={`${r.title} ${tapLabel}`}
              >
                {body}
              </button>
            ) : (
              <span className="flex min-w-0 flex-1 items-center gap-3 py-2">{body}</span>
            )}
            {onSwap && (
              <button
                type="button"
                className="grid h-11 w-10 shrink-0 place-items-center rounded-full text-cocoa-muted active:bg-sand"
                aria-label={`${r.title} tauschen`}
                onClick={() => onSwap(r.id)}
              >
                <RefreshCw size={16} />
              </button>
            )}
            {onRemove && (
              <button
                type="button"
                className="grid h-11 w-11 shrink-0 place-items-center rounded-full text-cocoa-muted active:bg-sand"
                aria-label={`${r.title} entfernen`}
                onClick={() => onRemove(r.id)}
              >
                <X size={17} />
              </button>
            )}
          </div>
        )
      }}
    />
  )
}
