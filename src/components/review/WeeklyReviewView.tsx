import type { CSSProperties, ReactNode } from 'react'
import { Check } from 'lucide-react'
import { BigNum, Gauge, Label, Segments, WeekBars } from '../ui/f2'
import { HERO_CLS, HERO_SUB, Spark } from '../health/ui'
import { InfoTip } from '../ui/InfoTip'
import { usePrefs } from '../../lib/prefs'
import { durationText, hoursText } from '../../lib/health'
import {
  STEP_GOAL,
  cleanReviewText,
  delta,
  minutesDiffText,
  pctChange,
  signed,
  weekNumberLabel,
  weightChange,
  type Delta,
  type DeltaTone,
  type ReviewData,
  type ReviewStats,
  type ReviewWatch,
  type StoredReview,
} from '../../lib/weeklyReview'

const DAYS = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So']

const fmt = (n: number, digits = 0) => n.toLocaleString('de-DE', { maximumFractionDigits: digits })

/** Volumen kurz: ab 10 t in Tonnen. */
const volumeText = (kg: number): [string, string] => (kg >= 10000 ? [fmt(kg / 1000, 1), 't'] : [fmt(kg), 'kg'])

/** Gestaffeltes Aufsteigen der Karten. */
const rise = (i: number): CSSProperties => ({ animationDelay: `${60 + i * 70}ms` })

const TONE: Record<DeltaTone, string> = {
  good: 'text-good',
  warn: 'text-gold',
  neutral: 'text-cocoa-light',
}

/** Kleines Etikett (eckig gerundet, keine Pille), z. B. Veränderung zur Vorwoche. */
function Tag({ children, tone = 'neutral' }: { children: ReactNode; tone?: DeltaTone }) {
  return (
    <span
      className={`tabular inline-flex shrink-0 items-center rounded-[10px] bg-sand px-2 py-0.5 text-[12px] font-bold ${TONE[tone]}`}
    >
      {children}
    </span>
  )
}

function DeltaTag({ d, children }: { d: Delta | null; children: ReactNode }) {
  if (!d || d.diff === 0) return null
  return <Tag tone={d.tone}>{children}</Tag>
}

/** Weiße Karte mit Beschriftung oben. */
function Card({ label, right, i, children }: { label: ReactNode; right?: ReactNode; i: number; children: ReactNode }) {
  return (
    <section className="card anim-rise space-y-3" style={rise(i)}>
      <div className="flex min-h-[22px] items-start justify-between gap-2">
        {typeof label === 'string' ? <Label>{label}</Label> : label}
        {right}
      </div>
      {children}
    </section>
  )
}

function Body({ text }: { text: string | null | undefined }) {
  return text ? <p className="text-[15px] leading-relaxed text-cocoa">{text}</p> : null
}

/** Kennzahl in einer Karte: Beschriftung, Zahl, darunter optional Zeile und kleine Grafik. */
function Metric({
  label,
  value,
  unit,
  tag,
  sub,
  chart,
}: {
  label: string
  value: ReactNode
  unit?: string
  tag?: ReactNode
  sub?: ReactNode
  chart?: ReactNode
}) {
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <div className="flex min-h-[22px] items-center justify-between gap-1.5">
        <p className="truncate text-[12px] text-cocoa-muted">{label}</p>
        {tag}
      </div>
      <BigNum value={value} unit={unit} size="sm" />
      {sub && <p className="tabular truncate text-xs text-cocoa-light">{sub}</p>}
      {chart && <div className="mt-1">{chart}</div>}
    </div>
  )
}

