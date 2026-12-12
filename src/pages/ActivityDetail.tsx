import { useMemo, type ReactNode } from 'react'
import { useParams } from 'react-router-dom'
import { Activity, Flame, Gauge as GaugeIcon, HeartPulse, Mountain, Timer, Zap } from 'lucide-react'
import { enter } from '../components/home/motion'
import { MetricCard, SeriesChart, ZoneBars } from '../components/health/Charts'
import { Hero, HeroPill, HeroStats, RouteLine, Tile } from '../components/health/ui'
import { ProgressHeader } from '../components/progress/ProgressHeader'
import { BigNum, Gauge } from '../components/ui/f2'
import { useHealthActivities } from '../hooks/useHealth'
import { useNutritionSettings } from '../hooks/useNutrition'
import {
  ACTIVITY_LABEL,
  ZONES,
  durationText,
  elevationProfile,
  estimateMaxHr,
  kmSplits,
  kmText,
  loadLabel,
  mmss,
  paceText,
  recoveryHours,
  routePath,
  trimp,
  zoneTimes,
} from '../lib/health'

const fmtTime = (s: number) => (s >= 3600 ? `${Math.floor(s / 3600)}:${mmss(s % 3600).padStart(5, '0')}` : mmss(s))

/** Eine Aktivität im Detail: Strecke, Belastung, Puls & Zonen, Tempo, Kilometer, Höhe. */
export default function ActivityDetail() {
  const { id } = useParams()
  const { data: list = [], isLoading } = useHealthActivities(365)
  const { data: settings } = useNutritionSettings()
  const a = list.find((x) => x.id === id)
  const maxHr = estimateMaxHr(settings?.age, list)

  const derived = useMemo(() => {
    if (!a) return null
    const splits = kmSplits(a.route, a.hr_series)
    return {
      zones: zoneTimes(a.hr_series, maxHr),
      load: trimp(a, maxHr),
      splits,
      elevation: elevationProfile(a.route),
      route: routePath(a.route, 340, 210, 12),
    }
  }, [a, maxHr])

  if (isLoading) return <div className="h-64 animate-pulse rounded-3xl bg-sand" />
  if (!a || !derived) return <p className="card text-sm text-cocoa-light">Aktivität nicht gefunden.</p>

  const isRide = a.type === 'ride' || a.type === 'row'
  const isSwim = a.type === 'swim'
  const stats: { label: string; value: string | null; icon: ReactNode }[] = [
    { label: 'Distanz', value: a.distance_m ? kmText(a.distance_m) : null, icon: <Activity size={14} /> },
    { label: 'Dauer', value: durationText(a.duration_s), icon: <Timer size={14} /> },
    { label: isRide ? 'Ø Tempo' : 'Ø Pace', value: paceText(a), icon: <GaugeIcon size={14} /> },
    { label: 'Ø Puls', value: a.avg_hr ? `${a.avg_hr} bpm` : null, icon: <HeartPulse size={14} /> },
    { label: 'Max. Puls', value: a.max_hr ? `${a.max_hr} bpm` : null, icon: <HeartPulse size={14} /> },
    { label: 'Kalorien', value: a.kcal ? `${Math.round(a.kcal)} kcal` : null, icon: <Flame size={14} /> },
    {
      label: 'Höhenmeter',
      value: a.elevation_m ? `${Math.round(a.elevation_m)} m` : null,
      icon: <Mountain size={14} />,
    },
    {
      label: 'Höchsttempo',
      value: a.max_speed ? `${(a.max_speed * 3.6).toLocaleString('de-DE', { maximumFractionDigits: 1 })} km/h` : null,
      icon: <GaugeIcon size={14} />,
    },
    { label: 'Schritte', value: a.steps ? a.steps.toLocaleString('de-DE') : null, icon: <Activity size={14} /> },
    {
      label: isRide ? 'Ø Trittfrequenz' : 'Ø Schrittfrequenz',
      value: a.avg_cadence ? `${a.avg_cadence} ${isRide ? 'U/min' : 'spm'}` : null,
      icon: <Activity size={14} />,
    },
    { label: 'Ø Leistung', value: a.avg_power ? `${Math.round(a.avg_power)} W` : null, icon: <Zap size={14} /> },
    { label: 'Max. Leistung', value: a.max_power ? `${Math.round(a.max_power)} W` : null, icon: <Zap size={14} /> },
  ].filter((s) => s.value)

  // Tempo: Laufen als min/km (kleiner = schneller → oben), Rad als km/h
  const speed = (a.speed_series ?? []).filter(([, v]) => v > 0.3)
  const paceData: [number, number][] = isRide
    ? speed.map(([t, v]) => [t, v * 3.6])
    : speed.map(([t, v]) => [t, Math.min(1200, 1000 / v)])
  const mainZone = derived.zones.indexOf(Math.max(...derived.zones)) + 1
  const fastest = derived.splits.filter((s) => s.meters >= 1000).reduce((m, s) => Math.min(m, s.seconds), Infinity)

  const top = new Set(['Distanz', 'Dauer', 'Ø Pace', 'Ø Tempo', 'Ø Puls'])
  const rest = stats.filter((x) => !top.has(x.label))
  const dateText = new Date(a.started_at).toLocaleString('de-DE', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  })

  const LOAD_MAX = 220
  let i = 2

  return (
    <div className="space-y-4">
      <ProgressHeader
        title={a.title || ACTIVITY_LABEL[a.type]}
        subtitle={`${dateText}${a.source ? ` · ${a.source}` : ''}`}
      />

      <Hero
        overline={ACTIVITY_LABEL[a.type]}
        value={a.distance_m ? kmText(a.distance_m).replace(' km', '') : durationText(a.duration_s)}
        unit={a.distance_m ? 'km' : undefined}
      >
        {derived.route && (
          <RouteLine d={derived.route} width={340} height={210} strokeWidth={3.5} dark className="mt-3 w-full" />
        )}
        <HeroStats>
          {a.distance_m ? <HeroPill value={durationText(a.duration_s)} label="Dauer" /> : null}
          {paceText(a) && (
            <HeroPill
              value={paceText(a)!.replace(/ (\/km|km\/h|\/100 m)$/, '')}
              label={isRide ? 'Ø km/h' : isSwim ? 'Ø /100 m' : 'Ø Pace /km'}
            />
          )}
          {a.avg_hr && <HeroPill value={a.avg_hr} label="Ø Puls" />}
          {!a.distance_m && a.kcal ? <HeroPill value={Math.round(a.kcal)} label="kcal" /> : null}
        </HeroStats>
      </Hero>

      {/* Belastung als Tacho, daneben die empfohlene Erholung */}
      <div className="grid grid-cols-2 gap-3" style={enter(i++)}>
        <Tile label="Belastung">
          <Gauge pct={derived.load / LOAD_MAX} width={132} stroke={11}>
            <BigNum value={derived.load} size="md" />
          </Gauge>
          <p className="text-center text-xs font-semibold text-cocoa-light">{loadLabel(derived.load)}</p>
        </Tile>
        <Tile label="Erholung">
          <BigNum value={recoveryHours(derived.load)} unit="Std." size="lg" className="mt-1" />
          <p className="text-xs leading-snug text-cocoa-light">bis zur nächsten harten Einheit</p>
          {a.hr_series && mainZone > 0 && (
            <p className="mt-auto text-xs text-cocoa-muted">
              Meist Zone {mainZone} · {ZONES[mainZone - 1].label}
            </p>
          )}
        </Tile>
      </div>

      {/* Weitere Werte als kleine dunkle Kachel (Abwechslung zwischen den weißen Diagrammen) */}
      {rest.length > 0 && (
        <section className="ink space-y-3 rounded-[24px] bg-cocoa p-4 text-bg dark:text-cocoa" style={enter(i++)}>
          <p className="text-[12px] font-semibold uppercase tracking-[0.06em] opacity-60">Details</p>
          <div className="grid grid-cols-3 gap-x-3 gap-y-4">
            {rest.map((x) => (
              <div key={x.label} className="min-w-0">
                <div className="truncate text-[12px] opacity-60">{x.label}</div>
                <div className="tabular mt-0.5 truncate text-[17px] font-bold leading-tight tracking-[-0.01em]">
                  {x.value}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {a.hr_series && a.hr_series.length > 1 && (
        <MetricCard
          title="Puls"
          index={i++}
          value={a.avg_hr ? `Ø ${a.avg_hr}` : undefined}
          unit={a.avg_hr ? 'bpm' : undefined}
          sub={a.max_hr ? `max. ${a.max_hr}` : undefined}
        >
          <SeriesChart data={a.hr_series} height={130} unit="bpm" label="Puls im Verlauf" xLabel={fmtTime} />
          <p className="pt-1 text-xs font-semibold text-cocoa-muted">Zeit in Pulszonen · Max-Puls {maxHr}</p>
          <ZoneBars times={derived.zones} />
        </MetricCard>
      )}

      {paceData.length > 1 && !isSwim && (
        <MetricCard title={isRide ? 'Geschwindigkeit' : 'Pace'} value={paceText(a) ?? undefined} index={i++}>
          <SeriesChart
            data={paceData}
            height={120}
            invert={!isRide}
            unit={isRide ? 'km/h' : '/km'}
            label={isRide ? 'Geschwindigkeit im Verlauf' : 'Pace im Verlauf'}
            xLabel={fmtTime}
            yLabel={(y) => (isRide ? `${Math.round(y)}` : mmss(y))}
          />
        </MetricCard>
      )}

      {derived.splits.length > 0 && (
        <MetricCard title="Kilometer" index={i++}>
          <div className="grid grid-cols-[2.75rem_1fr_3rem_3rem] items-center gap-x-2 gap-y-1.5 text-sm">
            <span className="text-[11px] text-cocoa-muted">km</span>
            <span className="text-[11px] text-cocoa-muted">{isRide ? 'Zeit' : 'Pace /km'}</span>
            <span className="text-right text-[11px] text-cocoa-muted">Ø bpm</span>
            <span className="text-right text-[11px] text-cocoa-muted">Höhe m</span>
            {derived.splits.map((s) => {
              const pace = s.seconds / (s.meters / 1000)
              const best = s.seconds === fastest
              return (
                <div key={s.km} className="contents">
                  <span className="tabular whitespace-nowrap font-semibold">
                    {s.meters < 1000 ? <span className="text-xs">+{s.meters} m</span> : s.km}
                  </span>
                  <span className="flex items-center gap-2">
                    <span className="tabular w-12 shrink-0">{isRide ? fmtTime(s.seconds) : mmss(pace)}</span>
                    <span className="h-2 flex-1 overflow-hidden rounded-full bg-sand">
                      <span
                        className={`anim-grow-x block h-full rounded-full ${best ? 'bg-brand' : 'bg-cocoa-muted/45'}`}
                        style={{ width: `${Math.min(100, ((fastest === Infinity ? pace : fastest) / pace) * 100)}%` }}
                      />
                    </span>
                  </span>
                  <span className="tabular text-right text-cocoa-light">{s.hr ?? '–'}</span>
                  <span className="tabular text-right text-cocoa-light">
                    {s.elevation != null ? `${s.elevation > 0 ? '+' : ''}${s.elevation}` : '–'}
                  </span>
                </div>
              )
            })}
          </div>
        </MetricCard>
      )}

      {derived.splits.length === 0 && a.laps && a.laps.length > 1 && (
        <MetricCard title="Runden" index={i++}>
          {(() => {
            const laps = a.laps!.map((l) => l.end_s - l.start_s)
            const longest = Math.max(1, ...laps)
            const best = Math.min(...laps)
            return (
              <div className="grid grid-cols-[3.5rem_1fr_auto] items-center gap-x-2 gap-y-1.5 text-sm">
                {a.laps!.map((l, k) => (
                  <div key={k} className="contents">
                    <span className="text-cocoa-light">Runde {k + 1}</span>
                    <span className="h-2 overflow-hidden rounded-full bg-sand">
                      <span
                        className={`anim-grow-x block h-full rounded-full ${laps[k] === best ? 'bg-brand' : 'bg-cocoa-muted/45'}`}
                        style={{ width: `${(laps[k] / longest) * 100}%` }}
                      />
                    </span>
                    <span className="tabular text-right">
                      {fmtTime(laps[k])}
                      {l.length_m ? <span className="text-cocoa-muted"> · {kmText(l.length_m)}</span> : null}
                    </span>
                  </div>
                ))}
              </div>
            )
          })()}
        </MetricCard>
      )}
      {derived.elevation.length > 1 && (
        <MetricCard
          title="Höhenprofil"
          index={i++}
          value={a.elevation_m ? Math.round(a.elevation_m) : undefined}
          unit="m"
          sub="bergauf"
        >
          <SeriesChart
            data={derived.elevation}
            height={100}
            unit="m"
            label="Höhenprofil"
            xLabel={(x) => `${x.toLocaleString('de-DE', { maximumFractionDigits: 1 })} km`}
            yLabel={(y) => `${Math.round(y)}`}
          />
        </MetricCard>
      )}

      {a.power_series && a.power_series.length > 1 && (
        <MetricCard title="Leistung" value={`Ø ${Math.round(a.avg_power ?? 0)}`} unit="W" index={i++}>
          <SeriesChart
            data={a.power_series}
            height={110}
            unit="W"
            label="Leistung im Verlauf"
            xLabel={fmtTime}
            yLabel={(y) => `${Math.round(y)}`}
          />
        </MetricCard>
      )}
    </div>
  )
}
