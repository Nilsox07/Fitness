import { Check } from 'lucide-react'
import type { Quest } from '../lib/xp'
import { Label } from './ui/f2'

/** Eine Quest: runder Haken (Akzent, wenn erledigt), Text, XP und – solange offen – ein Füllbalken. */
export function QuestRow({ q }: { q: Quest }) {
  return (
    <li className="flex items-center gap-3 py-2.5">
      <span
        className={`grid h-6 w-6 shrink-0 place-items-center rounded-full transition-colors duration-200 ${
          q.done ? 'anim-check bg-brand text-on-brand' : 'bg-sand text-transparent'
        }`}
      >
        <Check size={13} strokeWidth={3} />
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex items-baseline justify-between gap-2 text-sm">
          <span className={`truncate ${q.done ? 'text-cocoa-light' : 'font-medium text-cocoa'}`}>{q.label}</span>
          <span className="tabular shrink-0 text-xs text-cocoa-muted">+{q.xp} XP</span>
        </div>
        {!q.done && (
          <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-sand">
            <div
              className="anim-grow-x h-full rounded-full bg-brand"
              style={{ width: `${Math.max(0, Math.min(100, q.progress))}%` }}
            />
          </div>
        )}
      </div>
    </li>
  )
}

/** Tages- und Wochen-Quests als zwei Listen mit Beschriftung (ohne graue Box). */
export function QuestGroups({ daily, weekly }: { daily: Quest[]; weekly: Quest[] }) {
  const groups = [
    { title: 'Tages-Quests', list: daily },
    { title: 'Wochen-Quests', list: weekly },
  ].filter((g) => g.list.length > 0)
  return (
    <div className="space-y-3">
      {groups.map((g) => (
        <div key={g.title}>
          <div className="flex items-baseline justify-between">
            <Label>{g.title}</Label>
            <span className="tabular text-xs text-cocoa-muted">
              {g.list.filter((q) => q.done).length}/{g.list.length}
            </span>
          </div>
          <ul className="divide-y divide-sand">
            {g.list.map((q) => (
              <QuestRow key={q.id} q={q} />
            ))}
          </ul>
        </div>
      ))}
    </div>
  )
}