/** Hauptkarte: Urteil der Woche und Trainings gegen das Wochenziel als Tacho. */
function HeroCard({ d, s, overline }: { d: ReviewData; s?: ReviewStats; overline: string }) {
  const goal = s ? Math.max(1, s.sessionGoal) : 0
  return (
    <section className={`${HERO_CLS} anim-rise`} style={rise(0)}>
      <p className={`truncate text-[12px] font-semibold uppercase tracking-[0.06em] ${HERO_SUB}`}>{overline}</p>
      <div className="mt-3 flex items-center gap-4">
        <h2 className="min-w-0 flex-1 text-[26px] font-bold leading-[1.1] tracking-[-0.03em]">{d.headline}</h2>
        {s && (
          <div className="shrink-0 text-center" aria-label={`${s.sessions} von ${goal} Trainings`}>
            <Gauge
              pct={s.sessions / goal}
              width={108}
              stroke={10}
              trackClass="stroke-bg/[0.14] dark:stroke-white/10"
              overClass="stroke-brand"
            >
              <p className="tabular text-[28px] font-bold leading-none tracking-[-0.035em]">
                {s.sessions}
                <span className={`text-[15px] font-semibold ${HERO_SUB}`}>/{goal}</span>
              </p>
            </Gauge>
            <p className={`mt-1 text-[12px] ${HERO_SUB}`}>Trainings</p>
          </div>
        )}
      </div>
      {d.summary && <p className={`mt-3 text-[15px] leading-snug ${HERO_SUB}`}>{d.summary}</p>}
    </section>
  )
}

/** Training: welche Tage, Volumen und Rekorde, Vergleich zur Vorwoche. */
function TrainingCard({ text, s, i }: { text: string | null; s?: ReviewStats; i: number }) {
  if (!s)
    return text ? (
      <Card label="Training" i={i}>
        <Body text={text} />
      </Card>
    ) : null
  const sess = delta(s.sessions, s.prevSessions, { min: 1, warn: false })
  const vol = pctChange(s.volumeKg, s.prevVolumeKg)
  const [v, unit] = volumeText(s.volumeKg)
  return (
    <Card
      label="Training"
      i={i}
      right={
        sess && <Tag tone={sess.tone}>{sess.diff === 0 ? 'wie Vorwoche' : `${signed(sess.diff)} zur Vorwoche`}</Tag>
      }
    >
      {s.days && <WeekBars dark={false} days={s.days.map((done, k) => ({ label: DAYS[k], done, today: false }))} />}
      <div className={`grid grid-cols-[1.4fr_1fr_1fr] gap-3 ${s.days ? 'border-t border-sand-dark/40 pt-3' : ''}`}>
        <Metric
          label="Volumen"
          value={v}
          unit={unit}
          tag={vol != null && vol !== 0 && <Tag tone={vol >= 5 ? 'good' : 'neutral'}>{signed(vol, 0)} %</Tag>}
        />
        <Metric label="Rekorde" value={s.prs} />
        {s.streakWeeks != null && s.streakWeeks >= 1 ? (
          <Metric label="Serie" value={s.streakWeeks} unit={s.streakWeeks === 1 ? 'Woche' : 'Wochen'} />
        ) : (
          <Metric label="Ziel" value={s.sessionGoal} unit="pro Woche" />
        )}
      </div>
      {!!s.topMuscles?.length && (
        <div className="flex flex-wrap gap-1.5">
          {s.topMuscles.map((m) => (
            <span key={m} className="rounded-[10px] bg-sand px-2.5 py-1 text-[13px] font-semibold text-cocoa">
              {m}
            </span>
          ))}
        </div>
      )}
      <Body text={text} />
    </Card>
  )
}

/** Ernährung: Ø Kalorien mit Tages-Säulen gegen das Ziel, Eiweiß als Segmente (Tage im Ziel). */
function NutritionCard({ text, s, i }: { text: string | null; s?: ReviewStats; i: number }) {
  const logged = s?.daysLogged ?? 0
  const kcalDiff = s?.avgKcal != null && s.kcalTarget ? s.avgKcal - s.kcalTarget : null
  const kcalTone: DeltaTone =
    kcalDiff == null || !s?.kcalTarget ? 'neutral' : Math.abs(kcalDiff) <= s.kcalTarget * 0.1 ? 'good' : 'warn'
  return (
    <Card label="Ernährung" i={i} right={logged > 0 && <Tag>{logged} von 7 Tagen</Tag>}>
      {s && s.avgKcal != null && logged > 0 && (
        <div className="grid grid-cols-2 gap-4">
          <Metric
            label="Ø Kalorien"
            value={fmt(s.avgKcal)}
            unit="kcal"
            sub={
              kcalDiff != null ? (
                <span className={`font-semibold ${TONE[kcalTone]}`}>
                  {kcalTone === 'good' ? 'im Ziel' : `${signed(kcalDiff, 0)} zum Ziel`}
                </span>
              ) : undefined
            }
          />
          {s.avgProtein != null && (
            <Metric
              label="Ø Eiweiß"
              value={fmt(s.avgProtein)}
              unit="g"
              sub={
                s.proteinDays != null
                  ? `Ziel an ${s.proteinDays} von ${logged} Tagen`
                  : s.proteinTarget
                    ? `Ziel ${fmt(s.proteinTarget)} g`
                    : undefined
              }
              chart={s.proteinDays != null && <Segments value={s.proteinDays} total={logged} />}
            />
          )}
        </div>
      )}
      {s?.kcalByDay && <DayBars values={s.kcalByDay} target={s.kcalTarget} />}
      <Body text={text} />
    </Card>
  )
}

