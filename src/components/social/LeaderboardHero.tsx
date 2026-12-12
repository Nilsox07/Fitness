import { useMemo, useState, type CSSProperties } from 'react'
import { Check, ChevronDown, Hand } from 'lucide-react'
import { Label } from '../ui/f2'
import { Buddy } from '../buddy/Buddy'
import { useBuddySkin } from '../buddy/useBuddy'
import { shortName } from '../community/communityUtils'
import { accessoryProps } from '../../lib/seasonBadges'
import { buddyLook, type Person } from './format'
import { FITNESS, FOOD, metricText, metricValue, type Metric } from './LeaderboardSection'

// F2: keine Medaillenfarben – Platz 1 im Akzent, die Säulen zeigen die Reihenfolge
const PLACE = [
  { ring: 'ring-brand', tone: 'text-brand', h: 'h-20' },
  { ring: 'ring-sand-dark', tone: 'text-cocoa', h: 'h-14' },
  { ring: 'ring-sand-dark', tone: 'text-cocoa', h: 'h-10' },
]

/**
 * Bestenliste als Karussell-Karte: Podest mit Buddys für die Top 3,
 * darunter weitere Plätze. Kategorie über eine Auswahl – kein zweites Wischen.
 */
export function LeaderboardHero({
  people,
  meId,
  today,
  withFood,
  kudosGiven,
  onKudos,
  style,
}: {
  people: Person[]
  meId: string
  today: string
  withFood: boolean
  kudosGiven: Set<string>
  onKudos: (userId: string) => void
  style?: CSSProperties
}) {
  const mySkin = useBuddySkin()
  const options: { id: Metric; label: string }[] = [
    ...FITNESS,
    ...(withFood ? FOOD.filter((f) => f.id !== 'level') : []),
  ]
  const [metric, setMetric] = useState<Metric>('monthly_prs')
  const [menu, setMenu] = useState(false)
  const val = (u: Person) => metricValue(metric, u, meId, today)
  const ranked = useMemo(
    () => [...people].sort((a, b) => metricValue(metric, b, meId, today) - metricValue(metric, a, meId, today)),
    [people, metric, meId, today],
  )
  // Gleichstand = geteilter Platz (1, 1, 3 …)
  const rankOf = (u: Person) => 1 + ranked.filter((x) => val(x) > val(u)).length
  const top = ranked.slice(0, 3)
  const rest = ranked.slice(3)
  // Podest-Reihenfolge: 2 – 1 – 3 (Farbe & Höhe nach echtem Platz)
  const podium = [top[1], top[0], top[2]].map((u) => (u ? { u, place: Math.min(rankOf(u), 3) - 1 } : null))
  const current = options.find((o) => o.id === metric)?.label ?? ''

  const name = (u: Person) => (u.user_id === meId ? 'Du' : shortName(u.display_name, 'Athlet'))

  return (
    <section className="card relative flex flex-col gap-4" style={style}>
      <div className="relative flex items-center justify-between gap-2">
        <Label>Bestenliste</Label>
        <button
          type="button"
          onClick={() => setMenu((m) => !m)}
          aria-haspopup="listbox"
          aria-expanded={menu}
          className="-my-1 flex h-10 items-center gap-1.5 rounded-[10px] bg-sand pl-3.5 pr-2.5 text-sm font-semibold transition active:scale-95"
        >
          {current}
          <ChevronDown size={15} className={`transition-transform duration-200 ${menu ? 'rotate-180' : ''}`} />
        </button>
      </div>

      {/* Auswahl öffnet sich über die Kartenbreite (statt der System-Auswahl) */}
      {menu && (
        <>
          <button
            type="button"
            aria-label="Auswahl schließen"
            className="absolute inset-0 z-10 cursor-default"
            onClick={() => setMenu(false)}
          />
          <ul
            role="listbox"
            aria-label="Kategorie"
            className="anim-fade absolute inset-x-3 top-[3.75rem] z-20 grid grid-cols-2 gap-1 overflow-hidden rounded-2xl bg-cream p-1.5 shadow-xl ring-1 ring-sand-dark/60"
          >
            {options.map((o) => {
              const on = o.id === metric
              return (
                <li key={o.id}>
                  <button
                    type="button"
                    role="option"
                    aria-selected={on}
                    onClick={() => {
                      setMetric(o.id)
                      setMenu(false)
                    }}
                    className={`flex min-h-[44px] w-full items-center justify-between gap-1 rounded-xl px-3 py-2.5 text-left text-sm font-semibold transition ${
                      on ? 'bg-cocoa text-bg' : 'active:bg-sand'
                    }`}
                  >
                    {o.label}
                    {on && <Check size={16} strokeWidth={3} />}
                  </button>
                </li>
              )
            })}
          </ul>
        </>
      )}

      {/* Podest */}
      <div className="relative grid grid-cols-3 items-end gap-2">
        {podium.map((p, i) =>
          p ? (
            <div key={p.u.user_id} className="flex min-w-0 flex-col items-center text-center">
              {(() => {
                const look = buddyLook(p.u, p.u.user_id === meId, mySkin, today)
                const big = p.place === 0
                return (
                  <span
                    className={`grid place-items-center rounded-full bg-sand ring-[3px] ${PLACE[p.place].ring}`}
                    style={{ width: big ? 76 : 60, height: big ? 76 : 60 }}
                  >
                    <Buddy
                      size={big ? 72 : 56}
                      stage={look.stage}
                      mood={p.place === 0 ? 'proud' : look.mood}
                      skin={look.skin}
                      variant={look.variant}
                      {...accessoryProps(look.accessory)}
                      animate={big}
                    />
                  </span>
                )
              })()}
              <span className="mt-1.5 w-full truncate text-sm font-semibold">{name(p.u)}</span>
              <span className="tabular text-xs text-cocoa-light">
                {metricText(metric, metricValue(metric, p.u, meId, today))}
              </span>
              <div
                className={`anim-grow-y mt-2 flex w-full flex-col items-center justify-start rounded-t-2xl bg-sand pt-1.5 ${PLACE[p.place].h}`}
                style={{ animationDelay: `${120 + i * 70}ms` }}
              >
                <span className={`tabular text-lg font-black ${PLACE[p.place].tone}`}>{p.place + 1}</span>
                {p.u.user_id !== meId && (
                  <button
                    className="mt-0.5 grid h-7 w-7 place-items-center rounded-full bg-cream text-cocoa transition active:scale-90 disabled:opacity-40"
                    onClick={() => onKudos(p.u.user_id)}
                    disabled={kudosGiven.has(p.u.user_id)}
                    aria-label={`Kudos an ${name(p.u)}`}
                  >
                    <Hand size={12} />
                  </button>
                )}
              </div>
            </div>
          ) : (
            <div key={i} />
          ),
        )}
      </div>

      {rest.length > 0 && (
        <ol className="relative space-y-1.5">
          {rest.map((u) => (
            <li key={u.user_id} className="flex min-h-[48px] items-center gap-3 rounded-2xl bg-sand px-3 py-1.5">
              <span className="tabular w-5 text-center text-sm font-bold text-cocoa-muted">{rankOf(u)}</span>
              <span className="min-w-0 flex-1 truncate text-sm font-semibold">{name(u)}</span>
              <span className="tabular text-sm">{metricText(metric, metricValue(metric, u, meId, today))}</span>
              {u.user_id !== meId && (
                <button
                  className="grid h-9 w-9 place-items-center rounded-full bg-cream transition active:scale-90 disabled:opacity-40"
                  onClick={() => onKudos(u.user_id)}
                  disabled={kudosGiven.has(u.user_id)}
                  aria-label={`Kudos an ${name(u)}`}
                >
                  <Hand size={14} />
                </button>
              )}
            </li>
          ))}
        </ol>
      )}

      {(metric === 'weekly_volume' || metric === 'monthly_prs') && (
        <p className="relative mt-auto text-xs leading-snug text-cocoa-muted">
          {metric === 'monthly_prs'
            ? 'Neue Bestleistungen diesen Monat – fair für jedes Niveau.'
            : 'Hängt vom Kraftniveau ab – fairer ist „Fortschritt“.'}
        </p>
      )}
    </section>
  )
}
