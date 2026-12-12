import { useLocation, useSearchParams } from 'react-router-dom'
import { useEffect, useMemo, useState } from 'react'
import { Camera, Check, Film, Lock, Play, ScanLine, Trash2 } from 'lucide-react'
import { useBodyScans, useDeleteBodyScan, usePhotoUrls } from '../hooks/useBodyScans'
import { useBodyWeights } from '../hooks/useBodyWeight'
import { useNutritionSettings, useUpsertNutritionSettings } from '../hooks/useNutrition'
import { BodyScanFlow } from '../components/body/BodyScanFlow'
import { BodyWeightCard } from '../components/BodyWeightCard'
import { CompareSlider } from '../components/body/CompareSlider'
import { GoalPathCard } from '../components/body/GoalPathCard'
import { MeasurementsSection } from '../components/body/MeasurementsSection'
import { ProgressHeader, SectionLabel } from '../components/progress/ProgressHeader'
import { enter } from '../components/home/motion'
import { BigNum, Label, Segments } from '../components/ui/f2'
import { localDate } from '../lib/day'
import { daysBetween } from '../components/social/format'
import { InfoTip } from '../components/ui/InfoTip'
import { MetricCard, TrendChart } from '../components/health/Charts'
import {
  PHOTO_INTERVAL_DAYS,
  bfCategory,
  bfChange,
  bfMid,
  bfRangeLabel,
  composition,
  daysSinceLastPhoto,
  katchMcArdle,
  proteinFromLean,
  type BodyScan,
} from '../lib/bodyScan'
import { MIN_TIMELAPSE_PHOTOS, deltaLabel, spanLabel, timelapseFrames } from '../lib/timelapse'
import { TimelapsePlayer } from '../components/body/TimelapsePlayer'

const dateLong = (d: string) =>
  new Date(`${d}T12:00:00`).toLocaleDateString('de-DE', { day: 'numeric', month: 'short', year: 'numeric' })

const dateShort = (d: string) => `${d.slice(8, 10)}.${d.slice(5, 7)}.${d.slice(2, 4)}`

function ago(days: number): string {
  if (days <= 0) return 'heute'
  if (days === 1) return 'gestern'
  if (days < 14) return `vor ${days} Tagen`
  if (days < 60) return `vor ${Math.round(days / 7)} Wochen`
  return `vor ${Math.round(days / 30)} Monaten`
}

