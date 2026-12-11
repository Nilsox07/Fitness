import { useHeroBuddy } from '../components/home/useHeroBuddy'
import { useMemo } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { enter } from '../components/home/motion'
import { ProgressHeader, SectionLabel } from '../components/progress/ProgressHeader'
import { Capsules, Group, GroupRow, HERO_SUB, Hero, HeroChip, IconBox, Stat } from '../components/health/ui'
import { Hypnogram, MetricCard, RangeBar, STAGE_BG, SeriesChart, StatusChip } from '../components/health/Charts'
import { BigNum, Gauge, RecoveryScale, VFill } from '../components/ui/f2'
import { FactorChips, ReadinessFactors } from '../components/health/ReadinessFactors'
import { WeekPicker } from '../components/ui/WeekPicker'
import { InfoTip } from '../components/ui/InfoTip'
import { useHealthActivities, useHealthDaily, useHealthSleep } from '../hooks/useHealth'
import { useAllSets } from '../hooks/useWorkouts'
import { useToday } from '../hooks/useToday'
import { STAGE, hoursText, missingReadinessInputs, sleepScore, sleepStats } from '../lib/health'
import { loadByDay, readinessOn } from '../lib/insights'
import { dayLabel, localDate, shiftDate } from '../lib/day'
import { useUserPrefs } from '../hooks/usePrefsSync'
import { useSleepPlan } from '../hooks/useRecovery'
import { SleepPlanCard } from '../components/health/SleepPlanCard'
import { NotebookPen } from 'lucide-react'

const clock = (iso: string) => new Date(iso).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' })

