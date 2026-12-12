import { useState, type CSSProperties } from 'react'
import { Bell, BellOff, Check, ChevronRight, Pill, Plus, Trash2, TriangleAlert, X } from 'lucide-react'
import { PremiumSheet } from '../ui/PremiumSheet'
import {
  useDeleteSupplement,
  useSaveSupplement,
  useSetSupplementStock,
  useSupplementLog,
  useSupplementStockLog,
  useSupplements,
  useToggleDose,
} from '../../hooks/useSupplements'
import { SUPPLEMENT_PRESETS, WEEKDAYS_SHORT, dosesFor, planLabel, type Supplement } from '../../lib/supplements'
import {
  STOCK_UNITS,
  fmtStock,
  guessDoseAmount,
  hasStockColumns,
  refill,
  stockLabel,
  stockStatus,
  type StockLogRow,
  type StockSupplement,
  type StockUnit,
} from '../../lib/supplementStock'
import { Sheet } from '../workout/Sheet'

/**
 * Supplemente von heute zum Abhaken; „Verwalten“ öffnet Plan & Erinnerungen.
 * `tone="ink"`: als dunkle Kachel (Ernährung › Tag – Abwechslung weiter unten auf der Seite).
 */
export function SupplementCard({
  date,
  style,
  tone = 'card',
}: {
  date: string
  style?: CSSProperties
  tone?: 'card' | 'ink'
}) {
  const { data: list = [] } = useSupplements()
  const { data: log = [] } = useSupplementLog(date)
  const toggle = useToggleDose()
  const [manage, setManage] = useState(false)
  const doses = dosesFor(date, list, log)
  const done = doses.filter((d) => d.taken).length
  // Vorrat (optional, Migration 0042): knappe Supplemente mit Nachfüllen
  const { data: stockLog = [] } = useSupplementStockLog(list as StockSupplement[])
  const [refillFor, setRefillFor] = useState<StockSupplement | null>(null)
  const low = (list as StockSupplement[]).map((s) => ({ s, st: stockStatus(s, stockLog) })).filter((x) => x.st?.low)
  const ink = tone === 'ink'
  // Farben je Untergrund: weiße Karte oder dunkle Kachel (im Dunkelmodus Graphit)
  const c = ink
    ? {
        box: 'ink rounded-[24px] bg-cocoa p-4 text-bg dark:text-cocoa',
        label: 'text-bg/60 dark:text-cocoa-light',
        muted: 'text-bg/55 dark:text-cocoa-light',
        line: 'border-bg/10 dark:border-white/10',
        press: 'active:bg-bg/5 dark:active:bg-white/5',
        ring: 'ring-bg/30 dark:ring-white/25',
        soft: 'bg-bg/10 dark:bg-white/10',
        chip: 'bg-bg/15 text-bg dark:bg-white/10 dark:text-cocoa',
      }
    : {
        box: 'card',
        label: 'text-cocoa-muted',
        muted: 'text-cocoa-muted',
        line: 'border-sand-dark/30',
        press: 'active:bg-sand-light',
        ring: 'ring-sand-dark',
        soft: 'bg-sand',
        chip: 'bg-cream text-cocoa',
      }

  return (
    <section className={`${c.box} space-y-3`} style={style}>
      <div className="flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-baseline gap-2">
          <p className={`text-[12px] font-semibold uppercase tracking-[0.06em] ${c.label}`}>Supplemente</p>
          {doses.length > 0 && (
            <span className={`tabular text-xs font-semibold ${done === doses.length ? 'text-brand' : c.muted}`}>
              {done}/{doses.length}
            </span>
          )}
        </div>
        <button className="-my-2 h-11 px-1 text-sm font-semibold text-brand" onClick={() => setManage(true)}>
          {list.length ? 'Verwalten' : 'Hinzufügen'}
        </button>
      </div>

      {list.length === 0 ? (
        <button
          className={`press flex w-full items-center gap-3 rounded-2xl p-3 text-left ${c.soft}`}
          onClick={() => setManage(true)}
        >
          <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-full ${c.chip}`}>
            <Pill size={17} />
          </span>
          <span className={`text-sm ${ink ? c.muted : 'text-cocoa-light'}`}>
            Kreatin, Vitamin D & Co. – mit Erinnerung
          </span>
        </button>
      ) : doses.length === 0 ? (
        <p className={`text-sm ${ink ? c.muted : 'text-cocoa-light'}`}>Heute steht nichts an.</p>
      ) : (
        <ul className="-mx-4 -mb-2">
          {doses.map((d, i) => (
            <li key={d.supplement.id + d.slot} className={i ? `border-t ${c.line}` : ''}>
              <button
                onClick={() => toggle.mutate({ supplementId: d.supplement.id, date, slot: d.slot, taken: !d.taken })}
                aria-pressed={d.taken}
                className={`flex min-h-[52px] w-full items-center gap-3 px-4 py-2 text-left transition-colors ${c.press}`}
              >
                <span className={`tabular w-11 shrink-0 text-xs font-semibold ${c.muted}`}>{d.slot}</span>
                <span className="min-w-0 flex-1">
                  <span
                    className={`block truncate text-[15px] font-medium transition-colors ${
                      d.taken ? `${c.muted} line-through` : ''
                    }`}
                  >
                    {d.supplement.name}
                  </span>
                  {d.supplement.dose && <span className={`block text-xs ${c.muted}`}>{d.supplement.dose}</span>}
                </span>
                <span
                  className={`grid h-7 w-7 shrink-0 place-items-center rounded-full transition-colors ${
                    d.taken ? 'bg-success text-on-brand' : `ring-2 ring-inset ${c.ring}`
                  }`}
                >
                  {d.taken && <Check size={15} strokeWidth={3} className="anim-check" />}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}

      {low.map(({ s, st }) => (
        <div key={s.id} className={`flex items-center gap-3 rounded-2xl px-3 py-1.5 ${c.soft}`}>
          <TriangleAlert size={16} className="shrink-0 text-gold" />
          <span className="min-w-0 flex-1 truncate text-sm">
            <span className="font-semibold">{s.name}</span>
            <span className={ink ? c.muted : 'text-cocoa-light'}> · {stockLabel(st!)}</span>
          </span>
          <button className="h-9 shrink-0 px-1 text-sm font-semibold text-brand" onClick={() => setRefillFor(s)}>
            Nachfüllen
          </button>
        </div>
      ))}

      {manage && <ManageSheet list={list} stockLog={stockLog} onClose={() => setManage(false)} />}
      {refillFor && <RefillSheet s={refillFor} stockLog={stockLog} onClose={() => setRefillFor(null)} />}
    </section>
  )
}

type Draft = Pick<Supplement, 'name' | 'dose' | 'times' | 'days' | 'remind'> & {
  id?: string
  /** Vorrat (optional): Eingabe als Text, damit das Feld leer sein darf */
  stock: string
  stockOrig: string
  unit: StockUnit
  doseAmt: string
}

const EMPTY: Draft = {
  name: '',
  dose: '',
  times: ['08:00'],
  days: [0, 1, 2, 3, 4, 5, 6],
  remind: true,
  stock: '',
  stockOrig: '',
  unit: 'Stück',
  doseAmt: '',
}

const numOrNull = (t: string): number | null => {
  const n = Number(t.replace(',', '.'))
  return t.trim() && Number.isFinite(n) && n >= 0 ? n : null
}
const numText = (n: number | null | undefined) => (n == null ? '' : String(Math.round(n * 10) / 10).replace('.', ','))

function ManageSheet({
  list,
  stockLog,
  onClose,
}: {
  list: Supplement[]
  stockLog: StockLogRow[]
  onClose: () => void
}) {
  const [draft, setDraft] = useState<Draft | null>(list.length ? null : { ...EMPTY })
  const save = useSaveSupplement()
  const del = useDeleteSupplement()
  // Vorrat-Felder nur, wenn Migration 0042 gelaufen ist
  const stockOn = hasStockColumns(list)

  function editDraft(s: StockSupplement): Draft {
    const st = stockStatus(s, stockLog)
    const stock = st ? numText(st.remaining) : ''
    return {
      id: s.id,
      name: s.name,
      dose: s.dose,
      times: s.times,
      days: s.days,
      remind: s.remind,
      stock,
      stockOrig: stock,
      unit: s.stock_unit ?? 'Stück',
      doseAmt: numText(s.dose_amount),
    }
  }

  async function submit() {
    if (!draft || !draft.name.trim() || draft.times.length === 0 || draft.days.length === 0) return
    const { stock, stockOrig, unit, doseAmt, ...base } = draft
    const amount = numOrNull(stock)
    const stockPatch = !stockOn
      ? {}
      : amount == null
        ? { stock_amount: null, stock_set_at: null, dose_amount: null }
        : {
            stock_unit: unit,
            dose_amount: numOrNull(doseAmt) || guessDoseAmount(base.dose, unit) || 1,
            // nur bei geänderter Menge neu starten – sonst zählen die Einnahmen weiter
            ...(stock !== stockOrig ? { stock_amount: amount, stock_set_at: new Date().toISOString() } : {}),
          }
    await save.mutateAsync({
      ...base,
      ...stockPatch,
      name: base.name.trim(),
      dose: base.dose.trim(),
      times: [...new Set(base.times)].sort(),
      days: [...base.days].sort(),
      ...(base.id ? {} : { position: list.length }),
    })
    setDraft(null)
  }

  return (
    <PremiumSheet
      title={draft ? (draft.id ? 'Supplement bearbeiten' : 'Neues Supplement') : 'Supplemente'}
      subtitle={draft ? undefined : 'Was, wie viel und wann'}
      leading={
        <span className="grid h-9 w-9 place-items-center rounded-xl bg-cream text-cocoa">
          <Pill size={18} />
        </span>
      }
      onBack={draft && list.length ? () => setDraft(null) : undefined}
      onClose={onClose}
      busy={save.isPending}
      footer={
        draft ? (
          <button
            className="btn-primary w-full py-3"
            onClick={submit}
            disabled={save.isPending || !draft.name.trim() || !draft.times.length || !draft.days.length}
          >
            Speichern
          </button>
        ) : (
          <button className="btn-primary w-full gap-2 py-3" onClick={() => setDraft({ ...EMPTY })}>
            <Plus size={18} /> Supplement hinzufügen
          </button>
        )
      }
    >
      {!draft && (
        <div className="divide-y divide-sand-dark/40 overflow-hidden rounded-2xl bg-cream">
          {list.map((s) => (
            <div key={s.id} className="flex items-center gap-2 px-3 py-2.5">
              <button
                className="flex min-w-0 flex-1 items-center gap-3 text-left"
                onClick={() => setDraft(editDraft(s))}
              >
                {s.remind ? (
                  <Bell size={16} className="shrink-0 text-brand" />
                ) : (
                  <BellOff size={16} className="shrink-0 text-cocoa-muted" />
                )}
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold">
                    {s.name}
                    {s.dose && <span className="font-normal text-cocoa-light"> · {s.dose}</span>}
                  </span>
                  <span className="tabular block truncate text-xs text-cocoa-light">
                    {planLabel(s)}
                    {(() => {
                      const st = stockStatus(s, stockLog)
                      return st ? (
                        <span className={st.low ? 'text-gold' : ''}>
                          {' · '}
                          {stockLabel(st)}
                        </span>
                      ) : null
                    })()}
                  </span>
                </span>
                <ChevronRight size={16} className="shrink-0 text-cocoa-muted" />
              </button>
              <button
                aria-label={`${s.name} löschen`}
                className="grid h-9 w-9 place-items-center rounded-full text-cocoa-muted"
                onClick={() => del.mutate(s.id)}
              >
                <Trash2 size={16} />
              </button>
            </div>
          ))}
        </div>
      )}

      {draft && (
        <>
          {!draft.id && (
            <div className="-mx-5 flex gap-2 overflow-x-auto px-5 pb-1 [scrollbar-width:none]">
              {SUPPLEMENT_PRESETS.map((p) => (
                <button
                  key={p.name}
                  onClick={() => setDraft({ ...draft, name: p.name, dose: p.dose, times: p.times })}
                  className={`shrink-0 rounded-[10px] px-3 py-1.5 text-sm font-semibold ${
                    draft.name === p.name ? 'bg-cocoa text-bg' : 'bg-cream'
                  }`}
                >
                  {p.name}
                </button>
              ))}
            </div>
          )}
          <div className="grid grid-cols-[1fr_7rem] gap-2">
            <label className="block">
              <span className="label">Name</span>
              <input
                className="input rounded-2xl"
                maxLength={40}
                placeholder="z. B. Kreatin"
                value={draft.name}
                onChange={(e) => setDraft({ ...draft, name: e.target.value })}
              />
            </label>
            <label className="block">
              <span className="label">Menge</span>
              <input
                className="input rounded-2xl"
                maxLength={30}
                placeholder="5 g"
                value={draft.dose}
                onChange={(e) => setDraft({ ...draft, dose: e.target.value })}
              />
            </label>
          </div>
          {SUPPLEMENT_PRESETS.find((p) => p.name === draft.name) && (
            <p className="-mt-2 px-1 text-xs text-cocoa-muted">
              Tipp: {SUPPLEMENT_PRESETS.find((p) => p.name === draft.name)!.hint}
            </p>
          )}

          <section className="space-y-2">
            <span className="label">Uhrzeit</span>
            <div className="flex flex-wrap items-center gap-2">
              {draft.times.map((t, i) => (
                <span key={i} className="flex h-10 items-center gap-1 rounded-[10px] bg-cream pl-3 pr-1">
                  <input
                    type="time"
                    step={300}
                    aria-label={`Uhrzeit ${i + 1}`}
                    className="tabular w-[4.75rem] bg-transparent text-sm font-semibold outline-none [&::-webkit-calendar-picker-indicator]:hidden"
                    value={t}
                    onChange={(e) =>
                      e.target.value &&
                      setDraft({ ...draft, times: draft.times.map((x, j) => (j === i ? e.target.value : x)) })
                    }
                  />
                  {draft.times.length > 1 && (
                    <button
                      aria-label="Uhrzeit entfernen"
                      className="grid h-6 w-6 place-items-center rounded-full text-cocoa-muted"
                      onClick={() => setDraft({ ...draft, times: draft.times.filter((_, j) => j !== i) })}
                    >
                      <X size={14} />
                    </button>
                  )}
                </span>
              ))}
              {draft.times.length < 4 && (
                <button
                  className="flex h-10 items-center gap-1 rounded-[10px] px-3 text-sm font-semibold text-brand"
                  onClick={() => setDraft({ ...draft, times: [...draft.times, '20:00'] })}
                >
                  <Plus size={15} /> Uhrzeit
                </button>
              )}
            </div>
          </section>

          <section className="space-y-2">
            <span className="label">Tage</span>
            <div className="flex gap-1.5">
              {WEEKDAYS_SHORT.map((d, i) => {
                const on = draft.days.includes(i)
                return (
                  <button
                    key={d}
                    aria-pressed={on}
                    onClick={() =>
                      setDraft({ ...draft, days: on ? draft.days.filter((x) => x !== i) : [...draft.days, i] })
                    }
                    className={`h-10 flex-1 rounded-[10px] text-xs font-semibold transition-colors ${on ? 'bg-cocoa text-bg' : 'bg-cream text-cocoa-light'}`}
                  >
                    {d}
                  </button>
                )
              })}
            </div>
          </section>

          {stockOn && (
            <section className="space-y-2">
              <span className="label">Vorrat (optional)</span>
              <div className="grid grid-cols-2 gap-2">
                <label className="block">
                  <span className="text-xs text-cocoa-light">Noch da</span>
                  <input
                    className="input tabular rounded-2xl"
                    inputMode="decimal"
                    placeholder="z. B. 500"
                    value={draft.stock}
                    onChange={(e) => setDraft({ ...draft, stock: e.target.value })}
                  />
                </label>
                <label className="block">
                  <span className="text-xs text-cocoa-light">Pro Einnahme</span>
                  <input
                    className="input tabular rounded-2xl"
                    inputMode="decimal"
                    placeholder={numText(guessDoseAmount(draft.dose, draft.unit)) || '1'}
                    value={draft.doseAmt}
                    onChange={(e) => setDraft({ ...draft, doseAmt: e.target.value })}
                  />
                </label>
              </div>
              <div className="flex gap-1 rounded-[14px] bg-cream p-1" role="radiogroup" aria-label="Einheit">
                {STOCK_UNITS.map((u) => (
                  <button
                    key={u}
                    role="radio"
                    aria-checked={draft.unit === u}
                    onClick={() => setDraft({ ...draft, unit: u })}
                    className={`flex-1 rounded-[10px] py-1.5 text-xs font-semibold transition-colors duration-200 ${
                      draft.unit === u ? 'bg-cocoa text-bg' : 'text-cocoa-light'
                    }`}
                  >
                    {u}
                  </button>
                ))}
              </div>
            </section>
          )}

          <button
            role="switch"
            aria-checked={draft.remind}
            onClick={() => setDraft({ ...draft, remind: !draft.remind })}
            className="flex w-full items-center gap-3 rounded-2xl bg-cream p-3.5 text-left"
          >
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-semibold">Erinnern</span>
              <span className="block text-xs text-cocoa-light">Push zur Uhrzeit, wenn noch nicht abgehakt</span>
            </span>
            <span
              className={`relative h-7 w-12 shrink-0 rounded-full transition ${draft.remind ? 'bg-success' : 'bg-sand-dark'}`}
            >
              <span
                className={`absolute top-0.5 h-6 w-6 rounded-full bg-white shadow transition-all ${draft.remind ? 'left-[22px]' : 'left-0.5'}`}
              />
            </span>
          </button>
          {save.error && <p className="text-sm text-red-500">{(save.error as Error).message}</p>}
        </>
      )}
    </PremiumSheet>
  )
}

/** „Nachfüllen“: neue Packung zum Rest dazu, Zählung startet neu. */
function RefillSheet({ s, stockLog, onClose }: { s: StockSupplement; stockLog: StockLogRow[]; onClose: () => void }) {
  const set = useSetSupplementStock()
  const remaining = stockStatus(s, stockLog)?.remaining ?? 0
  const [pack, setPack] = useState(numText(s.stock_pack ?? s.stock_amount ?? null))
  const n = numOrNull(pack) ?? 0

  async function submit() {
    if (!(n > 0) || set.isPending) return
    await set.mutateAsync({
      id: s.id,
      stock_amount: refill(remaining, n),
      stock_pack: n,
      stock_set_at: new Date().toISOString(),
    })
    onClose()
  }

  return (
    <Sheet
      title={`${s.name} nachfüllen`}
      subtitle="Neue Packung zum Rest dazu"
      onClose={onClose}
      footer={
        <button className="btn-primary w-full py-3.5 text-base" onClick={submit} disabled={!(n > 0) || set.isPending}>
          Nachfüllen
        </button>
      }
    >
      <label className="block">
        <span className="label">Neue Packung ({s.stock_unit ?? 'Stück'})</span>
        <input
          className="input tabular"
          inputMode="decimal"
          autoFocus
          value={pack}
          onChange={(e) => setPack(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && submit()}
        />
      </label>
      <p className="tabular text-sm text-cocoa-light">
        Vorrat danach: <span className="font-semibold text-cocoa">{fmtStock(refill(remaining, n), s.stock_unit)}</span>
      </p>
      {set.error && <p className="text-sm text-red-500">{(set.error as Error).message}</p>}
    </Sheet>
  )
}
