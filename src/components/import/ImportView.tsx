import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import { FileUp, Loader2, TriangleAlert } from 'lucide-react'
import { usePrefs } from '../../lib/prefs'
import { getDayCutoff } from '../../lib/day'
import { getLinks } from '../../lib/exerciseLibrary'
import { errText } from '../../lib/errorText'
import { useExercises } from '../../hooks/useExercises'
import { useBodyWeights } from '../../hooks/useBodyWeight'
import { useLibrary } from '../library/useLibrary'
import { enter } from '../home/motion'
import type { CsvTable, WeightUnit } from '../../lib/importers/csv'
import { parseWithColumns, readImportFile, type FileResult } from '../../lib/importers/detect'
import type { GenericColumns } from '../../lib/importers/generic'
import {
  collectExercises,
  exercisesToCreate,
  makeResolver,
  ownByLibrary,
  suggestTarget,
  type ForeignExercise,
  type MapTarget,
} from '../../lib/importers/exerciseMatch'
import { buildPlan, type ExistingData } from '../../lib/importers/plan'
import {
  readLastImport,
  saveLastImport,
  sourcesLabel,
  summarize,
  type LastImport,
  type SourceTile,
} from '../../lib/importers/summary'
import type { ParsedImport } from '../../lib/importers/types'
import { hasDurationColumn, loadExisting, undoImport } from './importApi'
import { IMPORT_QUERY_KEYS, useImportRunner } from './useImportRunner'
import { LastImportTile, SourcePicker } from './SourcePicker'
import { ColumnsStep } from './ColumnsStep'
import { ReviewStep } from './ReviewStep'
import { MapSheet } from './MapSheet'
import { DoneHero, RunningHero } from './RunHero'

type Stage =
  | { step: 'pick' }
  | { step: 'reading'; name: string }
  | { step: 'columns'; name: string; table: CsvTable; cols: GenericColumns }
  | { step: 'review'; name: string; data: ParsedImport; table?: CsvTable; cols?: GenericColumns }
  | { step: 'error'; message: string }

const ACCEPT = '.csv,.txt,.zip,text/csv,text/plain,text/comma-separated-values,application/zip,application/vnd.ms-excel'

