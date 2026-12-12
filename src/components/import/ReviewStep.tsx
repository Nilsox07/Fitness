import { ChevronRight, Loader2, TriangleAlert } from 'lucide-react'
import { BigNum } from '../ui/f2'
import { InfoTip } from '../ui/InfoTip'
import { SEG_TRACK, SubCard, segBtn } from '../profile/ui'
import { enter } from '../home/motion'
import type { WeightUnit } from '../../lib/importers/csv'
import type { ForeignExercise, MapTarget } from '../../lib/importers/exerciseMatch'
import type { PlanStats } from '../../lib/importers/plan'
import { previewHero, rangeText, type ImportSummary } from '../../lib/importers/summary'
import type { LibraryExercise } from '../../lib/exerciseLibrary'
import { sportById } from '../../lib/sports'
import type { Exercise } from '../../types'

const de = (n: number) => n.toLocaleString('de-DE')

/** Vorschau: Hauptkarte mit Zahlen und „Übernehmen“, darunter Einheit, Hinweise und die Übungs-Zuordnung. */
export function ReviewStep({
  sourceLabel,
  fileName,
  summary,
  weightLine,
  stats,
  ready,
  unitUnknown,
  unit,
  onUnit,
  badRows,
  foreign,
  mapping,
  own,
  library,
  libraryLoading,
  onEdit,
  onRun,
}: {
  sourceLabel: string
  fileName: string
  summary: ImportSummary
  /** Gewichtsverlauf für die kleine Linie (nur bei reinem Gewichts-Import) */
  weightLine?: number[] | null
  /** Vorschau des Plans (null, solange vorhandene Einträge noch geladen werden) */
  stats: PlanStats | null
  ready: boolean
  unitUnknown: boolean
  unit: WeightUnit
  onUnit: (u: WeightUnit) => void
  badRows: number
  foreign: ForeignExercise[]
  mapping: Record<string, MapTarget>
  own: Exercise[]
  library: LibraryExercise[] | null
  libraryLoading: boolean
  onEdit: (fx: ForeignExercise) => void
  onRun: () => void
}) {
  const big = previewHero(summary)
  const dup = stats ? stats.dupWorkouts + stats.dupFoods + stats.dupWeights + stats.dupActivities : 0
  const nothingNew = !!stats && stats.workouts + stats.activities + stats.foods + stats.weights === 0
  const ownById = new Map(own.map((e) => [e.id, e]))
  const libById = new Map((library ?? []).map((e) => [e.id, e]))

  const notes: string[] = []
  if (stats?.skippedTimed) notes.push(`${de(stats.skippedTimed)} Sätze nur mit Zeit oder Strecke bleiben draußen`)
  if (stats?.skippedCardio) notes.push(`${de(stats.skippedCardio)} Ausdauer-Einträge ohne Dauer bleiben draußen`)
  if (badRows) notes.push(`${de(badRows)} ${badRows === 1 ? 'Zeile ließ' : 'Zeilen ließen'} sich nicht lesen`)

  return (
    <>
      <section className="hero bg-cocoa p-5 text-bg dark:bg-sand-light dark:text-cocoa" style={enter(1)}>
        <p className="truncate text-[13px] font-medium text-bg/60 dark:text-cocoa-light">
          {sourceLabel} erkannt · {fileName}
        </p>
        <div className="mt-2">
          <BigNum value={de(big.n)} unit={big.unit} size="xl" />
        </div>
        {big.lines.map((l, i) => (
          <p key={l} className={`tabular text-[15px] font-semibold ${i === 0 ? 'mt-2' : ''}`}>
            {l}
          </p>
        ))}
        {weightLine && <WeightLine values={weightLine} />}
        <p className="tabular mt-1 text-[13px] text-bg/60 dark:text-cocoa-light">{rangeText(summary)}</p>
        {dup > 0 && (
          <p className="tabular text-[13px] text-bg/60 dark:text-cocoa-light">
            {de(dup)} schon vorhanden – {dup === 1 ? 'wird' : 'werden'} übersprungen
          </p>
        )}
        <button
          type="button"
          className="btn-primary mt-5 h-[54px] w-full gap-2 text-base"
          disabled={!ready || nothingNew}
          onClick={onRun}
        >
          {!ready ? (
            <>
              <Loader2 size={18} className="animate-spin" /> Einen Moment …
            </>
          ) : nothingNew ? (
            'Alles schon da'
          ) : (
            'Jetzt übernehmen'
          )}
        </button>
      </section>

      {unitUnknown && (
        <SubCard style={enter(2)}>
          <InfoTip
            className="text-[12px] text-cocoa-muted"
            info="Die Datei sagt nicht, in welcher Einheit die Gewichte stehen. Pfund rechnen wir in kg um."
          >
            <span className="font-semibold uppercase tracking-[0.06em]">Gewichte in der Datei</span>
          </InfoTip>
          <div className={`${SEG_TRACK} grid-cols-2`} role="radiogroup" aria-label="Einheit der Gewichte">
            {(['kg', 'lbs'] as WeightUnit[]).map((u) => (
              <button
                key={u}
                type="button"
                role="radio"
                aria-checked={unit === u}
                className={segBtn(unit === u)}
                onClick={() => onUnit(u)}
              >
                {u === 'kg' ? 'Kilogramm' : 'Pfund (lbs)'}
              </button>
            ))}
          </div>
        </SubCard>
      )}

      {notes.length > 0 && (
        <div className="space-y-1.5 rounded-[24px] bg-cream p-4" style={enter(3)}>
          {notes.map((n) => (
            <p key={n} className="flex items-start gap-2 text-[13px] text-cocoa-light">
              <TriangleAlert size={15} className="mt-px shrink-0 text-gold" />
              {n}
            </p>
          ))}
        </div>
      )}

      {foreign.length > 0 && (
        <section className="space-y-2" style={enter(4)}>
          <div className="flex items-center justify-between gap-3 px-1">
            <InfoTip
              className="text-[12px] text-cocoa-muted"
              info="Jede Übung deiner alten App ist einer eigenen oder einer Übung aus der Bibliothek zugeordnet. Tippe eine an, um sie zu ändern, neu anzulegen oder wegzulassen."
            >
              <span className="font-semibold uppercase tracking-[0.06em]">Übungen zuordnen</span>
            </InfoTip>
            {libraryLoading && <Loader2 size={14} className="animate-spin text-cocoa-muted" />}
          </div>
          <div className="divide-y divide-sand-dark/40 overflow-hidden rounded-[24px] bg-cream">
            {foreign.map((fx) => {
              const t = mapping[fx.name]
              const info = targetInfo(t, fx, ownById, libById)
              return (
                <button
                  key={fx.name}
                  type="button"
                  onClick={() => onEdit(fx)}
                  className="flex min-h-[3.75rem] w-full items-center gap-3 px-4 py-2.5 text-left transition-colors active:bg-sand/60"
                >
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[15px] font-semibold">{fx.name}</span>
                    <span
                      className={`block truncate text-[13px] ${t?.kind === 'skip' ? 'text-cocoa-muted' : 'text-cocoa-light'}`}
                    >
                      → {info.label}
                    </span>
                  </span>
                  <span className="shrink-0 rounded-[8px] bg-sand px-2 py-1 text-[11px] font-semibold text-cocoa-light">
                    {info.tag}
                  </span>
                  <ChevronRight size={16} className="shrink-0 text-cocoa-muted" />
                </button>
              )
            })}
          </div>
          <p className="px-1 text-xs text-cocoa-muted">
            {de(foreign.length)} {foreign.length === 1 ? 'Übung' : 'Übungen'} · tippe zum Ändern
          </p>
        </section>
      )}
    </>
  )
}

