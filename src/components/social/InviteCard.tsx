import type { CSSProperties } from 'react'
import { CalendarClock, ChefHat, Drumstick, MessageCircle, Swords, UserPlus } from 'lucide-react'
import type { FeedWorld } from '../community/communityUtils'

/** Hauptkarte ohne Freunde: was man gemeinsam bekommt + ein Knopf zum Einladen. */
export function InviteCard({ world, onAdd, style }: { world: FeedWorld; onAdd: () => void; style?: CSSProperties }) {
  const items =
    world === 'food'
      ? [
          { Icon: Drumstick, title: 'Eiweiß-Duell', text: 'Wer schafft öfter sein Ziel?' },
          { Icon: ChefHat, title: 'Rezepte teilen', text: 'Mit einem Tipp nachkochen' },
          { Icon: MessageCircle, title: 'Aktivitäten', text: 'Erfolge feiern' },
        ]
      : [
          { Icon: Swords, title: 'Wochen-Duell', text: 'Punkte für jedes Training' },
          { Icon: CalendarClock, title: 'Gym-Treff', text: 'Sagt euch, wann ihr geht' },
          { Icon: MessageCircle, title: 'Aktivitäten', text: 'Rekorde feiern, kommentieren' },
        ]
  return (
    <section className="hero bg-cocoa p-5 text-bg dark:bg-sand-light dark:text-cocoa" style={style}>
      <p className="text-[13px] font-medium text-bg/60 dark:text-cocoa-light">Noch keine Freunde</p>
      <h2 className="mt-1 text-[28px] font-bold leading-[1.1] tracking-[-0.035em]">
        {world === 'food' ? 'Zusammen isst es sich besser' : 'Zusammen trainiert es sich besser'}
      </h2>
      <ul className="mt-4 space-y-1">
        {items.map(({ Icon, title, text }, i) => (
          <li
            key={title}
            className="anim-rise flex items-center gap-3 py-1.5"
            style={{ animationDelay: `${150 + i * 60}ms` }}
          >
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-bg/10 dark:bg-white/10">
              <Icon size={17} />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[15px] font-semibold leading-tight">{title}</span>
              <span className="block truncate text-[13px] text-bg/60 dark:text-cocoa-light">{text}</span>
            </span>
          </li>
        ))}
      </ul>
      <button className="btn-primary mt-4 h-[54px] w-full gap-2 text-base" onClick={onAdd}>
        <UserPlus size={18} />
        Freund einladen
      </button>
    </section>
  )
}
