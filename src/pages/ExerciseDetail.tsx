import { useEffect, useMemo, useRef, useState } from 'react'
import { errText } from '../lib/errorText'
import { accentColor } from '../lib/cosmetics'
import { useNavigate, useParams } from 'react-router-dom'
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import {
  ChevronDown,
  ChevronRight,
  Link2,
  ListOrdered,
  PlayCircle,
  Settings2,
  ThumbsDown,
  Trash2,
  Trophy,
} from 'lucide-react'
import { useDeleteExercise, useExercises, useUpdateExercise, type ExerciseInput } from '../hooks/useExercises'
import { useAllSets } from '../hooks/useWorkouts'
import { fairE1RM, fatigueByDate } from '../lib/fatigue'
import { useDislikes } from '../hooks/useDislikes'
import { Toggle } from '../components/profile/ui'
import { useMuscles } from '../hooks/useMuscles'
import { comebackFor } from '../lib/comeback'
import { useAiStatus } from '../hooks/useAi'
import { useTheme } from '../lib/theme'
import { dayLabel, localDate } from '../lib/day'
import {
  isPerformed,
  onlyWorking,
  personalRecords,
  progressionSuggestion,
  setBest1RM,
  summarizeSessions,
  totalVolume,
} from '../lib/analytics'
import { EMPTY_EXERCISE, ExerciseForm, cleanExerciseInput, exerciseToInput } from '../components/ExerciseForm'
import type { SetWithDate } from '../types'
import { Cues, Steps } from '../components/library/ExerciseHowTo'
import { ExerciseAnimation } from '../components/library/ExerciseAnimation'
import { figureForExercise, figureForLibraryId } from '../lib/figure/catalog'
import { GroupList } from '../components/ui/GroupList'
import { BigNum, CapsuleBars, Label, SectionHead } from '../components/ui/f2'
import { enter } from '../components/home/motion'
import { useLibrary, useLibraryMatch } from '../components/library/useLibrary'
import { LibrarySheet } from '../components/library/LibrarySheet'
import { VariantsCard } from '../components/library/VariantsCard'
import { setLink, suggestLinks } from '../lib/exerciseLibrary'
import { askConfirm } from '../components/ui/ConfirmHost'

type Metric = 'est1RM' | 'topWeight' | 'volume'

const METRICS: { key: Metric; label: string; short: string }[] = [
  { key: 'est1RM', label: 'Geschätztes Max', short: 'Max' },
  { key: 'topWeight', label: 'Schwerstes Gewicht', short: 'Gewicht' },
  { key: 'volume', label: 'Volumen', short: 'Volumen' },
]

const num = (n: number, digits = 1) => n.toLocaleString('de-DE', { maximumFractionDigits: digits })

/** „8×80" bzw. einseitig „8×80 / 7×80". */
function setLabel(s: SetWithDate): string {
  if ((s.duration_s ?? 0) > 0 && s.reps <= 0) return `${s.duration_s} s`
  const left = `${s.reps}×${num(s.weight, 2)}`
  if (s.reps_right != null && s.weight_right != null) {
    return `${left} / ${s.reps_right}×${num(s.weight_right, 2)}`
  }
  return left
}

function shortDate(date: string): string {
  const [, m, d] = date.split('-')
  return `${d}.${m}.`
}

type Period = '3m' | '6m' | '1y' | 'all'

const PERIODS: { key: Period; label: string; months: number | null }[] = [
  { key: '3m', label: '3 M', months: 3 },
  { key: '6m', label: '6 M', months: 6 },
  { key: '1y', label: '1 J', months: 12 },
  { key: 'all', label: 'Alle', months: null },
]