/** Fortschritt → Schlaf & Erholung: Tag wählen, Tagesform mit Einflüssen, die Nacht im Detail, Verlauf. */
export default function Sleep() {
  const heroBuddy = useHeroBuddy('sleep')
  const navigate = useNavigate()
  const NEED_MIN = useUserPrefs().prefs.sleepGoalMin
  const plan = useSleepPlan()
  const t = useToday()
  const { data: nights = [], isLoading } = useHealthSleep(30)
  const { data: daily = [] } = useHealthDaily(30)
  const { data: activities } = useHealthActivities(30)
  const { data: allSets } = useAllSets()
  const [params, setParams] = useSearchParams()
  const today = localDate()
  const minDate = shiftDate(today, -29)
  const pick = params.get('d')
  const selDate = pick && pick <= today && pick >= minDate ? pick : today
  const isToday = selDate === today
  const setDay = (d: string) => setParams(d === today ? {} : { d }, { replace: true })

  const byDate = useMemo(() => new Map(nights.map((n) => [n.date, n])), [nights])
  const night = byDate.get(selDate) ?? null
  const score = night ? sleepScore(night, NEED_MIN) : null
  const stats = sleepStats(nights.filter((n) => n.date > shiftDate(today, -14)))
  const dayOf = daily.find((d) => d.date === selDate)

  // Heute: volle Tagesform (mit Ernährung & Zyklus). Frühere Tage: aus Uhr- und Trainingsdaten nachgerechnet.
  const load = useMemo(
    () =>
      loadByDay(
        activities ?? [],
        (allSets ?? []).filter((s) => s.set_type !== 'warmup' && (s.reps ?? 0) > 0).map((s) => s.date),
      ),
    [activities, allSets],
  )
  const r = isToday ? t.readiness : readinessOn(selDate, daily, night, load, NEED_MIN)
  const missingIn = t.caps ? missingReadinessInputs(t.caps) : []

  const days = Array.from({ length: 14 }, (_, i) => shiftDate(today, i - 13))
  const night14 = days.map((d) => byDate.get(d)?.asleep_min ?? null)
  const nightDate = night
    ? new Date(night.date + 'T00:00:00').toLocaleDateString('de-DE', {
        weekday: 'short',
        day: 'numeric',
        month: 'short',
      })
    : ''
  let i = 3

  return (
    <div className="space-y-4">
      <ProgressHeader title="Schlaf" subtitle="Von deiner Uhr" />

      {/* Tag wählen – wie in Ernährung: Ring = Schlaf im Verhältnis zum Ziel */}
      <div style={enter(1)}>
        <WeekPicker
          date={selDate}
          today={today}
          minDate={minDate}
          onChange={setDay}
          progressFor={(d) => {
            const n = byDate.get(d)
            return n ? Math.min(1, n.asleep_min / NEED_MIN) : null
          }}
          describe={(d) => {
            const n = byDate.get(d)
            return n ? `${hoursText(n.asleep_min)} Schlaf` : null
          }}
        />
      </div>

      {/* Tagesform als Tacho, darunter Rat und die stärksten Einflüsse */}
      <Hero
        buddy={heroBuddy}
        index={2}
        overline={`Tagesform · ${isToday ? 'heute' : dayLabel(selDate, today)}`}
        right={r && <HeroChip>{r.level.charAt(0).toUpperCase() + r.level.slice(1)}</HeroChip>}
      >
        {r ? (
          <>
            <div className="pt-3">
              <Gauge
                pct={r.score / 100}
                width={220}
                stroke={16}
                trackClass="stroke-bg/[0.14] dark:stroke-white/10"
                barClass="stroke-brand"
              >
                <p className="tabular text-[46px] font-bold leading-none tracking-[-0.045em]">{r.score}</p>
                <p className={`mt-1 text-[13px] ${HERO_SUB}`}>von 100</p>
              </Gauge>
            </div>
            <p className="mt-4 text-center text-[15px] font-semibold leading-snug">
              {isToday ? r.advice : 'So erholt warst du an diesem Morgen.'}
            </p>
            <div className="flex justify-center">
              <FactorChips r={r} />
            </div>
            {isToday && (
              <div className="mt-4 space-y-2 border-t border-bg/10 pt-3 dark:border-white/10">
                <span className="flex items-baseline justify-between text-[13px]">
                  <span className="font-semibold">Erholung</span>
                  <span className={HERO_SUB}>{t.recovery.label}</span>
                </span>
                <RecoveryScale value={t.recovery.value} dark />
                <p className={`text-xs ${HERO_SUB}`}>{t.recovery.text}</p>
              </div>
            )}
          </>
        ) : (
          <p className="mt-2 text-[17px] font-semibold leading-snug">
            {t.caps?.known && !t.caps.has.sleep && !t.caps.has.hrv && !t.caps.has.restingHr
              ? 'Deine Uhr liefert dafür keine Werte.'
              : isToday
                ? 'Noch keine Nacht aufgezeichnet.'
                : 'Für diesen Tag fehlen Werte deiner Uhr.'}
          </p>
        )}
      </Hero>

      {isToday && plan && (
        <div style={enter(i++)}>
          <SleepPlanCard plan={plan} />
        </div>
      )}

      {r && r.factors.length > 0 && (
        <section style={enter(i++)}>
          <SectionLabel>Was deine Tagesform beeinflusst</SectionLabel>
          <ReadinessFactors r={r} />
          {(!isToday || missingIn.length > 0) && (
            <InfoTip
              className="mt-2 px-1 text-[11px] text-cocoa-muted"
              info={[
                !isToday &&
                  'Für frühere Tage zählen nur Uhr- und Trainingswerte – Essen, Trinken und Zyklus nur heute.',
                missingIn.length > 0 &&
                  `Nicht von deiner Uhr gemessen: ${missingIn.join(', ')} – die Tagesform nutzt die übrigen Werte.`,
              ]
                .filter(Boolean)
                .join(' ')}
            >
              {isToday ? 'Nicht alle Werte gemessen' : 'Nachgerechnet aus deiner Uhr'}
            </InfoTip>
          )}
        </section>
      )}

      {isLoading ? (
        <div className="h-64 animate-pulse rounded-[24px] bg-sand" />
      ) : !night || !score ? (
        <p className="card text-sm text-cocoa-light">
          {t.caps?.known && !t.caps.has.sleep
            ? 'Deine Uhr gibt keinen Schlaf an Health Connect weiter. Manche Uhren können das nur mit ihrer eigenen App – dort ggf. „Mit Health Connect teilen“ für Schlaf einschalten.'
            : 'Keine Schlafdaten für diese Nacht.'}
        </p>
      ) : (
        <>
          <MetricCard
            title={`Nacht · ${nightDate}`}
            index={i++}
            right={
              <span className="tabular text-xs text-cocoa-muted">
                {clock(night.start_at)} – {clock(night.end_at)}
              </span>
            }
          >
            <div className="flex items-end justify-between gap-4">
              <div className="min-w-0">
                <BigNum value={hoursText(night.asleep_min).replace(' h', '')} unit="h" size="lg" />
                <p className="mt-1.5 truncate text-xs text-cocoa-light">
                  geschlafen{night.in_bed_min ? ` · ${hoursText(night.in_bed_min)} im Bett` : ''}
                </p>
              </div>
              {score.detailed && (
                <div className="shrink-0 text-right">
                  <BigNum value={score.score} size="lg" />
                  <p className="mt-1.5 text-xs font-semibold text-cocoa-light">{score.label}</p>
                </div>
              )}
            </div>
            {!score.detailed && (
              <p className="rounded-2xl bg-sand px-3 py-2 text-xs text-cocoa-light">
                Deine Uhr liefert keine Schlafphasen – du siehst nur Dauer und Zeiten.
              </p>
            )}
            {night.stages && night.stages.length > 0 && <Hypnogram stages={night.stages} start={night.start_at} />}
            {score.pct.deep != null && (
              <div className="grid grid-cols-2 gap-x-4 gap-y-3 border-t border-sand-dark/40 pt-3">
                {(
                  [
                    [3, night.deep_min],
                    [4, night.rem_min],
                    [2, night.light_min],
                    [1, night.awake_min],
                  ] as const
                ).map(([code, min]) => {
                  const st = STAGE[code]
                  const pct = min != null && night.asleep_min ? Math.round((min / night.asleep_min) * 100) : null
                  return (
                    <div key={code} className="flex min-w-0 items-center gap-3">
                      <VFill pct={(pct ?? 0) / 60} className="bg-sand" barClass={STAGE_BG[code]} />
                      <div className="min-w-0">
                        <div className="tabular truncate text-[16px] font-bold leading-tight">
                          {min != null ? hoursText(min) : '–'}
                          {pct != null && <span className="text-[11px] font-medium text-cocoa-muted"> · {pct} %</span>}
                        </div>
                        <div className="truncate text-xs text-cocoa-light">
                          {st.label}
                          {code !== 1 && (
                            <span className="tabular text-cocoa-muted">
                              {' '}
                              · normal {st.normal[0]}–{st.normal[1]} %
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
            <ul className="divide-y divide-sand-dark/40 border-t border-sand-dark/40">
              {score.parts.map((p) => (
                <li key={p.label} className="py-2.5">
                  <div className="flex items-center gap-2 text-sm">
                    <InfoTip className="min-w-0 flex-1 font-semibold" info={p.hint}>
                      {p.label}
                    </InfoTip>
                    <span className="tabular font-semibold">{p.value}</span>
                    <StatusChip status={p.status} />
                  </div>
                  {p.range && <RangeBar className="mt-2" range={p.range} status={p.status} />}
                </li>
              ))}
            </ul>
          </MetricCard>

          {(night.hr_avg || night.hrv_avg || night.spo2_avg || night.resp_rate || night.skin_temp_delta != null) && (
            <MetricCard title="Körper in der Nacht" index={i++}>
              <div className="grid grid-cols-3 gap-x-3 gap-y-4">
                {(
                  [
                    ['Ø Puls', night.hr_avg ? `${Math.round(night.hr_avg)} bpm` : null],
                    ['Tiefster Puls', night.hr_min ? `${night.hr_min} bpm` : null],
                    [
                      'HRV',
                      night.hrv_avg
                        ? `${Math.round(night.hrv_avg)} ms`
                        : dayOf?.hrv_ms
                          ? `${Math.round(dayOf.hrv_ms)} ms`
                          : null,
                    ],
                    ['Sauerstoff', night.spo2_avg ? `${night.spo2_avg.toLocaleString('de-DE')} %` : null],
                    ['Atmung', night.resp_rate ? `${night.resp_rate.toLocaleString('de-DE')} /min` : null],
                    [
                      'Hauttemperatur',
                      night.skin_temp_delta != null
                        ? `${night.skin_temp_delta > 0 ? '+' : ''}${night.skin_temp_delta.toLocaleString('de-DE')} °C`
                        : null,
                    ],
                  ] as const
                )
                  .filter(([, v]) => v)
                  .map(([l, v]) => (
                    <Stat key={l} value={v} label={l} />
                  ))}
              </div>
              {night.hr_series && night.hr_series.length > 1 && (
                <>
                  <p className="pt-1 text-xs font-semibold text-cocoa-muted">Puls in der Nacht</p>
                  <SeriesChart
                    data={night.hr_series}
                    height={110}
                    unit="bpm"
                    label="Puls in der Nacht"
                    xLabel={(m) => clock(new Date(new Date(night.start_at).getTime() + m * 60000).toISOString())}
                  />
                </>
              )}
              {night.spo2_min != null && night.spo2_min < 90 && (
                <p className="flex gap-2 rounded-2xl bg-sand px-3 py-2 text-xs">
                  <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-gold" aria-hidden />
                  Sauerstoff fiel nachts auf {night.spo2_min.toLocaleString('de-DE')} %. Wiederholt sich das, lass es
                  ärztlich abklären.
                </p>
              )}
            </MetricCard>
          )}
        </>
      )}

      {/* 14 Nächte – Säule antippen wählt die Nacht */}
      {nights.length > 0 && (
        <MetricCard
          title="Letzte 14 Nächte"
          index={i++}
          value={stats ? hoursText(stats.avgMin).replace(' h', '') : undefined}
          unit={stats ? 'h Ø' : undefined}
          sub={`Ziel ${hoursText(NEED_MIN)}`}
        >
          <Capsules
            height={88}
            values={night14}
            target={NEED_MIN}
            active={days.indexOf(selDate)}
            onPick={(k) => setDay(days[k])}
            labels={days.map((d) => Number(d.slice(8)))}
            ariaLabel="Schlafdauer der letzten 14 Nächte"
          />
          {stats && (
            <p className="text-xs text-cocoa-light">
              {stats.bedtimeSpreadMin <= 30
                ? 'Du gehst sehr regelmäßig ins Bett.'
                : `Deine Einschlafzeit schwankt um ±${stats.bedtimeSpreadMin} min – regelmäßiger hilft der Erholung.`}
            </p>
          )}
        </MetricCard>
      )}

      <div style={enter(i++)}>
        <Group>
          <GroupRow
            leading={
              <IconBox>
                <NotebookPen size={18} />
              </IconBox>
            }
            title="Journal"
            sub="Was deinen Schlaf beeinflusst"
            onClick={() => navigate('/journal')}
          />
        </Group>
      </div>
    </div>
  )
}