/** Körper: Startfoto, Körperfett-Verlauf, Vorher/Nachher-Vergleich. */
export default function Body() {
  // aus dem Widget „Gewicht eintragen“: direkt ins Eingabefeld
  const weighParam = new URLSearchParams(useLocation().search).has('weigh')
  const today = localDate()
  const { data: scans = [], isLoading } = useBodyScans()
  const { data: weights } = useBodyWeights()
  const { data: settings } = useNutritionSettings()
  const saveSettings = useUpsertNutritionSettings()
  const del = useDeleteBodyScan()
  const [flow, setFlow] = useState(false)
  const [pair, setPair] = useState<{ a?: string; b?: string }>({})
  const [confirmDel, setConfirmDel] = useState<string | null>(null)

  const sorted = useMemo(
    () => [...scans].sort((a, b) => a.date.localeCompare(b.date) || a.created_at.localeCompare(b.created_at)),
    [scans],
  )
  const withPhoto = sorted.filter((s) => s.photo_path)
  const { data: urls = {} } = usePhotoUrls(withPhoto.map((s) => s.photo_path!))
  const latest = sorted[sorted.length - 1]
  const latestWeight = weights?.length ? Number(weights[weights.length - 1].weight_kg) : (settings?.weight_kg ?? null)
  const mid = latest ? bfMid(latest) : null
  const comp = mid !== null && latestWeight ? composition(latestWeight, mid) : null
  const change = bfChange(sorted)
  const since = daysSinceLastPhoto(sorted, today)
  const proteinSuggest = comp ? proteinFromLean(comp.leanKg) : null
  const proteinDiff = proteinSuggest !== null && settings ? proteinSuggest - settings.protein_target : 0

  // Körperfett-Verlauf: je Tag die letzte Messung
  const bfPoints = [
    ...new Map(
      sorted.map((s) => [s.date, bfMid(s)] as const).filter((p): p is readonly [string, number] => p[1] != null),
    ).entries(),
  ]
  const a = withPhoto.find((s) => s.id === pair.a) ?? withPhoto[0]
  const b = withPhoto.find((s) => s.id === pair.b) ?? withPhoto[withPhoto.length - 1]

  // Zeitraffer: alle Fotos mit Gewicht zum Aufnahmetag; Direktlink /body?timelapse=1 (Suche)
  const frames = useMemo(() => timelapseFrames(scans, weights ?? []), [scans, weights])
  const canPlay = frames.length >= MIN_TIMELAPSE_PHOTOS
  const [params, setParams] = useSearchParams()
  const [player, setPlayer] = useState(false)
  const wantPlayer = params.has('timelapse')
  useEffect(() => {
    if (!wantPlayer || isLoading) return
    if (canPlay) setPlayer(true)
    setParams({}, { replace: true })
  }, [wantPlayer, isLoading, canPlay, setParams])
  const lastFrame = frames[frames.length - 1]

  function adoptProtein() {
    if (!settings || proteinSuggest === null) return
    const { user_id: _u, updated_at: _t, ...rest } = settings as typeof settings & { updated_at?: string }
    saveSettings.mutate({ ...rest, protein_target: proteinSuggest })
  }

  if (isLoading) return <div className="h-64 animate-pulse rounded-[30px] bg-sand" />

  const due = since !== null && since >= PHOTO_INTERVAL_DAYS

  return (
    <div className="space-y-4">
      <ProgressHeader title="Körper" subtitle="Gewicht, Körperfett & Fotos" />

      {/* Gewicht ist die wichtigste Zahl: dunkle Hauptkarte mit Verlauf und Eintragen */}
      <BodyWeightCard hero focus={weighParam} style={enter(1)} />

      {/* Zielgewicht mit ungefährem Weg */}
      <div style={enter(2)}>
        <GoalPathCard />
      </div>

      {/* Körperfett: letzte Schätzung oder Einstieg mit Startfoto */}
      {latest ? (
        <section className="card space-y-3" style={enter(3)}>
          <div className="flex items-center justify-between gap-2">
            <Label>Körperfett · {ago(daysBetween(latest.date, today))}</Label>
            {change && change.delta !== 0 && (
              <span
                className={`tabular rounded-[8px] px-2 py-0.5 text-xs font-bold ${
                  change.delta < 0 ? 'bg-brand text-on-brand' : 'bg-sand text-cocoa-light'
                }`}
              >
                {change.delta > 0 ? '+' : '−'}
                {Math.abs(change.delta).toLocaleString('de-DE')} Pkt. seit Start
              </span>
            )}
          </div>
          <div className="flex items-center gap-4">
            {latest.photo_path && urls[latest.photo_path] ? (
              <img src={urls[latest.photo_path]} alt="" className="h-24 w-[4.5rem] shrink-0 rounded-2xl object-cover" />
            ) : (
              <span className="grid h-24 w-[4.5rem] shrink-0 place-items-center rounded-2xl bg-sand text-cocoa-muted">
                <ScanLine size={24} />
              </span>
            )}
            <div className="min-w-0 flex-1">
              <BigNum value={bfRangeLabel(latest)} size="lg" />
              <p className="mt-1.5 truncate text-xs text-cocoa-light">
                {mid !== null && settings?.sex ? bfCategory(mid, settings.sex) : 'geschätzt'}
              </p>
            </div>
          </div>
          <button
            className={`btn h-11 w-full gap-2 text-sm ${due ? 'bg-cocoa text-bg' : 'bg-sand text-cocoa'}`}
            onClick={() => setFlow(true)}
          >
            <Camera size={17} />
            {since === null ? 'Foto hinzufügen' : due ? 'Zeit für ein Vergleichsfoto' : 'Neue Messung'}
          </button>
          {since !== null && !due && (
            <p className="text-center text-[11px] text-cocoa-muted">
              Nächstes Vergleichsfoto in ca. {Math.max(1, Math.ceil((PHOTO_INTERVAL_DAYS - since) / 7))} Wochen
            </p>
          )}
        </section>
      ) : (
        /* Noch keine Messung: eine klare Aktion als dunkle Kachel */
        <section className="ink space-y-3 rounded-[24px] bg-cocoa p-4 text-bg dark:text-cocoa" style={enter(3)}>
          <div className="flex items-center gap-3">
            <span className="grid h-12 w-12 shrink-0 place-items-center rounded-[14px] bg-bg/10 dark:bg-white/10">
              <ScanLine size={22} />
            </span>
            <div className="min-w-0">
              <p className="font-semibold">Dein Startfoto</p>
              <p className="text-xs opacity-60">Körperfett schätzen – später vergleichst du.</p>
            </div>
          </div>
          <button className="btn-primary h-11 w-full gap-2 text-sm" onClick={() => setFlow(true)}>
            <Camera size={17} /> Startfoto aufnehmen
          </button>
        </section>
      )}

      {/* Zeitraffer: kleine dunkle Kachel direkt unter dem Foto-Bereich */}
      {canPlay && lastFrame && (
        <button
          type="button"
          onClick={() => setPlayer(true)}
          style={enter(4)}
          className="ink press flex w-full items-center gap-4 rounded-[24px] bg-cocoa p-4 text-left text-bg dark:text-cocoa"
          aria-label={`Zeitraffer abspielen, ${frames.length} Fotos`}
        >
          <span className="relative h-[68px] w-[76px] shrink-0" aria-hidden>
            {[frames[0], frames[Math.floor(frames.length / 2)], lastFrame].map((f, i) =>
              urls[f.path] ? (
                <img
                  key={f.id + i}
                  src={urls[f.path]}
                  alt=""
                  className="absolute top-0 h-[68px] w-[51px] rounded-[12px] object-cover ring-2 ring-cocoa dark:ring-[rgb(var(--c-raised))]"
                  style={{ left: i * 12.5, zIndex: i }}
                />
              ) : (
                <span
                  key={f.id + i}
                  className="absolute top-0 h-[68px] w-[51px] rounded-[12px] bg-bg/15 ring-2 ring-cocoa dark:bg-white/10 dark:ring-[rgb(var(--c-raised))]"
                  style={{ left: i * 12.5, zIndex: i }}
                />
              ),
            )}
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-[12px] font-semibold uppercase tracking-[0.06em] opacity-60">Zeitraffer</span>
            <span className="mt-0.5 block truncate text-[17px] font-bold leading-tight">
              {frames.length} Fotos · {spanLabel(lastFrame.day)}
            </span>
            <span className="tabular mt-0.5 block truncate text-xs opacity-60">
              {lastFrame.deltaKg !== null && lastFrame.day > 0
                ? `${deltaLabel(lastFrame.deltaKg)} seit dem ersten Foto`
                : 'Dein Weg als kurzer Film'}
            </span>
          </span>
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-brand text-on-brand">
            <Play size={18} className="ml-0.5 fill-current" />
          </span>
        </button>
      )}

      <div style={enter(5)}>
        <MeasurementsSection />
      </div>

      {withPhoto.length >= 2 && a && b && (
        <section style={enter(6)}>
          <SectionLabel
            right={<span className="text-xs text-cocoa-muted">{daysBetween(a.date, b.date)} Tage dazwischen</span>}
          >
            Vorher / Nachher
          </SectionLabel>
          <div className="space-y-2">
            {urls[a.photo_path!] && urls[b.photo_path!] ? (
              <CompareSlider
                before={urls[a.photo_path!]}
                after={urls[b.photo_path!]}
                beforeLabel={dateLong(a.date)}
                afterLabel={dateLong(b.date)}
              />
            ) : (
              <div className="aspect-[3/4] w-full animate-pulse rounded-[24px] bg-sand" />
            )}
            <div className="grid grid-cols-2 gap-2">
              {(['a', 'b'] as const).map((k) => (
                <select
                  key={k}
                  aria-label={k === 'a' ? 'Vorher-Foto' : 'Nachher-Foto'}
                  className="h-11 w-full rounded-full bg-cream px-4 text-sm font-semibold text-cocoa outline-none"
                  value={(k === 'a' ? a : b).id}
                  onChange={(e) => setPair((p) => ({ ...p, [k]: e.target.value }))}
                >
                  {withPhoto.map((s) => (
                    <option key={s.id} value={s.id}>
                      {k === 'a' ? 'Vorher: ' : 'Nachher: '}
                      {dateShort(s.date)}
                    </option>
                  ))}
                </select>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Weniger als 3 Fotos: kurz erklären, wie der Zeitraffer entsteht (kein leerer Player) */}
      {frames.length > 0 && !canPlay && (
        <section className="card flex items-center gap-3" style={enter(6)}>
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-[14px] bg-sand text-cocoa-light">
            <Film size={20} />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-semibold">
              Zeitraffer ab {MIN_TIMELAPSE_PHOTOS} Fotos · noch {MIN_TIMELAPSE_PHOTOS - frames.length}
            </span>
            <span className="block truncate text-xs text-cocoa-light">Alle 4–8 Wochen, gleiche Pose & Licht</span>
            <Segments value={frames.length} total={MIN_TIMELAPSE_PHOTOS} className="mt-2" />
          </span>
        </section>
      )}

      {comp && (
        <MetricCard
          title="Zusammensetzung"
          index={7}
          right={
            latestWeight ? (
              <span className="tabular text-xs text-cocoa-muted">bei {latestWeight.toLocaleString('de-DE')} kg</span>
            ) : undefined
          }
        >
          <div className="grid grid-cols-2 gap-3">
            <div>
              <BigNum value={comp.fatKg.toLocaleString('de-DE')} unit="kg" />
              <p className="mt-1 flex items-center gap-1.5 text-xs text-cocoa-light">
                <span className="h-2 w-2 rounded-full bg-brand" aria-hidden /> Fettmasse
              </p>
            </div>
            <div>
              <BigNum value={comp.leanKg.toLocaleString('de-DE')} unit="kg" />
              <p className="mt-1 flex items-center gap-1.5 text-xs text-cocoa-light">
                <span className="h-2 w-2 rounded-full bg-sand-dark" aria-hidden /> Fettfreie Masse
              </p>
            </div>
          </div>
          <div className="flex h-2.5 gap-1" aria-hidden>
            <div className="anim-grow-x h-full rounded-full bg-brand" style={{ width: `${Math.min(100, mid!)}%` }} />
            <div className="h-full flex-1 rounded-full bg-sand" />
          </div>
          <p className="text-xs leading-snug text-cocoa-light">
            Grundumsatz ca.{' '}
            <b className="tabular text-cocoa">{katchMcArdle(comp.leanKg).toLocaleString('de-DE')} kcal</b> · Eiweiß ca.{' '}
            <b className="tabular text-cocoa">{proteinSuggest} g</b> am Tag (nach fettfreier Masse)
          </p>
          {settings && Math.abs(proteinDiff) >= 15 && (
            <button
              className="btn h-11 w-full gap-2 bg-sand text-sm text-cocoa"
              onClick={adoptProtein}
              disabled={saveSettings.isPending || saveSettings.isSuccess}
            >
              {saveSettings.isSuccess ? (
                <>
                  <Check size={16} /> Eiweißziel auf {proteinSuggest} g gesetzt
                </>
              ) : (
                `Eiweißziel ${settings.protein_target} → ${proteinSuggest} g übernehmen`
              )}
            </button>
          )}
        </MetricCard>
      )}

      {sorted.length > 0 && (
        <section style={enter(8)}>
          <SectionLabel
            right={
              <span className="text-xs text-cocoa-muted">
                {sorted.length} {sorted.length === 1 ? 'Messung' : 'Messungen'}
              </span>
            }
          >
            Körperfett-Verlauf
          </SectionLabel>
          {bfPoints.length >= 2 && (
            <div className="card mb-3 space-y-1">
              <TrendChart points={bfPoints} unit="%" decimals={0} height={100} />
              <p className="text-[11px] text-cocoa-muted">Mitte der Schätzung</p>
            </div>
          )}
          <div className="divide-y divide-sand-dark/40 overflow-hidden rounded-[24px] bg-cream">
            {[...sorted].reverse().map((s: BodyScan) => (
              <div key={s.id} className="flex items-center gap-3 p-3">
                {s.photo_path && urls[s.photo_path] ? (
                  <img src={urls[s.photo_path]} alt="" className="h-14 w-11 shrink-0 rounded-lg object-cover" />
                ) : (
                  <span className="grid h-14 w-11 shrink-0 place-items-center rounded-lg bg-sand text-cocoa-muted">
                    <ScanLine size={16} />
                  </span>
                )}
                <div className="min-w-0 flex-1">
                  <div className="tabular text-sm font-semibold">{bfRangeLabel(s)}</div>
                  <div className="text-xs text-cocoa-light">
                    {dateLong(s.date)} · {s.source === 'manual' ? 'selbst eingetragen' : 'KI-Schätzung'}
                    {s.weight_kg ? ` · ${Number(s.weight_kg).toLocaleString('de-DE')} kg` : ''}
                  </div>
                </div>
                {confirmDel === s.id ? (
                  <button
                    className="h-9 rounded-[10px] bg-cocoa px-3.5 text-xs font-semibold text-bg"
                    onClick={() => del.mutate(s, { onSettled: () => setConfirmDel(null) })}
                    disabled={del.isPending}
                  >
                    Löschen
                  </button>
                ) : (
                  <button
                    className="-mr-1 grid h-11 w-11 place-items-center rounded-full text-cocoa-muted active:bg-sand"
                    onClick={() => setConfirmDel(s.id)}
                    aria-label="Messung löschen"
                  >
                    <Trash2 size={16} />
                  </button>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      <InfoTip
        className="px-1 text-xs text-cocoa-muted"
        info="Nur du siehst deine Fotos – auch Freunde nicht. Beim Löschen einer Messung ist das Foto endgültig weg. Die Schätzung ist ein Richtwert, keine medizinische Messung."
      >
        <span className="flex items-center gap-1.5">
          <Lock size={13} className="shrink-0" /> Deine Fotos sind privat
        </span>
      </InfoTip>

      {flow && <BodyScanFlow settings={settings} weightKg={latestWeight} onClose={() => setFlow(false)} />}
      {player && canPlay && <TimelapsePlayer frames={frames} urls={urls} onClose={() => setPlayer(false)} />}
    </div>
  )
}
