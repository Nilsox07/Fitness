import { ChevronDown } from 'lucide-react'
import { BigNum, Label } from '../ui/f2'
import { SEG_TRACK, SubCard, segBtn } from '../profile/ui'
import { enter } from '../home/motion'
import type { CsvTable } from '../../lib/importers/csv'
import { columnsComplete, type ColumnKey, type GenericColumns, type GenericKind } from '../../lib/importers/generic'

const FIELDS: Record<GenericKind, { key: ColumnKey; label: string; required?: boolean }[]> = {
  training: [
    { key: 'date', label: 'Datum', required: true },
    { key: 'exercise', label: 'Übung', required: true },
    { key: 'reps', label: 'Wiederholungen', required: true },
    { key: 'weight', label: 'Gewicht' },
    { key: 'setType', label: 'Satz-Art' },
    { key: 'workout', label: 'Trainingsname' },
    { key: 'seconds', label: 'Dauer' },
  ],
  weight: [
    { key: 'date', label: 'Datum', required: true },
    { key: 'weight', label: 'Körpergewicht', required: true },
  ],
}

/** Unbekannte CSV: Spalten zuordnen (vorausgefüllt mit geratenen Spalten). */
export function ColumnsStep({
  name,
  table,
  cols,
  onChange,
  onNext,
}: {
  name: string
  table: CsvTable
  cols: GenericColumns
  onChange: (c: GenericColumns) => void
  onNext: () => void
}) {
  const complete = columnsComplete(cols)
  const sample = (i: number) => table.rows.find((r) => (r[i] ?? '').trim())?.[i]?.trim() ?? ''
  return (
    <>
      <section className="hero bg-cocoa p-5 text-bg dark:bg-sand-light dark:text-cocoa" style={enter(1)}>
        <p className="truncate text-[13px] font-medium text-bg/60 dark:text-cocoa-light">Unbekanntes Format · {name}</p>
        <div className="mt-2">
          <BigNum value={table.rows.length.toLocaleString('de-DE')} unit="Zeilen" size="xl" />
        </div>
        <p className="mt-2 text-[14px] text-bg/60 dark:text-cocoa-light">Sag kurz, was in welcher Spalte steht.</p>
        <button
          type="button"
          className="btn-primary mt-5 h-[54px] w-full text-base"
          disabled={!complete}
          onClick={onNext}
        >
          Weiter
        </button>
      </section>

      <SubCard style={enter(2)}>
        <Label>Was steckt drin?</Label>
        <div className={`${SEG_TRACK} grid-cols-2`} role="radiogroup" aria-label="Art der Daten">
          {(['training', 'weight'] as GenericKind[]).map((k) => (
            <button
              key={k}
              type="button"
              role="radio"
              aria-checked={cols.kind === k}
              className={segBtn(cols.kind === k)}
              onClick={() => onChange({ ...cols, kind: k })}
            >
              {k === 'training' ? 'Training' : 'Körpergewicht'}
            </button>
          ))}
        </div>
      </SubCard>

      <div className="divide-y divide-sand-dark/40 overflow-hidden rounded-[24px] bg-cream" style={enter(3)}>
        {FIELDS[cols.kind].map((f) => {
          const i = cols[f.key]
          return (
            <label key={f.key} className="flex min-h-[3.5rem] items-center gap-3 px-4 py-2.5">
              <span className="min-w-0 flex-1">
                <span className="block text-[15px] font-semibold">
                  {f.label}
                  {f.required && <span className="text-cocoa-muted"> *</span>}
                </span>
                <span className="block truncate text-xs text-cocoa-light">
                  {i >= 0 ? sample(i) || 'leer' : f.required ? 'Bitte wählen' : 'Nicht vorhanden'}
                </span>
              </span>
              <span className="relative max-w-[52%] shrink-0">
                <select
                  className="h-10 w-full appearance-none truncate rounded-[12px] bg-sand py-0 pl-3 pr-8 text-[14px] font-semibold text-cocoa outline-none"
                  value={i}
                  onChange={(e) => onChange({ ...cols, [f.key]: Number(e.target.value) })}
                  aria-label={f.label}
                >
                  <option value={-1}>—</option>
                  {table.headers.map((h, hi) => (
                    <option key={hi} value={hi}>
                      {h || `Spalte ${hi + 1}`}
                    </option>
                  ))}
                </select>
                <ChevronDown
                  size={15}
                  className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-cocoa-muted"
                />
              </span>
            </label>
          )
        })}
      </div>
      <p className="-mt-2 px-1 text-xs text-cocoa-muted">* Pflicht – der Rest hilft, muss aber nicht sein.</p>
    </>
  )
}
