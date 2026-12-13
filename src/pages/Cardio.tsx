import { useHeroBuddy } from '../components/home/useHeroBuddy'
import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ChevronRight } from 'lucide-react'
import { enter } from '../components/home/motion'
import { ProgressHeader, SectionLabel } from '../components/progress/ProgressHeader'
import {
  Capsules,
  Group,
  GroupRow,
  Hero,
  HeroChip,
  HeroPill,
  HeroStats,
  IconBox,
  RouteLine,
  Tile,
} from '../components/health/ui'
import { BigNum } from '../components/ui/f2'
import { ActivityIcon } from '../components/health/ActivityIcon'
import { useHealthActivities } from '../hooks/useHealth'
import { localDate, shiftDate, dayLabel, actDay } from '../lib/day'
import { weekDates } from '../lib/home'
import { ACTIVITY_LABEL, activityBests, cardioSummary, durationText, kmText, paceText, routePath } from '../lib/health'
import type { ActivityType, HealthActivity } from '../types'

const km = (m: number) => (m / 1000).toLocaleString('de-DE', { maximumFractionDigits: m >= 10000 ? 1 : 2 })

/** Fortschritt → Ausdauer: Läufe, Radtouren & Co. von der Uhr. */
export default function Cardio() {
  const heroBuddy = useHeroBuddy('cardio')
  const { data: list = [], isLoading } = useHealthActivities(365)
  const [type, setType] = useState<ActivityType | 'all'>('all')
  const [all, setAll] = useState(false)
  const navigate = useNavigate()
  const today = localDate()
  const week = weekDates(today)
  const types = useMemo(() => [...new Set(list.map((a) => a.type))], [list])
  const shown = type === 'all' ? list : list.filter((a) => a.type === type)
  const thisWeek = cardioSummary(shown, week[0], week[6])
  const lastWeek = cardioSummary(shown, shiftDate(week[0], -7), shiftDate(week[6], -7))
  const month = cardioSummary(shown, shiftDate(today, -29), today)
  // Bestwerte: gewählte Sportart, bei „Alle" die häufigste
  const bestType =
    type !== 'all'
      ? type
      : (types.map((t) => ({ t, n: list.filter((x) => x.type === t).length })).sort((x, y) => y.n - x.n)[0]?.t ?? null)
  const bests = bestType ? activityBests(list, bestType) : null

  // Kilometer der letzten 8 Wochen
  const weeks = Array.from({ length: 8 }, (_, i) => {
    const from = shiftDate(week[0], -7 * (7 - i))
    const w = cardioSummary(shown, from, shiftDate(from, 6))
    return { from, km: w.distance_m / 1000 }
  })
  const trend =
    lastWeek.distance_m > 0
      ? Math.round(((thisWeek.distance_m - lastWeek.distance_m) / lastWeek.distance_m) * 100)
      : null

  const LIST = 12
  const visible = all ? shown.slice(0, 60) : shown.slice(0, LIST)

  return (
    <div className="space-y-4">
      <ProgressHeader title="Ausdauer" subtitle="Von deiner Uhr" />

      {types.length > 1 && (
        <div className="-mx-4 flex gap-2 overflow-x-auto px-4 [scrollbar-width:none]" style={enter(1)}>
          {(['all', ...types] as const).map((t) => (
            <button
              key={t}
              onClick={() => setType(t)}
              aria-pressed={type === t}
              className={`h-9 shrink-0 rounded-[10px] px-4 text-[13px] font-semibold transition-colors duration-200 active:scale-95 ${
                type === t ? 'bg-cocoa text-bg' : 'bg-cream text-cocoa-light'
              }`}
            >
              {t === 'all' ? 'Alle' : ACTIVITY_LABEL[t]}
            </button>
          ))}
        </div>
      )}

      <Hero
        buddy={heroBuddy}
        index={2}
        overline="Strecke · diese Woche"
        value={km(thisWeek.distance_m)}
        unit="km"
        right={
          trend != null && (
            <HeroChip accent={trend > 0}>
              {trend > 0 ? '+' : trend < 0 ? '−' : '±'}
              {Math.abs(trend)} % zur Vorwoche
            </HeroChip>
          )
        }
      >
        <Capsules
          dark
          className="mt-5"
          height={72}
          values={weeks.map((w) => w.km)}
          labels={weeks.map((w, i) =>
            i === 7 ? 'jetzt' : i % 2 === 1 ? `${Number(w.from.slice(8))}.${Number(w.from.slice(5, 7))}.` : '',
          )}
          ariaLabel="Kilometer pro Woche, letzte 8 Wochen"
        />
        <HeroStats>
          <HeroPill value={thisWeek.count} label={thisWeek.count === 1 ? 'Einheit' : 'Einheiten'} />
          <HeroPill value={durationText(thisWeek.duration_s)} label="Zeit" />
          <HeroPill value={`${km(month.distance_m)} km`} label="30 Tage" />
        </HeroStats>
      </Hero>

      {/* Bestwerte: „Längste" als kleine dunkle Kachel */}
      {bests && bestType && (
        <div className="grid grid-cols-2 gap-3" style={enter(3)}>
          <button
            type="button"
            onClick={() => navigate(`/cardio/${bests.longest.id}`)}
            className="ink press flex w-full flex-col gap-2.5 rounded-[24px] bg-cocoa p-4 text-left text-bg dark:text-cocoa"
          >
            <span className="flex min-h-[20px] w-full items-center justify-between gap-2">
              <span className="truncate text-[12px] font-semibold uppercase tracking-[0.06em] opacity-60">Längste</span>
              <ChevronRight size={15} className="shrink-0 opacity-60" />
            </span>
            <BigNum value={kmText(bests.longest.distance_m).replace(' km', '')} unit="km" />
            <span className="truncate text-xs opacity-60">
              {type === 'all' && `${ACTIVITY_LABEL[bestType]} · `}
              {dayLabel(actDay(bests.longest.started_at))}
            </span>
          </button>
          {bests.fastest ? (
            <Tile label="Schnellste" onClick={() => navigate(`/cardio/${bests.fastest!.id}`)}>
              <BigNum
                value={paceText(bests.fastest)?.split(' ')[0] ?? '–'}
                unit={paceText(bests.fastest)?.split(' ')[1]}
              />
              <span className="truncate text-xs text-cocoa-light">
                {kmText(bests.fastest.distance_m)} · {dayLabel(actDay(bests.fastest.started_at))}
              </span>
            </Tile>
          ) : (
            <span />
          )}
        </div>
      )}

      <section style={enter(4)}>
        <SectionLabel right={<span className="tabular text-xs text-cocoa-muted">{shown.length}</span>}>
          Aktivitäten
        </SectionLabel>
        {isLoading ? (
          <div className="h-40 animate-pulse rounded-[24px] bg-sand" />
        ) : shown.length === 0 ? (
          <p className="card text-sm text-cocoa-light">Noch keine Aktivitäten von deiner Uhr.</p>
        ) : (
          <Group>
            {visible.map((a) => (
              <ActivityRow key={a.id} a={a} onOpen={() => navigate(`/cardio/${a.id}`)} />
            ))}
            {shown.length > LIST && (
              <button
                className="min-h-[2.75rem] w-full px-4 py-2.5 text-left text-sm font-semibold text-brand"
                onClick={() => setAll((v) => !v)}
              >
                {all ? 'Weniger anzeigen' : `Alle ${Math.min(60, shown.length)} anzeigen`}
              </button>
            )}
          </Group>
        )}
      </section>
    </div>
  )
}

function ActivityRow({ a, onOpen }: { a: HealthActivity; onOpen: () => void }) {
  const d = routePath(a.route, 40, 40, 5)
  return (
    <GroupRow
      onClick={onOpen}
      leading={
        <IconBox>
          {d ? (
            <RouteLine d={d} width={40} height={40} strokeWidth={1.8} className="h-10 w-10 text-cocoa" />
          ) : (
            <ActivityIcon type={a.type} size={20} className="text-cocoa" />
          )}
        </IconBox>
      }
      title={a.title || ACTIVITY_LABEL[a.type]}
      sub={
        <span className="tabular">
          {[dayLabel(actDay(a.started_at)), a.distance_m ? kmText(a.distance_m) : durationText(a.duration_s)]
            .filter(Boolean)
            .join(' · ')}
        </span>
      }
      right={
        <span className="shrink-0 text-right">
          <span className="tabular block text-sm font-semibold">{paceText(a) ?? durationText(a.duration_s)}</span>
          <span className="tabular block text-xs text-cocoa-muted">
            {a.distance_m ? durationText(a.duration_s) : a.avg_hr ? `Ø ${a.avg_hr} bpm` : ''}
          </span>
        </span>
      }
    />
  )
}