/** YYYY-MM-DD vor `months` Monaten (lokal). */
function monthsAgo(months: number): string {
  const d = new Date()
  d.setMonth(d.getMonth() - months)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

/** Kurzwort zum Vorschlag fürs nächste Training. */
const ACTION_LABEL: Record<string, string> = {
  increase: 'steigern',
  hold: 'halten',
  deload: 'leichter',
  comeback: 'Wiedereinstieg',
  start: '',
}

export default function ExerciseDetail() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const { data: exercises, isLoading } = useExercises()
  const { data: allSets } = useAllSets()
  const updateEx = useUpdateExercise()
  const deleteEx = useDeleteExercise()
  const { data: ai } = useAiStatus()
  const aiOn = Boolean(ai?.enabled)

  const exercise = exercises?.find((e) => e.id === id)

  const [metric, setMetric] = useState<Metric>('est1RM')
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [form, setForm] = useState<ExerciseInput>(EMPTY_EXERCISE)
  const [saved, setSaved] = useState(false)
  // Ausführung aus der Übungsbibliothek (wenn verknüpft/Name passt)
  const howTo = useLibraryMatch(exercise)
  // Eigene Übung mit der Bibliothek verknüpfen / Verknüpfung ändern
  const { list: library } = useLibrary()
  const [linkOpen, setLinkOpen] = useState(false)
  // Zeitraum des Diagramms, Ausführungs-Schritte, ganzer Verlauf
  const [period, setPeriod] = useState<Period>('all')
  const [stepsOpen, setStepsOpen] = useState(false)
  const [historyAll, setHistoryAll] = useState(false)
  const [tipOpen, setTipOpen] = useState(false)

  // Formular mit der geladenen Übung befüllen (und nach dem Speichern synchron halten). Lädt die Liste im
  // Hintergrund neu (z. B. beim Zurückkehren in die App), bleiben angefangene Änderungen stehen.
  const synced = useRef<{ id: string; json: string } | null>(null)
  useEffect(() => {
    if (!exercise) return
    const next = exerciseToInput(exercise)
    const prev = synced.current
    setForm((f) => (prev && prev.id === exercise.id && JSON.stringify(f) !== prev.json ? f : next))
    synced.current = { id: exercise.id, json: JSON.stringify(next) }
  }, [exercise])

  // Nur ausgeführte Sätze — leere Vorlagen-Sätze (0 Wdh) zählen nicht.
  const sets = useMemo(() => (allSets ?? []).filter((s) => s.exercise_id === id && isPerformed(s)), [allSets, id])
  const working = useMemo(() => onlyWorking(sets), [sets])
  const prs = useMemo(() => personalRecords(sets), [sets])

  // Bester Satz — bei einseitigen Übungen zählt die stärkere Seite (wie bei der Rekord-Feier).
  const bestSet = useMemo(() => {
    let best: { weight: number; reps: number; date: string } | null = null
    let bestE1 = 0
    for (const s of working) {
      const left = { weight: s.weight, reps: s.reps, e1: setBest1RM({ weight: s.weight, reps: s.reps }) }
      const right =
        s.reps_right != null && s.weight_right != null
          ? {
              weight: s.weight_right,
              reps: s.reps_right,
              e1: setBest1RM({ weight: s.weight_right, reps: s.reps_right }),
            }
          : null
      const side = right && right.e1 > left.e1 ? right : left
      if (side.e1 > bestE1 || (best && side.e1 === bestE1 && side.weight > best.weight)) {
        best = { weight: side.weight, reps: side.reps, date: s.date }
        bestE1 = side.e1
      }
    }
    return best
  }, [working])

  const sessions = useMemo(() => summarizeSessions(working), [working])
  // Vorermüdung je Tag (welche Übungen für denselben Muskel kamen davor?) – Nebenmuskeln inklusive
  const muscles = useMuscles(exercises)
  const fatigue = useMemo(
    () => (exercise ? fatigueByDate(allSets ?? [], exercise.id, muscles) : new Map<string, number>()),
    [allSets, muscles, exercise],
  )
  const chartData = useMemo(
    () =>
      sessions.map((s) => ({
        date: shortDate(s.date),
        // fair: vorbelastete Tage auf „ausgeruht“ hochgerechnet (sonst sähe es wie ein Rückschritt aus)
        est1RM: Math.round(fairE1RM(s.bestEstimated1RM, fatigue.get(s.date) ?? 0) * 10) / 10,
        topWeight: s.topWeight,
        volume: Math.round(s.volume),
      })),
    [sessions, fatigue],
  )

  const periodChartData = useMemo(() => {
    const months = PERIODS.find((p) => p.key === period)?.months ?? null
    if (months == null) return chartData
    const from = monthsAgo(months)
    return sessions
      .map((s, i) => ({ date: s.date, row: chartData[i] }))
      .filter((x) => x.date >= from)
      .map((x) => x.row)
  }, [period, sessions, chartData])

  // Lange nicht gemacht: Pause des Muskels oder Fortschritt über eine andere Übung einrechnen
  const dislikes = useDislikes()
  const comeback = useMemo(() => {
    const c = exercise && comebackFor(exercise.id, allSets ?? [], muscles, localDate())
    return c ? { ...c, via: exercises?.find((e) => e.id === c.viaId)?.name } : null
  }, [exercise, exercises, allSets, muscles])
  const suggestion = useMemo(
    () => (exercise ? progressionSuggestion(exercise, sets, { fatigue, comeback }) : null),
    [exercise, sets, fatigue, comeback],
  )

  // Verlauf: alle Sätze (inkl. Aufwärmen) je Tag, neueste zuerst
  const history = useMemo(() => {
    const byDate = new Map<string, SetWithDate[]>()
    for (const s of sets) {
      const list = byDate.get(s.date) ?? []
      list.push(s)
      byDate.set(s.date, list)
    }
    return [...byDate.entries()]
      .sort((a, b) => b[0].localeCompare(a[0]))
      .map(([date, list]) => {
        const sorted = [...list].sort((a, b) => a.set_number - b.set_number)
        const work = onlyWorking(sorted)
        const bestE1 = Math.max(0, ...work.map(setBest1RM))
        return {
          date,
          sets: sorted,
          volume: totalVolume(work),
          isPr: prs.maxEstimated1RM > 0 && Math.round(bestE1 * 10) / 10 >= prs.maxEstimated1RM,
        }
      })
  }, [sets, prs.maxEstimated1RM])

  // F2-Diagramm: Linie in Textfarbe, nur der letzte Punkt im Akzent; Farben passend zum Theme
  const dark = useTheme().resolved === 'dark'
  const chart = {
    grid: dark ? '#26262A' : '#ECECF0',
    axis: dark ? '#9C9CA5' : '#8C8C96',
    tipBg: dark ? '#161618' : '#FFFFFF',
    tipBorder: dark ? '#34343A' : '#DEDEE4',
    tipText: dark ? '#F4F4F5' : '#111113',
    line: dark ? '#F4F4F5' : '#111113',
    ring: dark ? '#161618' : '#FFFFFF',
    primary: accentColor(),
  }
  const axisStyle = { fontSize: 11, fill: chart.axis }
  const metricLabel = METRICS.find((m) => m.key === metric)!.label

  const dirty = exercise
    ? JSON.stringify(cleanExerciseInput(form)) !== JSON.stringify(exerciseToInput(exercise))
    : false

  async function save() {
    if (!exercise || !form.name.trim()) return
    let saved
    try {
      saved = await updateEx.mutateAsync({
        id: exercise.id,
        ...cleanExerciseInput(form),
      })
    } catch {
      return // Fehler steht unter dem Knopf (updateEx.error)
    }
    const next = exerciseToInput(saved)
    synced.current = { id: saved.id, json: JSON.stringify(next) }
    setForm(next)
    setSaved(true)
    window.setTimeout(() => setSaved(false), 2000)
  }

  async function remove() {
    if (!exercise) return
    const ok = await askConfirm({
      title: `„${exercise.name}“ löschen?`,
      text: 'Alle Sätze dieser Übung werden ebenfalls gelöscht.',
      confirm: 'Löschen',
      danger: true,
    })
    if (!ok) return
    await deleteEx.mutateAsync(exercise.id)
    navigate('/exercises', { replace: true })
  }

  if (!exercise) {
    return (
      <div className="space-y-4">
        <header className="flex items-center gap-3">
          <h1 className="text-xl font-bold">Übung</h1>
        </header>
        <p className="text-cocoa-light">{isLoading ? 'Lädt…' : 'Übung nicht gefunden.'}</p>
      </div>
    )
  }

  const hasData = working.length > 0

  const secondary = exercise.secondary_muscles ?? []
  const shownHistory = historyAll ? history : history.slice(0, 6)
  // Zuwachs seit dem ersten Training (fair gerechnet wie im Diagramm)
  const gain =
    chartData.length >= 2 ? Math.round((chartData[chartData.length - 1].est1RM - chartData[0].est1RM) * 10) / 10 : null
  const volumes = sessions.slice(-12).map((x) => x.volume)
  const lastVolume = volumes[volumes.length - 1] ?? 0
  const lastIdx = periodChartData.length - 1

  return (
    <div className="space-y-4 pb-2">
      {/* Hauptkarte: Name, geschätztes Maximum groß, Zuwachs, Vorschlag fürs nächste Mal */}
      <section
        className="hero relative overflow-hidden bg-cocoa p-5 text-bg shadow-[0_18px_40px_-20px_rgb(0_0_0/0.5)] dark:bg-sand-light dark:text-cocoa dark:shadow-none"
        style={enter(0)}
      >
        <p className="truncate text-[13px] font-medium text-bg/60 dark:text-cocoa-light">
          {[exercise.muscle_group, ...secondary].join(' · ')}
        </p>
        <h1 className="mt-1 text-[30px] font-bold leading-[1.08] tracking-[-0.035em]">{exercise.name}</h1>

        {hasData ? (
          <>
            <div className="mt-5 flex items-end justify-between gap-3">
              <div className="min-w-0">
                <p className="text-[12px] font-semibold uppercase tracking-[0.06em] text-bg/60 dark:text-cocoa-light">
                  Geschätztes Max
                </p>
                <BigNum className="mt-1.5" value={num(prs.maxEstimated1RM)} unit="kg" size="xl" />
              </div>
              {gain != null && gain !== 0 && (
                <span className="mb-1 shrink-0 text-right">
                  <span
                    className={`tabular inline-block rounded-[8px] px-2.5 py-1 text-xs font-bold ${
                      gain > 0 ? 'bg-brand text-on-brand' : 'bg-bg/10 dark:bg-white/10'
                    }`}
                  >
                    {gain > 0 ? '+' : ''}
                    {num(gain)} kg
                  </span>
                  <span className="mt-1 block text-[11px] text-bg/60 dark:text-cocoa-light">seit Start</span>
                </span>
              )}
            </div>
            <p className="tabular mt-2 truncate text-[13px] text-bg/60 dark:text-cocoa-light">
              {bestSet && `Bester Satz ${num(bestSet.weight, 2)} kg × ${bestSet.reps} · `}
              {sessions.length} {sessions.length === 1 ? 'Training' : 'Trainings'}
            </p>
            {suggestion && suggestion.action !== 'start' && (
              <button
                type="button"
                onClick={() => setTipOpen((o) => !o)}
                aria-expanded={tipOpen}
                className="mt-4 block w-full rounded-2xl bg-bg/10 px-3.5 py-2.5 text-left dark:bg-white/10"
              >
                <span className="flex items-baseline gap-2">
                  <span className="text-[12px] font-semibold uppercase tracking-[0.06em] text-bg/60 dark:text-cocoa-light">
                    Nächstes Mal
                  </span>
                  {suggestion.suggestedWeight > 0 && (
                    <span className="tabular text-[17px] font-bold tracking-[-0.02em]">
                      {num(suggestion.suggestedWeight, 2)} kg
                    </span>
                  )}
                  <span className="ml-auto shrink-0 text-xs font-semibold text-bg/70 dark:text-cocoa-light">
                    {ACTION_LABEL[suggestion.action]}
                  </span>
                </span>
                <span
                  className={`mt-0.5 text-xs text-bg/70 dark:text-cocoa-light ${tipOpen ? 'block' : 'line-clamp-1'}`}
                >
                  {suggestion.reason}
                </span>
              </button>
            )}
          </>
        ) : (
          <p className="mt-3 text-sm text-bg/70 dark:text-cocoa-light">
            Nach deinem ersten Training siehst du hier Rekorde und Verlauf.
          </p>
        )}
      </section>

      {linkOpen && library && (
        <LibrarySheet
          title="Mit Bibliothek verknüpfen"
          mode="pick"
          pickLabel="Mit dieser Übung verknüpfen"
          suggestions={suggestLinks(exercise.name, exercise.muscle_group, library, 5)}
          currentId={howTo?.id ?? null}
          onPick={(item) => {
            setLink(exercise.id, item.id)
            setLinkOpen(false)
          }}
          onClose={() => setLinkOpen(false)}
        />
      )}

      {/* Entwicklung: Linie in Textfarbe, Endpunkt im Akzent */}
      {hasData && (
        <section className="card space-y-3" style={enter(1)}>
          <div className="flex items-center justify-between gap-2">
            <Label>Entwicklung</Label>
            <div className="flex gap-0.5 rounded-[14px] bg-sand p-0.5">
              {PERIODS.map((p) => (
                <button
                  key={p.key}
                  type="button"
                  onClick={() => setPeriod(p.key)}
                  aria-pressed={period === p.key}
                  className={`tabular h-8 rounded-[10px] px-2.5 text-[11px] font-semibold transition-colors duration-200 ${
                    period === p.key ? 'bg-cocoa text-bg' : 'text-cocoa-light'
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>
          <div className="grid grid-cols-3 gap-1 rounded-[14px] bg-sand p-1" role="tablist" aria-label="Wert">
            {METRICS.map((m) => (
              <button
                key={m.key}
                type="button"
                role="tab"
                aria-selected={metric === m.key}
                onClick={() => setMetric(m.key)}
                className={`h-9 truncate rounded-[12px] px-2 text-xs font-semibold transition-colors duration-200 ${
                  metric === m.key ? 'bg-cocoa text-bg' : 'text-cocoa-light'
                }`}
              >
                {m.short}
              </button>
            ))}
          </div>
          {periodChartData.length < 2 ? (
            <p className="py-8 text-center text-sm text-cocoa-light">
              {chartData.length < 2
                ? 'Ab zwei Trainings siehst du hier deine Entwicklung.'
                : 'In diesem Zeitraum gibt es noch zu wenige Trainings.'}
            </p>
          ) : (
            <ResponsiveContainer width="100%" height={190}>
              <LineChart data={periodChartData} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                <CartesianGrid stroke={chart.grid} vertical={false} />
                <XAxis dataKey="date" tick={axisStyle} tickLine={false} axisLine={false} minTickGap={18} />
                <YAxis
                  tick={axisStyle}
                  width={44}
                  tickLine={false}
                  axisLine={false}
                  domain={['auto', 'auto']}
                  tickFormatter={(v: number) => num(v, 0)}
                />
                <Tooltip
                  cursor={{ stroke: chart.grid, strokeWidth: 2 }}
                  contentStyle={{
                    background: chart.tipBg,
                    border: `1px solid ${chart.tipBorder}`,
                    color: chart.tipText,
                    borderRadius: 14,
                  }}
                  labelStyle={{ color: chart.tipText }}
                  formatter={(v: number) => [`${num(v)} kg`, metricLabel]}
                />
                <Line
                  type="monotone"
                  dataKey={metric}
                  name={metricLabel}
                  stroke={chart.line}
                  strokeWidth={2.5}
                  dot={(props: { index?: number; cx?: number; cy?: number }) =>
                    props.index === lastIdx ? (
                      <circle
                        key="last"
                        cx={props.cx}
                        cy={props.cy}
                        r={5.5}
                        fill={chart.primary}
                        stroke={chart.ring}
                        strokeWidth={2.5}
                      />
                    ) : (
                      <g key={props.index} />
                    )
                  }
                  activeDot={{ r: 5, fill: chart.primary, stroke: chart.ring, strokeWidth: 2 }}
                  animationDuration={700}
                />
              </LineChart>
            </ResponsiveContainer>
          )}
          {metric === 'est1RM' && sessions.some((x) => (fatigue.get(x.date) ?? 0) > 0) && (
            <p className="text-[11px] text-cocoa-muted">Vorbelastete Tage fair auf „ausgeruht“ hochgerechnet</p>
          )}
        </section>
      )}

      {/* Volumen je Training als Kapsel-Säulen + zwei Rekorde */}
      {hasData && (
        <div className="grid grid-cols-2 gap-3" style={enter(2)}>
          <div className="card col-span-2">
            <span className="flex items-center justify-between gap-2">
              <Label>Volumen pro Training</Label>
              <span className="tabular text-xs text-cocoa-light">Rekord {num(prs.maxVolumeSession, 0)} kg</span>
            </span>
            <span className="mt-3 flex items-end gap-4">
              <BigNum value={num(lastVolume, 0)} unit="kg" size="lg" className="shrink-0" />
              <CapsuleBars values={volumes} height={56} className="flex-1" />
            </span>
          </div>
          <div className="ink rounded-[24px] bg-cocoa p-4 text-bg dark:text-cocoa">
            <p className="text-[12px] font-semibold uppercase tracking-[0.06em] opacity-60">Schwerstes</p>
            <BigNum className="mt-2" value={num(prs.maxWeight, 2)} unit="kg" />
          </div>
          <div className="card">
            <Label>Trainings</Label>
            <BigNum className="mt-2" value={sessions.length} />
          </div>
        </div>
      )}

      {/* Verlauf */}
      {history.length > 0 && (
        <section>
          <div className="mb-2.5">
            <SectionHead title="Verlauf" />
          </div>
          <GroupList>
            {shownHistory.map((h) => (
              <div key={h.date} className="flex gap-3 px-4 py-3">
                <span
                  className={`mt-0.5 grid h-10 w-10 shrink-0 place-items-center rounded-[14px] ${
                    h.isPr ? 'bg-cocoa text-bg' : 'bg-sand text-cocoa-light'
                  }`}
                  aria-hidden
                >
                  {h.isPr ? (
                    <Trophy size={16} strokeWidth={2.5} />
                  ) : (
                    <span className="tabular text-[11px] font-bold">{shortDate(h.date)}</span>
                  )}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="flex items-center gap-1.5 text-[15px] font-semibold text-cocoa">
                      {dayLabel(h.date)}
                      {h.isPr && (
                        <span className="rounded-[6px] bg-brand px-1.5 py-px text-[10px] font-bold uppercase tracking-wide text-on-brand">
                          Rekord
                        </span>
                      )}
                      {(fatigue.get(h.date) ?? 0) >= 3 && (
                        <span
                          className="rounded-[6px] bg-sand px-1.5 py-px text-[10px] font-semibold text-cocoa-muted"
                          title="Vorher schon Sätze für denselben Muskel – weniger Wdh. sind normal und zählen fair"
                        >
                          vorbelastet
                        </span>
                      )}
                    </span>
                    {h.volume > 0 && (
                      <span className="tabular shrink-0 text-[13px] font-semibold text-cocoa">
                        {num(h.volume, 0)}
                        <span className="ml-0.5 text-[11px] font-medium text-cocoa-muted">kg</span>
                      </span>
                    )}
                  </div>
                  <p className="tabular mt-0.5 text-sm leading-snug text-cocoa-light">
                    {h.sets.map((s, i) => (
                      <span key={s.id}>
                        {i > 0 && ' · '}
                        {s.set_type === 'warmup' ? (
                          <span className="text-cocoa-muted" title="Aufwärmsatz">
                            A {setLabel(s)}
                          </span>
                        ) : (
                          <>
                            {setLabel(s)}
                            {s.set_type === 'drop' && <span className="text-cocoa-muted"> (Drop)</span>}
                          </>
                        )}
                      </span>
                    ))}
                  </p>
                </div>
              </div>
            ))}
            {history.length > shownHistory.length && (
              <button
                type="button"
                className="flex min-h-[3rem] w-full items-center justify-center gap-1 text-sm font-semibold text-brand active:bg-sand-light"
                onClick={() => setHistoryAll(true)}
              >
                Alle {history.length} Trainings anzeigen
                <ChevronRight size={15} />
              </button>
            )}
          </GroupList>
        </section>
      )}

      {/* Ausführung: Animation, Schritte aufklappbar, Verknüpfung ändern */}
      {howTo ? (
        <section className="card space-y-3" style={enter(3)}>
          <div className="flex items-center justify-between gap-2">
            <Label>Ausführung</Label>
            <button
              type="button"
              className="flex min-w-0 items-center gap-1 text-sm font-semibold text-brand active:opacity-60"
              onClick={() => setLinkOpen(true)}
            >
              <Link2 size={14} className="shrink-0" /> Ändern
            </button>
          </div>
          <ExerciseAnimation
            figure={figureForLibraryId(howTo.id) ?? figureForExercise(exercise)}
            item={howTo}
            alt={`Animation: ${howTo.name_de}`}
            className="aspect-[4/3] w-full"
          />
          {howTo.steps_de.length > 0 && (
            <>
              <button
                type="button"
                className="flex h-11 w-full items-center gap-2 rounded-full bg-sand px-4 text-left text-sm font-semibold text-cocoa transition active:scale-[0.99]"
                onClick={() => setStepsOpen((o) => !o)}
                aria-expanded={stepsOpen}
              >
                <ListOrdered size={16} className="shrink-0 text-cocoa-light" />
                <span className="flex-1">
                  {stepsOpen ? 'Schritte ausblenden' : `${howTo.steps_de.length} Schritte anzeigen`}
                </span>
                <ChevronDown
                  size={17}
                  className={`shrink-0 text-cocoa-muted transition-transform duration-200 ${stepsOpen ? 'rotate-180' : ''}`}
                />
              </button>
              {stepsOpen && (
                <div className="anim-fade space-y-3 px-1">
                  <Steps steps={howTo.steps_de} />
                  <Cues cues={howTo.cues_de} mistakes={howTo.mistakes_de} />
                </div>
              )}
            </>
          )}
        </section>
      ) : (
        library && (
          <button
            type="button"
            className="card press flex w-full items-center gap-3 text-left"
            onClick={() => setLinkOpen(true)}
            style={enter(3)}
          >
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-[14px] bg-sand text-cocoa">
              <PlayCircle size={18} />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-[15px] font-semibold text-cocoa">Ausführung hinzufügen</span>
              <span className="block truncate text-xs text-cocoa-light">
                Mit Bibliothek verknüpfen – Animation & Schritte
              </span>
            </span>
            <ChevronRight size={16} className="shrink-0 text-cocoa-muted" />
          </button>
        )
      )}

      <VariantsCard libraryId={howTo?.id} exercise={exercise} style={enter(3)} />

      {/* Einstellungen (eingeklappt) */}
      <section className="space-y-2">
        <GroupList>
          <button
            type="button"
            className="flex min-h-[3.5rem] w-full items-center gap-3 px-4 py-2.5 text-left transition-colors active:bg-sand-light"
            onClick={() => setSettingsOpen((o) => !o)}
            aria-expanded={settingsOpen}
          >
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-[14px] bg-sand text-cocoa">
              <Settings2 size={18} />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-[15px] font-semibold text-cocoa">Einstellungen</span>
              <span className="block truncate text-xs text-cocoa-light">
                Name, Muskeln, Wiederholungen, Gewichtsschritte
              </span>
            </span>
            <ChevronDown
              size={18}
              className={`shrink-0 text-cocoa-muted transition-transform duration-200 ${settingsOpen ? 'rotate-180' : ''}`}
            />
          </button>
          <div className="flex min-h-[3.5rem] items-center gap-3 px-4 py-2.5">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-[14px] bg-sand text-cocoa">
              <ThumbsDown size={18} />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-[15px] font-semibold text-cocoa">Mag ich nicht</span>
              <span className="block truncate text-xs text-cocoa-light">Nicht mehr vorschlagen</span>
            </span>
            <Toggle
              checked={dislikes.has(exercise.name)}
              label={`${exercise.name} nicht mehr vorschlagen`}
              onChange={() => void dislikes.toggle(exercise.name)}
            />
          </div>
        </GroupList>
        {settingsOpen && (
          <div className="card anim-fade space-y-3">
            <ExerciseForm
              key={exercise.id}
              form={form}
              setForm={setForm}
              aiOn={aiOn}
              usedWeights={sets.map((s) => s.weight)}
            />
            <button
              className="btn-primary h-12 w-full"
              onClick={save}
              disabled={!dirty || !form.name.trim() || updateEx.isPending}
            >
              {updateEx.isPending ? 'Speichere…' : saved && !dirty ? 'Gespeichert' : 'Speichern'}
            </button>
            {updateEx.isError && dirty && (
              <p role="alert" className="px-1 text-sm text-gold">
                Konnte nicht speichern: {errText(updateEx.error, 'Unbekannter Fehler')}. Bitte Verbindung prüfen und
                nochmal versuchen.
              </p>
            )}
          </div>
        )}
      </section>

      <GroupList>
        <button
          type="button"
          className="flex min-h-[3.25rem] w-full items-center justify-center gap-2 px-4 text-[15px] font-semibold text-brand transition-colors active:bg-sand-light disabled:opacity-40"
          onClick={remove}
          disabled={deleteEx.isPending}
        >
          <Trash2 size={17} />
          Übung löschen
        </button>
      </GroupList>
    </div>
  )
}
