import type { CSSProperties } from 'react'
import { FileSpreadsheet, Scale, ShieldCheck, Undo2, Upload } from 'lucide-react'
import { InfoTip } from '../ui/InfoTip'
import { Label } from '../ui/f2'
import { enter } from '../home/motion'
import { SOURCES, lastImportText, type LastImport, type SourceTile } from '../../lib/importers/summary'

/** Start: Datei wählen (Format wird erkannt) oder App antippen – je mit kurzer Export-Anleitung. */
export function SourcePicker({
  showNutrition,
  onPick,
  last,
  undoing,
  onUndo,
  notice,
}: {
  showNutrition: boolean
  /** kurze Rückmeldung (z. B. nach „Rückgängig“) */
  notice?: string | null
  onPick: (tile: SourceTile | null) => void
  last: LastImport | null
  undoing: boolean
  onUndo: () => void
}) {
  const tiles = SOURCES.filter((s) => showNutrition || !s.nutrition)
  return (
    <>
      <section className="hero bg-cocoa p-5 text-bg dark:bg-sand-light dark:text-cocoa" style={enter(1)}>
        <p className="text-[13px] font-medium text-bg/60 dark:text-cocoa-light">Umzug aus einer anderen App</p>
        <p className="mt-1 text-[26px] font-bold leading-[1.1] tracking-[-0.03em]">Nimm deine alten Daten mit</p>
        <p className="mt-2 text-[14px] text-bg/60 dark:text-cocoa-light">
          {showNutrition ? 'Training, Gewicht und Ernährung' : 'Training und Gewicht'} – das Format erkennen wir.
        </p>
        <button type="button" className="btn-primary mt-5 h-[54px] w-full gap-2 text-base" onClick={() => onPick(null)}>
          <Upload size={18} />
          Datei wählen
        </button>
      </section>

      {notice && (
        <p className="anim-fade -mt-2 px-1 text-[13px] font-semibold text-cocoa" role="status">
          {notice}
        </p>
      )}
      <p className="-mt-2 flex items-start gap-2 px-1 text-[12px] leading-snug text-cocoa-muted" style={enter(2)}>
        <ShieldCheck size={14} className="mt-px shrink-0" />
        Die Datei wird nur auf deinem Gerät gelesen – gespeichert werden nur die Einträge.
      </p>

      <section className="space-y-2" style={enter(3)}>
        <Label className="px-1">Aus welcher App?</Label>
        <div className="grid grid-cols-2 items-start gap-3">
          {tiles.map((s, i) => (
            <div
              key={s.id}
              className={`overflow-hidden rounded-[24px] bg-cream ${i === tiles.length - 1 && tiles.length % 2 ? 'col-span-2' : ''}`}
            >
              <button
                type="button"
                onClick={() => onPick(s.id)}
                className="press flex w-full flex-col items-start px-4 pb-2 pt-4 text-left"
                aria-label={`${s.label}: Datei wählen`}
              >
                <span className="grid h-10 w-10 place-items-center rounded-[14px] bg-sand text-[17px] font-bold text-cocoa">
                  {s.id === 'scale' ? <Scale size={18} /> : s.id === 'csv' ? <FileSpreadsheet size={18} /> : s.label[0]}
                </span>
                <span className="mt-3 block w-full truncate text-[17px] font-bold tracking-[-0.02em]">{s.label}</span>
                <span className="block w-full truncate text-[13px] text-cocoa-light">{s.kinds}</span>
              </button>
              <InfoTip className="px-4 pb-3 text-[12px] text-cocoa-muted" info={s.howto}>
                <span className="font-semibold">So exportierst du</span>
              </InfoTip>
            </div>
          ))}
        </div>
      </section>

      {last && <LastImportTile last={last} undoing={undoing} onUndo={onUndo} style={enter(4)} />}
    </>
  )
}

/** Kleine dunkle Kachel: was der letzte Import angelegt hat – mit „Rückgängig“. */
export function LastImportTile({
  last,
  undoing,
  onUndo,
  style,
}: {
  last: LastImport
  undoing: boolean
  onUndo: () => void
  style?: CSSProperties
}) {
  return (
    <section className="ink flex items-center gap-3 rounded-[24px] bg-cocoa p-4 text-bg dark:text-cocoa" style={style}>
      <span className="min-w-0 flex-1">
        <span className="block text-[12px] font-semibold uppercase tracking-[0.06em] opacity-60">
          Letzter Import · {new Date(last.at).toLocaleDateString('de-DE', { day: 'numeric', month: 'short' })}
        </span>
        <span className="mt-0.5 block truncate text-[15px] font-semibold">
          {lastImportText(last) || 'Nur Übungen angelegt'}
        </span>
        <span className="block truncate text-[13px] opacity-60">aus {last.label}</span>
      </span>
      <button
        type="button"
        onClick={onUndo}
        disabled={undoing}
        className="press flex h-10 shrink-0 items-center gap-1.5 rounded-[12px] bg-bg/10 px-3 text-[13px] font-semibold disabled:opacity-50 dark:bg-white/10"
      >
        <Undo2 size={15} />
        {undoing ? 'Lösche …' : 'Rückgängig'}
      </button>
    </section>
  )
}