function targetInfo(
  t: MapTarget | undefined,
  fx: ForeignExercise,
  ownById: Map<string, Exercise>,
  libById: Map<string, LibraryExercise>,
): { label: string; tag: string } {
  switch (t?.kind) {
    case 'own':
      return { label: ownById.get(t.id)?.name ?? 'Deine Übung', tag: 'Deine' }
    case 'library':
      return { label: libById.get(t.id)?.name_de ?? fx.name, tag: 'Bibliothek' }
    case 'cardio':
      return { label: sportById(t.sport).label, tag: 'Ausdauer' }
    case 'skip':
      return { label: 'Wird nicht übernommen', tag: 'Aus' }
    default:
      return { label: fx.name, tag: 'Neu' }
  }
}

/** Gewicht als Linie in Textfarbe, letzter Punkt in der Akzentfarbe. */
function WeightLine({ values }: { values: number[] }) {
  const w = 300
  const h = 56
  const min = Math.min(...values)
  const max = Math.max(...values)
  const span = max - min || 1
  const pts = values.map((v, i) => [
    (i / Math.max(1, values.length - 1)) * (w - 8) + 4,
    h - 6 - ((v - min) / span) * (h - 12),
  ])
  const [lx, ly] = pts[pts.length - 1]
  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="mt-3 h-14 w-full" aria-hidden preserveAspectRatio="none">
      <polyline
        points={pts.map((p) => p.join(',')).join(' ')}
        fill="none"
        stroke="currentColor"
        strokeWidth={2}
        strokeLinejoin="round"
        strokeLinecap="round"
        vectorEffect="non-scaling-stroke"
        opacity={0.85}
      />
      <circle cx={lx} cy={ly} r={4} className="fill-brand" />
    </svg>
  )
}