/** Profil › Daten übernehmen: Export einer anderen App lesen, prüfen, zuordnen und in Paketen speichern. */
export function ImportView() {
  const navigate = useNavigate()
  const { showNutrition } = usePrefs()
  const inputRef = useRef<HTMLInputElement>(null)
  const tileRef = useRef<SourceTile | null>(null)
  const fileRef = useRef<{ name: string; bytes: Uint8Array } | null>(null)
  const [stage, setStage] = useState<Stage>({ step: 'pick' })
  const [unit, setUnit] = useState<WeightUnit>('kg')
  const [mapping, setMapping] = useState<Record<string, MapTarget>>({})
  const [editing, setEditing] = useState<ForeignExercise | null>(null)
  const [existing, setExisting] = useState<ExistingData | null>(null)
  const [durationColumn, setDurationColumn] = useState(true)
  const [last, setLast] = useState<LastImport | null>(() => readLastImport())
  const [undoing, setUndoing] = useState(false)
  const [undoMsg, setUndoMsg] = useState<string | null>(null)
  const runner = useImportRunner()
  const qc = useQueryClient()

  const review = stage.step === 'review' ? stage : null
  const data = review?.data ?? null
  const { data: ownData, isSuccess: ownReady } = useExercises()
  const own = useMemo(() => ownData ?? [], [ownData])
  const { data: weights } = useBodyWeights()
  const { list: library, loading: libraryLoading, error: libraryError } = useLibrary(!!data?.workouts.length)
  const libraryDone = !!library || !!libraryError

  const foreign = useMemo(() => (data ? collectExercises(data.workouts, data.hints) : []), [data])
  const byLibrary = useMemo(() => ownByLibrary(own, library, getLinks()), [own, library])

  // Vorschläge, sobald eigene Übungen und Bibliothek da sind (bereits geänderte bleiben)
  useEffect(() => {
    if (!foreign.length || !ownReady || !libraryDone) return
    setMapping((cur) => {
      const next = { ...cur }
      for (const fx of foreign) next[fx.name] ??= suggestTarget(fx, own, library, byLibrary)
      return next
    })
  }, [foreign, own, ownReady, library, libraryDone, byLibrary])

  // Vorhandene Einträge im Zeitraum laden → Vorschau „schon da“
  const range = useMemo(() => (data ? summarize(data) : null), [data])
  const running = runner.state.phase === 'running'
  useEffect(() => {
    if (!range?.first || !range.last || running) return
    let alive = true
    setExisting(null)
    void hasDurationColumn().then((v) => alive && setDurationColumn(v))
    loadExisting(range.first, range.last)
      .then((e) => alive && setExisting(e))
      .catch(() => alive && setExisting({ sets: [], foods: [], weightDates: [], activities: [] }))
    return () => {
      alive = false
    }
  }, [range?.first, range?.last, running])

  const bodyKg = weights?.length ? Number(weights[weights.length - 1].weight_kg) : 75
  const label = data ? sourcesLabel(data.sources) : ''
  const mapped = foreign.every((f) => mapping[f.name])

  const preview = useMemo(() => {
    if (!data || !existing || !mapped) return null
    const placeholder = new Map(exercisesToCreate(foreign, mapping, own, byLibrary, library).map((c) => [c.key, c.key]))
    const resolve = makeResolver(foreign, mapping, own, byLibrary, placeholder)
    return buildPlan(data, resolve, existing, { durationColumn, bodyKg, sourceLabel: label })
  }, [data, existing, mapped, foreign, mapping, own, byLibrary, library, durationColumn, bodyKg, label])

  const dayCutoffH = getDayCutoff()

  function pickFile(tile: SourceTile | null) {
    tileRef.current = tile
    setUndoMsg(null)
    inputRef.current?.click()
  }

  function accept(r: FileResult, name: string, keep?: { table: CsvTable; cols: GenericColumns }) {
    if (r.status === 'error') return setStage({ step: 'error', message: r.message })
    if (r.status === 'columns') {
      const guess = tileRef.current === 'scale' ? { ...r.guess, kind: 'weight' as const } : r.guess
      return setStage({ step: 'columns', name, table: r.table, cols: guess })
    }
    const d = showNutrition ? r.data : { ...r.data, foods: [] }
    if (!d.workouts.length && !d.weights.length && !d.foods.length) {
      return setStage({
        step: 'error',
        message: 'In der Datei steht nur Ernährung – schalte unter „Bereiche“ die Ernährung ein, um sie zu übernehmen.',
      })
    }
    setStage({ step: 'review', name, data: d, ...keep })
  }

  async function onFile(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0]
    e.target.value = ''
    if (!f) return
    runner.reset()
    setMapping({})
    setUnit('kg')
    setStage({ step: 'reading', name: f.name })
    try {
      const bytes = new Uint8Array(await f.arrayBuffer())
      fileRef.current = { name: f.name, bytes }
      // kurz Luft lassen, damit „Lese Datei …“ erscheint, bevor große Dateien geparst werden
      await new Promise((r) => setTimeout(r, 30))
      accept(await readImportFile(f.name, bytes, { unit: 'kg', dayCutoffH }), f.name)
    } catch (err) {
      setStage({ step: 'error', message: errText(err, 'Die Datei konnte nicht gelesen werden.') })
    }
  }

  /** Einheit geändert → Datei mit kg bzw. lbs neu lesen (Zuordnung bleibt). */
  async function changeUnit(u: WeightUnit) {
    if (!review) return
    setUnit(u)
    const o = { unit: u, dayCutoffH }
    if (review.table && review.cols)
      accept(parseWithColumns(review.table, review.cols, o), review.name, { table: review.table, cols: review.cols })
    else if (fileRef.current) accept(await readImportFile(fileRef.current.name, fileRef.current.bytes, o), review.name)
  }

  function start() {
    if (!data) return
    void runner.run({ data, foreign, mapping, own, library, label, bodyKg }).then(() => setLast(readLastImport()))
  }

  async function undo() {
    if (!last) return
    setUndoing(true)
    setUndoMsg(null)
    try {
      await undoImport(last)
      saveLastImport(null)
      setLast(null)
      restart()
      setUndoMsg('Letzter Import entfernt.')
    } catch (e) {
      setUndoMsg(errText(e, 'Rückgängig hat nicht geklappt – bitte nochmal versuchen.'))
    } finally {
      setUndoing(false)
      for (const k of IMPORT_QUERY_KEYS) void qc.invalidateQueries({ queryKey: k })
    }
  }

  function restart() {
    runner.reset()
    setStage({ step: 'pick' })
    setMapping({})
    setLast(readLastImport())
  }

  const run = runner.state
  const doneTarget = (() => {
    if (run.phase !== 'done' && run.phase !== 'cancelled') return null
    const s = run.result.saved
    if (s.workouts) return { label: 'Zum Verlauf', to: '/history?view=training' }
    if (s.foods) return { label: 'Zum Ernährungs-Tagebuch', to: '/nutrition' }
    if (s.weights) return { label: 'Zum Gewichtsverlauf', to: '/body' }
    return null
  })()

  const fileInput = (
    <input ref={inputRef} type="file" accept={ACCEPT} className="hidden" onChange={onFile} data-testid="import-file" />
  )

  // ---- Import läuft oder ist fertig
  if (run.phase === 'running')
    return (
      <>
        <RunningHero state={run} onCancel={runner.cancel} />
        <p className="px-1 text-[13px] leading-snug text-cocoa-muted" style={enter(2)}>
          Bleib kurz auf dieser Seite. Schon Gespeichertes bleibt auch beim Abbrechen – und lässt sich rückgängig
          machen.
        </p>
      </>
    )
  if (run.phase !== 'idle') {
    return (
      <>
        <DoneHero state={run} target={doneTarget} onGo={() => doneTarget && navigate(doneTarget.to)} onRetry={start} />
        <button type="button" className="btn h-12 w-full bg-cream text-cocoa" onClick={restart} style={enter(2)}>
          Weitere Datei übernehmen
        </button>
        {last && <LastImportTile last={last} undoing={undoing} onUndo={undo} style={enter(3)} />}
        {undoMsg && <p className="px-1 text-center text-[13px] text-cocoa-light">{undoMsg}</p>}
      </>
    )
  }

  return (
    <>
      {fileInput}

      {stage.step === 'pick' && (
        <>
          <SourcePicker
            showNutrition={showNutrition}
            onPick={pickFile}
            last={last}
            undoing={undoing}
            onUndo={undo}
            notice={undoMsg}
          />
        </>
      )}

      {stage.step === 'reading' && (
        <section className="hero flex items-center gap-3 bg-cocoa p-5 text-bg dark:bg-sand-light dark:text-cocoa">
          <Loader2 size={22} className="shrink-0 animate-spin" />
          <span className="min-w-0">
            <span className="block text-[17px] font-semibold">Lese Datei …</span>
            <span className="block truncate text-[13px] text-bg/60 dark:text-cocoa-light">{stage.name}</span>
          </span>
        </section>
      )}

      {stage.step === 'error' && (
        <>
          <section className="hero bg-cocoa p-5 text-bg dark:bg-sand-light dark:text-cocoa" style={enter(1)}>
            <span className="grid h-12 w-12 place-items-center rounded-full bg-bg/10 dark:bg-white/10">
              <TriangleAlert size={22} className="text-gold" />
            </span>
            <p className="mt-3 text-[22px] font-bold leading-tight tracking-[-0.03em]">Das hat nicht geklappt</p>
            <p className="mt-1 text-[14px] text-bg/70 dark:text-cocoa-light">{stage.message}</p>
            <button
              type="button"
              className="btn-primary mt-5 h-[54px] w-full gap-2 text-base"
              onClick={() => pickFile(tileRef.current)}
            >
              <FileUp size={18} /> Andere Datei wählen
            </button>
          </section>
          <button type="button" className="btn h-12 w-full bg-cream text-cocoa" onClick={restart} style={enter(2)}>
            Zurück zur Auswahl
          </button>
        </>
      )}

      {stage.step === 'columns' && (
        <ColumnsStep
          name={stage.name}
          table={stage.table}
          cols={stage.cols}
          onChange={(cols) => setStage({ ...stage, cols })}
          onNext={() =>
            accept(parseWithColumns(stage.table, stage.cols, { unit, dayCutoffH }), stage.name, {
              table: stage.table,
              cols: stage.cols,
            })
          }
        />
      )}

      {review && range && (
        <>
          <ReviewStep
            sourceLabel={label}
            fileName={review.name}
            summary={range}
            weightLine={
              !review.data.workouts.length && !review.data.foods.length
                ? thin(
                    review.data.weights.map((w) => w.kg),
                    60,
                  )
                : null
            }
            stats={preview?.stats ?? null}
            ready={!!preview}
            unitUnknown={review.data.unitUnknown}
            unit={unit}
            onUnit={(u) => void changeUnit(u)}
            badRows={review.data.badRows}
            foreign={foreign}
            mapping={mapping}
            own={own}
            library={library}
            libraryLoading={libraryLoading}
            onEdit={setEditing}
            onRun={start}
          />
          <button type="button" className="btn h-12 w-full bg-cream text-cocoa" onClick={restart} style={enter(5)}>
            Andere Datei wählen
          </button>
        </>
      )}

      {editing && (
        <MapSheet
          fx={editing}
          current={mapping[editing.name]}
          own={own}
          library={library}
          byLibrary={byLibrary}
          onPick={(t) => setMapping((m) => ({ ...m, [editing.name]: t }))}
          onClose={() => setEditing(null)}
        />
      )}
    </>
  )
}

/** Höchstens `n` gleichmäßig verteilte Werte (für kleine Linien). */
function thin(xs: number[], n: number): number[] | null {
  if (xs.length < 2) return null
  if (xs.length <= n) return xs
  return Array.from({ length: n }, (_, i) => xs[Math.round((i / (n - 1)) * (xs.length - 1))])
}