/** Kalorien je Tag als Säulen mit Ziel-Linie; Tage im Ziel (±10 %) in Akzentfarbe. */
function DayBars({ values, target }: { values: (number | null)[]; target: number | null }) {
  const h = 56
  const max = Math.max(1, target ?? 0, ...values.map((v) => v ?? 0)) * 1.08
  return (
    <div role="img" aria-label="Kalorien pro Tag">
      <div className="relative flex items-end gap-1.5" style={{ height: h }}>
        {target != null && (
          <span
            aria-hidden
            className="pointer-events-none absolute inset-x-0 z-10 border-t border-dashed border-cocoa-muted/70"
            style={{ bottom: (target / max) * h }}
          />
        )}
        {values.map((v, k) => {
          const hit = v != null && target != null && Math.abs(v - target) <= target * 0.1
          return (
            <span key={k} className="flex h-full min-w-0 flex-1 items-end">
              <span
                className={`anim-grow-y block w-full rounded-[9px] ${
                  v == null ? 'bg-sand/60' : hit ? 'bg-brand' : 'bg-cocoa/25 dark:bg-cocoa/35'
                }`}
                style={{ height: v == null ? 8 : Math.max(8, (v / max) * h), animationDelay: `${k * 40}ms` }}
              />
            </span>
          )
        })}
      </div>
      <div className="mt-1.5 flex gap-1.5 text-[11px] font-semibold text-cocoa-muted">
        {DAYS.map((d) => (
          <span key={d} className="min-w-0 flex-1 text-center">
            {d}
          </span>
        ))}
      </div>
    </div>
  )
}

/** Schlaf je Nacht als Füllstand gegen das Schlafziel (voll = Ziel erreicht). */
function NightFills({ values, goal }: { values: (number | null)[]; goal: number }) {
  return (
    <div className="flex items-end justify-between gap-1.5" role="img" aria-label="Schlaf pro Nacht">
      {values.map((v, k) => {
        const p = v == null ? 0 : Math.min(1, v / goal)
        return (
          <span key={k} className="flex min-w-0 flex-1 flex-col items-center gap-1.5">
            <span className="flex h-14 w-full max-w-[26px] items-end overflow-hidden rounded-[9px] bg-sand">
              <span
                className={`anim-grow-y block w-full rounded-[9px] ${p >= 0.9 ? 'bg-brand' : 'bg-cocoa/25 dark:bg-cocoa/35'}`}
                style={{ height: `${p * 100}%`, animationDelay: `${150 + k * 45}ms` }}
              />
            </span>
            <span className="text-[11px] font-semibold text-cocoa-muted">{DAYS[k]}</span>
          </span>
        )
      })}
    </div>
  )
}

const weekday = (date: string) =>
  new Date(`${date}T12:00:00`).toLocaleDateString('de-DE', { weekday: 'short' }).replace('.', '')

