import { useNavigate } from 'react-router-dom'
import { ChevronRight, Play, Plus } from 'lucide-react'
import { Sheet } from '../workout/Sheet'
import { Label } from '../ui/f2'
import { estimateMinutes } from '../../lib/home'
import { shiftDate } from '../../lib/day'
import type { PlanWithExercises } from '../../types'

export function lastDoneLabel(date: string | null | undefined, today: string): string {
  if (!date) return 'Noch nie trainiert'
  if (date === shiftDate(today, -1)) return 'Zuletzt gestern'
  const days = Math.round((Date.parse(today) - Date.parse(date)) / 86400000)
  if (days <= 0) return 'Zuletzt heute'
  if (days < 14) return `Zuletzt vor ${days} Tagen`
  return `Zuletzt vor ${Math.round(days / 7)} Wochen`
}

/**
 * Bottom-Sheet „Trainingstag wählen“ (anderer Trainingstag / trotzdem trainieren). Mit `inPlan`
 * stehen die Trainingstage des aktiven Plans oben, alle anderen darunter – startbar, aber nie vorgeschlagen.
 */
export function PlanPickerSheet({
  plans,
  highlightId,
  highlightLabel = 'Vorschlag',
  exerciseCount,
  lastDone,
  today,
  busy,
  onPick,
  onClose,
  inPlan,
  programName,
}: {
  plans: PlanWithExercises[]
  highlightId: string | null
  highlightLabel?: string
  exerciseCount: (p: PlanWithExercises) => number
  lastDone: Map<string, string | null>
  today: string
  busy: boolean
  onPick: (p: PlanWithExercises) => void
  onClose: () => void
  /** Trainingstage des aktiven Plans (fehlt = keine Gruppen) */
  inPlan?: ReadonlySet<string>
  /** Name des aktiven Plans (Überschrift der ersten Gruppe) */
  programName?: string | null
}) {
  const navigate = useNavigate()
  const mine = inPlan ? plans.filter((p) => inPlan.has(p.id)) : plans
  const others = inPlan ? plans.filter((p) => !inPlan.has(p.id)) : []
  const grouped = !!inPlan && others.length > 0 && mine.length > 0

  const row = (p: PlanWithExercises) => {
    const n = exerciseCount(p)
    const hl = p.id === highlightId
    return (
      <button
        key={p.id}
        className={`flex w-full items-center gap-3 rounded-2xl p-3 text-left transition active:scale-[0.98] ${
          hl ? 'bg-cream ring-2 ring-cocoa' : 'bg-cream'
        }`}
        disabled={busy}
        onClick={() => {
          onClose()
          onPick(p)
        }}
      >
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-brand text-on-brand">
          <Play size={16} className="ml-0.5 fill-current" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate font-semibold">{p.name}</span>
          <span className="tabular block truncate text-xs text-cocoa-light">
            {n} {n === 1 ? 'Übung' : 'Übungen'}
            {n > 0 && ` · ~${estimateMinutes(n)} Min`} · {lastDoneLabel(lastDone.get(p.id), today)}
          </span>
        </span>
        {hl ? (
          <span className="shrink-0 rounded-[8px] bg-cocoa px-2 py-0.5 text-[10px] font-semibold text-bg">
            {highlightLabel}
          </span>
        ) : (
          <ChevronRight size={16} className="shrink-0 text-cocoa-muted" />
        )}
      </button>
    )
  }

  return (
    <Sheet title="Trainingstag wählen" onClose={onClose}>
      <div className="space-y-2">
        {grouped && <Label className="px-1">{programName ? `Aus „${programName}“` : 'Aus deinem Plan'}</Label>}
        {mine.map(row)}
        {grouped && <Label className="px-1 pt-3">Andere Trainingstage</Label>}
        {others.map(row)}
        <button
          type="button"
          className="press flex h-[52px] w-full items-center justify-center gap-2 rounded-full bg-cream text-[15px] font-semibold"
          onClick={() => navigate('/plans?new=1')}
        >
          <Plus size={17} strokeWidth={2.5} /> Trainingstag hinzufügen
        </button>
      </div>
    </Sheet>
  )
}
