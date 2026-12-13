import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { BookmarkPlus, Check, CheckCircle2, Play, Share2, Trophy } from 'lucide-react'
import type { Exercise, WorkoutSet } from '../../types'
import { isPerformed, totalVolume } from '../../lib/analytics'
import { exerciseSummary, plausibleMinutes, shares, summaryHeadline } from '../../lib/workoutSummary'
import { SectionHead } from '../ui/f2'
import { count } from '../../lib/plural'
import { SummaryHero } from './SummaryHero'

/**
 * „Training beendet“: klarer Abschluss statt weiterlaufender Trainingsansicht.
 * Zeigt die Bilanz, die Übungen und Rekorde – mit „Fortsetzen“, falls doch noch etwas kommt.
 */
export function FinishedView({
  title,
  minutes,
  sets,
  exById,
  prs,
  onResume,
  onShare,
  onSaveAsPlan,
  busy = false,
}: {
  title: string
  /** Dauer in Minuten (null = unbekannt) */
  minutes: number | null
  sets: WorkoutSet[]
  exById: Map<string, Exercise>
  prs: { id: string; name: string; gain: number }[]
  onResume: () => void
  onShare: () => void
  /** Freies Training: Übungen als neuen Plan speichern (gibt den Plannamen zurück) */
  onSaveAsPlan?: () => Promise<{ id: string; name: string }>
  busy?: boolean
}) {
  const [saved, setSaved] = useState<{ id: string; name: string } | null>(null)
  const [saving, setSaving] = useState(false)
  const [saveErr, setSaveErr] = useState(false)
  async function save() {
    if (!onSaveAsPlan || saving || saved) return
    setSaving(true)
    setSaveErr(false)
    try {
      setSaved(await onSaveAsPlan())
    } catch {
      setSaveErr(true)
    } finally {
      setSaving(false)
    }
  }
  const done = useMemo(() => sets.filter(isPerformed), [sets])
  const volume = totalVolume(done)
  const byExercise = useMemo(
    () => exerciseSummary(done).map((e) => ({ ...e, name: exById.get(e.id)?.name ?? 'Übung' })),
    [done, exById],
  )
  const mins = plausibleMinutes(minutes)
  const workingSets = byExercise.reduce((n, e) => n + e.sets, 0)
  const parts = shares(byExercise.map((e) => e.volume))
  const topIdx = parts.indexOf(1)

  return (
    <div className="space-y-4">
      <SummaryHero
        className="anim-rise"
        overline={
          <>
            <CheckCircle2 size={15} className="shrink-0 text-brand" /> Training beendet
          </>
        }
        title={title}
        headline={summaryHeadline({ volumeKg: volume, minutes: mins, sets: done.length })}
        bars={byExercise.map((e) => e.volume)}
        stats={[
          { value: mins != null ? String(mins) : '–', label: 'Minuten' },
          { value: String(workingSets || done.length), label: (workingSets || done.length) === 1 ? 'Satz' : 'Sätze' },
          { value: String(byExercise.length), label: byExercise.length === 1 ? 'Übung' : 'Übungen' },
        ]}
      >
        <div className="grid grid-cols-[1fr_auto] gap-2">
          <button
            className="press flex h-[52px] items-center justify-center gap-2 rounded-full bg-bg/[0.12] text-[15px] font-semibold dark:bg-white/10"
            onClick={onResume}
            disabled={busy}
          >
            <Play size={15} className="fill-current" /> Fortsetzen
          </button>
          <button
            className="press grid h-[52px] w-[52px] place-items-center rounded-full bg-brand text-on-brand"
            onClick={onShare}
            aria-label="Teilen"
          >
            <Share2 size={18} />
          </button>
        </div>
      </SummaryHero>

      {onSaveAsPlan && byExercise.length >= 2 && (
        <section className="card anim-rise flex items-center gap-3" style={{ animationDelay: '60ms' }}>
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-[14px] bg-sand text-cocoa">
            {saved ? <Check size={18} strokeWidth={2.6} /> : <BookmarkPlus size={18} />}
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-[15px] font-semibold">
              {saved ? `Gespeichert als „${saved.name}“` : 'Als Plan speichern'}
            </span>
            <span className="block truncate text-xs text-cocoa-light">
              {saveErr
                ? 'Hat nicht geklappt – nochmal tippen'
                : saved
                  ? 'Nächstes Mal mit einem Tipp starten'
                  : `${byExercise.length} Übungen in dieser Reihenfolge`}
            </span>
          </span>
          {saved ? (
            <Link to={`/plans?edit=${saved.id}`} className="btn-ghost h-10 shrink-0 rounded-[12px] px-4 text-sm">
              Ansehen
            </Link>
          ) : (
            <button
              className="btn h-10 shrink-0 rounded-[12px] bg-cocoa px-4 text-sm text-bg"
              onClick={save}
              disabled={saving}
            >
              {saving ? 'Speichere…' : 'Speichern'}
            </button>
          )}
        </section>
      )}

      {/* Rekorde als kleine dunkle Kachel – das Highlight des Trainings */}
      {prs.length > 0 && (
        <section
          className="ink anim-rise space-y-2.5 rounded-[24px] bg-cocoa p-4 text-bg dark:text-cocoa"
          style={{ animationDelay: '100ms' }}
        >
          <p className="flex items-center gap-1.5 text-[12px] font-semibold uppercase tracking-[0.06em] opacity-60">
            <Trophy size={13} strokeWidth={2.5} />
            {prs.length === 1 ? 'Neuer Rekord' : `${prs.length} neue Rekorde`}
          </p>
          {prs.map((p) => (
            <p key={p.id} className="flex items-center gap-2.5 text-[15px] font-semibold">
              <span className="min-w-0 flex-1 truncate">{p.name}</span>
              <span className="tabular rounded-[8px] bg-brand px-2 py-0.5 text-[13px] font-bold text-on-brand">
                +{(Math.round(p.gain * 10) / 10).toLocaleString('de-DE')} kg
              </span>
            </p>
          ))}
        </section>
      )}

      {byExercise.length > 0 && (
        <section className="space-y-2.5">
          <SectionHead title="Deine Übungen" />
          <ul className="card anim-rise divide-y divide-sand py-1" style={{ animationDelay: '140ms' }}>
            {byExercise.map((e, i) => (
              <li key={e.id} className="space-y-2 py-3">
                <div className="flex items-center gap-3">
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[15px] font-semibold">{e.name}</span>
                    <span className="block text-xs text-cocoa-light">{count(e.sets, 'Satz', 'Sätze')}</span>
                  </span>
                  {e.top && (
                    <span className="tabular shrink-0 text-sm font-semibold">
                      {e.top.weight > 0 ? `${e.top.weight.toLocaleString('de-DE')} kg × ` : ''}
                      {e.top.reps}
                    </span>
                  )}
                </div>
                {/* Anteil am Volumen: stärkste Übung in Akzent */}
                {volume > 0 && (
                  <span aria-hidden className="block h-1.5 overflow-hidden rounded-full bg-sand">
                    <span
                      className={`anim-grow-x block h-full rounded-full ${i === topIdx ? 'bg-brand' : 'bg-cocoa-muted/45'}`}
                      style={{ width: `${Math.max(3, (parts[i] ?? 0) * 100)}%`, animationDelay: `${180 + i * 40}ms` }}
                    />
                  </span>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  )
}