/** Körper & Erholung: Werte der Uhr (nur was sie liefert) und Gewicht – je Wert eine eigene Form. */
function BodyCard({ text, s, w, i }: { text: string | null; s?: ReviewStats; w: ReviewWatch | null; i: number }) {
  const tiles: ReactNode[] = []
  if (w?.restingHr != null) {
    const d = delta(w.restingHr, w.restingHrPrev, { better: 'down', min: 2 })
    tiles.push(
      <Metric
        key="rhr"
        label="Ruhepuls"
        value={w.restingHr}
        unit="bpm"
        tag={<DeltaTag d={d}>{signed(d?.diff ?? 0, 0)}</DeltaTag>}
        chart={w.restingHrByDay && <Spark values={w.restingHrByDay} height={28} />}
      />,
    )
  }
  if (w?.hrv != null) {
    const d = delta(w.hrv, w.hrvPrev, { better: 'up', min: 3 })
    tiles.push(
      <Metric
        key="hrv"
        label="HRV"
        value={w.hrv}
        unit="ms"
        tag={<DeltaTag d={d}>{signed(d?.diff ?? 0, 0)}</DeltaTag>}
        sub={w.hrvPrev != null ? `Vorwoche ${w.hrvPrev} ms` : undefined}
      />,
    )
  }
  if (w?.steps != null) {
    const d = delta(w.steps, w.stepsPrev, { min: 500, warn: false })
    tiles.push(
      <Metric
        key="steps"
        label="Schritte"
        value={fmt(w.steps)}
        unit="Ø/Tag"
        tag={<DeltaTag d={d}>{signed(d?.diff ?? 0, 0)}</DeltaTag>}
        sub={w.stepDays != null ? `${w.stepDays}/7 Tage ab ${fmt(STEP_GOAL)}` : undefined}
        chart={w.stepDays != null && <Segments value={w.stepDays} total={7} />}
      />,
    )
  }
  if (w?.cardioCount) {
    const d = delta(w.cardioMin, w.cardioPrevMin, { min: 10, warn: false })
    tiles.push(
      <Metric
        key="cardio"
        label="Ausdauer"
        value={w.cardioCount}
        unit={w.cardioCount === 1 ? 'Einheit' : 'Einheiten'}
        tag={<DeltaTag d={d}>{signed(d?.diff ?? 0, 0)} min</DeltaTag>}
        sub={[w.cardioMin ? durationText(w.cardioMin * 60) : null, w.cardioKm ? `${fmt(w.cardioKm, 1)} km` : null]
          .filter(Boolean)
          .join(' · ')}
      />,
    )
  } else if (w?.activeKcal != null) {
    tiles.push(<Metric key="active" label="Aktiv" value={fmt(w.activeKcal)} unit="kcal/Tag" />)
  }
  const wc = s ? weightChange(s) : null
  if (s?.weightAvg != null) {
    tiles.push(
      <Metric
        key="weight"
        label="Gewicht"
        value={s.weightAvg.toLocaleString('de-DE', { minimumFractionDigits: 1, maximumFractionDigits: 1 })}
        unit="kg Ø"
        tag={wc?.vsPrev && wc.kg !== 0 ? <Tag>{signed(wc.kg)} kg</Tag> : undefined}
        chart={s.weightByDay && <Spark values={s.weightByDay} height={28} />}
      />,
    )
  } else if (wc) {
    tiles.push(<Metric key="weight" label="Gewicht" value={signed(wc.kg)} unit="kg" sub="in der Woche" />)
  }

  const sleep = w?.sleepMin != null ? w : null
  if (!sleep && tiles.length === 0 && !text) return null
  const sleepD = sleep ? delta(sleep.sleepMin, sleep.sleepPrevMin, { better: 'up', min: 15 }) : null
  const hasWatch = !!w

  return (
    <Card
      i={i}
      label={
        hasWatch ? (
          <InfoTip
            className="text-cocoa-muted"
            info="Werte deiner Uhr im Wochenschnitt, verglichen mit der Vorwoche. Ruhepuls runter und HRV rauf heißt meist: gut erholt."
          >
            <span className="text-[12px] font-semibold uppercase tracking-[0.06em]">Körper & Erholung</span>
          </InfoTip>
        ) : (
          'Körper'
        )
      }
    >
      {sleep && (
        <div className="space-y-3">
          <div className="flex items-end justify-between gap-3">
            <div className="min-w-0">
              <p className="text-[12px] text-cocoa-muted">Schlaf pro Nacht</p>
              <BigNum value={hoursText(sleep.sleepMin!).replace(' h', '')} unit="h Ø" size="md" className="mt-1" />
            </div>
            <div className="flex min-w-0 flex-col items-end gap-1 text-right">
              <DeltaTag d={sleepD}>{minutesDiffText(sleepD?.diff ?? 0)}</DeltaTag>
              {sleep.nightsOnGoal != null && sleep.nights ? (
                <p className="tabular text-xs text-cocoa-light">
                  {sleep.nightsOnGoal} von {sleep.nights} Nächten im Ziel
                </p>
              ) : null}
            </div>
          </div>
          {sleep.sleepByDay && <NightFills values={sleep.sleepByDay} goal={sleep.sleepGoalMin ?? 480} />}
          {sleep.bestNight && (
            <p className="tabular text-xs text-cocoa-light">
              Beste Nacht: {weekday(sleep.bestNight.date)} · {hoursText(sleep.bestNight.min)}
            </p>
          )}
        </div>
      )}
      {tiles.length > 0 && (
        <div className={`grid grid-cols-2 gap-x-4 gap-y-4 ${sleep ? 'border-t border-sand-dark/40 pt-3' : ''}`}>
          {tiles.map((t, k) => (
            <div key={k} className={tiles.length % 2 === 1 && k === tiles.length - 1 ? 'col-span-2' : ''}>
              {t}
            </div>
          ))}
        </div>
      )}
      <Body text={text} />
    </Card>
  )
}

