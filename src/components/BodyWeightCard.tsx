import { useMemo, useState, useEffect, useRef, type CSSProperties } from 'react'
import { useBodyWeights, useUpsertBodyWeight } from '../hooks/useBodyWeight'
import { CycleWaterNote } from './CycleWaterNote'
import { HERO_CLS, HERO_SUB, HeroChip, Spark } from './health/ui'
import { BigNum, Label } from './ui/f2'

function todayLocal(): string {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

/**
 * Körpergewicht: letzter Wert groß, Verlauf als Linie (Textfarbe, Akzent-Punkt), darunter Eintragen.
 * `focus`: direkt zum Eintragen (z. B. aus dem Widget „Gewicht eintragen“).
 * `hero`: als dunkle Hauptkarte (Körper-Seite) – sonst weiße Karte (Heute, Ernährung).
 */
export function BodyWeightCard({
  focus = false,
  hero = false,
  style,
}: { focus?: boolean; hero?: boolean; style?: CSSProperties } = {}) {
  const inputRef = useRef<HTMLInputElement>(null)
  useEffect(() => {
    if (!focus) return
    const id = setTimeout(() => {
      inputRef.current?.scrollIntoView({ block: 'center', behavior: 'smooth' })
      inputRef.current?.focus()
    }, 350)
    return () => clearTimeout(id)
  }, [focus])
  const { data: weights } = useBodyWeights()
  const upsert = useUpsertBodyWeight()
  const today = todayLocal()

  const latest = weights && weights.length ? weights[weights.length - 1] : null
  const [value, setValue] = useState('')

  const chartData = useMemo(
    () => (weights ?? []).slice(-30).map((w) => ({ date: w.date, kg: Number(w.weight_kg) })),
    [weights],
  )

  const trend = chartData.length >= 2 ? Math.round((chartData[chartData.length - 1].kg - chartData[0].kg) * 10) / 10 : 0

  function save() {
    const kg = parseFloat(value.replace(',', '.'))
    if (!Number.isFinite(kg) || kg <= 0) return
    upsert.mutate({ date: today, weight_kg: kg })
    setValue('')
  }

  const loggedToday = weights?.some((w) => w.date === today) ?? false
  const fmtKg = (n: number) => n.toLocaleString('de-DE', { maximumFractionDigits: 1 })
  const trendText = `${trend > 0 ? '+' : trend < 0 ? '−' : '±'}${fmtKg(Math.abs(trend))} kg`
  const since =
    chartData.length >= 2
      ? `seit ${Number(chartData[0].date.slice(8))}.${Number(chartData[0].date.slice(5, 7))}.`
      : null

  const input = (
    <div className="flex gap-2">
      <div className="relative min-w-0 flex-1">
        <input
          ref={inputRef}
          className={
            hero
              ? 'tabular h-12 w-full rounded-full bg-bg/10 px-4 pr-10 text-base text-bg outline-none ring-1 ring-bg/10 transition placeholder:text-bg/40 focus:ring-2 focus:ring-ruby dark:bg-white/5 dark:text-cocoa dark:ring-white/10 dark:placeholder:text-cocoa-muted'
              : 'input tabular h-12 rounded-full px-4 pr-10 text-base'
          }
          inputMode="decimal"
          aria-label="Gewicht in kg"
          placeholder={latest ? fmtKg(Number(latest.weight_kg)) : 'Gewicht'}
          value={value}
          onChange={(e) => setValue(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && save()}
        />
        <span
          className={`pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-sm ${
            hero ? HERO_SUB : 'text-cocoa-muted'
          }`}
        >
          kg
        </span>
      </div>
      <button
        className={hero ? 'btn-primary h-12 shrink-0' : 'btn h-12 shrink-0 bg-cocoa text-bg disabled:opacity-40'}
        onClick={save}
        disabled={upsert.isPending || !value.trim()}
      >
        {loggedToday ? 'Ändern' : 'Eintragen'}
      </button>
    </div>
  )

  if (hero) {
    return (
      <div className="space-y-3" style={style}>
        <section className={HERO_CLS}>
          <div className="flex min-h-[22px] items-center justify-between gap-2">
            <p className={`text-[12px] font-semibold uppercase tracking-[0.06em] ${HERO_SUB}`}>Gewicht</p>
            {chartData.length >= 2 && <HeroChip accent={false}>{`${trendText} ${since}`}</HeroChip>}
          </div>
          {latest ? (
            <p className="mt-2 flex items-baseline gap-1.5">
              <span className="tabular text-[46px] font-bold leading-none tracking-[-0.045em]">
                {fmtKg(Number(latest.weight_kg))}
              </span>
              <span className={`text-[15px] font-medium ${HERO_SUB}`}>kg</span>
            </p>
          ) : (
            <p className="mt-2 text-[17px] font-semibold">Trag dein Gewicht ein, um den Verlauf zu sehen.</p>
          )}
          {chartData.length >= 2 && <Spark dark values={chartData.map((d) => d.kg)} height={64} className="mt-4" />}
          <div className="mt-5">{input}</div>
        </section>
        <CycleWaterNote />
      </div>
    )
  }

  return (
    <section className="card space-y-3" style={style}>
      <CycleWaterNote />
      <div className="flex items-center justify-between gap-2">
        <Label>Körpergewicht</Label>
        {chartData.length >= 2 && (
          <span className="tabular rounded-[8px] bg-sand px-2 py-0.5 text-xs font-bold text-cocoa-light">
            {trendText}
          </span>
        )}
      </div>
      <div className="flex items-end gap-4">
        {latest ? (
          <BigNum value={fmtKg(Number(latest.weight_kg))} unit="kg" size="lg" className="shrink-0" />
        ) : (
          <p className="text-sm text-cocoa-light">Trag dein Gewicht ein, um den Verlauf zu sehen.</p>
        )}
        {chartData.length >= 2 && <Spark values={chartData.map((d) => d.kg)} height={40} className="flex-1" />}
      </div>
      {input}
    </section>
  )
}