/** Liste „Das lief gut“ (Haken) bzw. „Nächste Woche“ (nummeriert, erstes Ziel in Akzentfarbe). */
function ListCard({ label, items, numbered, i }: { label: string; items: string[]; numbered?: boolean; i: number }) {
  if (!items.length) return null
  return (
    <Card label={label} i={i}>
      <ul className="space-y-2.5">
        {items.map((x, n) => (
          <li key={x} className="flex items-start gap-3 text-[15px] leading-snug text-cocoa">
            {numbered ? (
              <span
                className={`tabular grid h-6 w-6 shrink-0 place-items-center rounded-[8px] text-[12px] font-bold ${
                  n === 0 ? 'bg-brand text-on-brand' : 'bg-sand text-cocoa'
                }`}
              >
                {n + 1}
              </span>
            ) : (
              <span className="grid h-6 w-6 shrink-0 place-items-center rounded-[8px] bg-sand text-good">
                <Check size={14} strokeWidth={3} />
              </span>
            )}
            <span className="pt-0.5">{x}</span>
          </li>
        ))}
      </ul>
    </Card>
  )
}

/** Überschrift über der Hauptkarte: „KW 49 · 30. Nov.–6. Dez.“ (alte Fazits: nur „Deine Woche“). */
function overlineOf(r: StoredReview): string {
  const kw = r.weekStart ? weekNumberLabel(r.weekStart) : null
  return [kw, r.weekLabel].filter(Boolean).join(' · ') || 'Deine Woche'
}

/**
 * Wochenfazit im F2-Stil: dunkle Hauptkarte (Urteil + Trainings gegen das Ziel), dann weiße Karten
 * für Training, Ernährung (nur mit Ernährungs-Bereich), Körper & Erholung (Uhr-Werte nur mit Uhr),
 * „Das lief gut“ und „Nächste Woche“.
 */
export function WeeklyReviewView({ review }: { review: StoredReview }) {
  const { showNutrition, hasWatch } = usePrefs()
  const d = review.data
  const s = review.stats
  const watch = hasWatch ? (s?.watch ?? null) : null

  // Altes Format: nur Fließtext → bereinigt in einer Karte zeigen.
  if (!d) {
    const paragraphs = cleanReviewText(review.text)
      .split(/\n\s*\n/)
      .map((p) => p.trim())
      .filter(Boolean)
    return (
      <div className="space-y-3">
        {s && <TrainingCard text={null} s={s} i={0} />}
        {paragraphs.length > 0 && (
          <section className="card anim-rise space-y-3" style={rise(1)}>
            {paragraphs.map((p, k) => (
              <p key={k} className="whitespace-pre-wrap text-[15px] leading-relaxed text-cocoa">
                {p}
              </p>
            ))}
          </section>
        )}
      </div>
    )
  }

  const nutrition = showNutrition && (d.nutrition || (s?.avgKcal != null && s.daysLogged)) ? true : false
  let i = 1
  return (
    <div className="space-y-3">
      <HeroCard d={d} s={s} overline={overlineOf(review)} />
      <TrainingCard text={d.training || null} s={s} i={i++} />
      {nutrition && <NutritionCard text={d.nutrition} s={s} i={i++} />}
      <BodyCard text={watch ? (d.recovery ?? null) : null} s={s} w={watch} i={i++} />
      <ListCard label="Das lief gut" items={d.wins} i={i++} />
      <ListCard label="Nächste Woche" items={d.focus} numbered i={i++} />
    </div>
  )
}
