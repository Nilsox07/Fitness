import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { BookmarkPlus, Check, CheckCircle2, Play, Share2, Trophy } from 'lucide-react'
import type { Exercise, WorkoutSet } from '../../types'
import { isPerformed, totalVolume } from '../../lib/analytics'
import { BigNum, SectionHead } from '../ui/f2'
import { count } from '../../lib/plural'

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
  const byExercise = useMemo(() => {
    const order: string[] = []
    for (const s of done) if (!order.includes(s.exercise_id)) order.push(s.exercise_id)
    return order.map((id) => {
      const list = done.filter((s) => s.exercise_id === id && s.set_type !== 'warmup')
      const top = [...list].sort((a, b) => b.weight * (b.reps || 1) - a.weight * (a.reps || 1))[0]
      return { id, name: exById.get(id)?.name ?? 'Übung', sets: list.length, top }
    })
  }, [done, exById])

  return (
    <div className="space-y-4">
      <section className="hero anim-rise relative overflow-hidden bg-cocoa p-5 text-bg shadow-[0_18px_40px_-20px_rgb(0_0_0/0.5)] dark:bg-sand-light dark:text-cocoa dark:shadow-none">
        <p className="flex items-center gap-1.5 text-[13px] font-medium text-bg/60 dark:text-cocoa-light">
          <CheckCircle2 size={15} className="text-brand" /> Training beendet
        </p>
        <h2 className="mt-1 truncate text-[32px] font-bold leading-none tracking-[-0.035em]">{title}</h2>
        <div className="mt-5 grid grid-cols-3 gap-3">
          <Stat value={minutes != null && minutes > 0 && minutes < 600 ? String(minutes) : '–'} label="Minuten" />
          <Stat value={String(done.length)} label={done.length === 1 ? 'Satz' : 'Sätze'} />
          <Stat value={(volume / 1000).toLocaleString('de-DE', { maximumFractionDigits: 1 })} label="t Volumen" />
        </div>
        <div className="mt-5 grid grid-cols-[1fr_auto] gap-2">
          <button
            className="press flex h-[52px] items-center justify-center gap-2 rounded-full bg-bg/[0.12] text-[15px] font-semibold dark:bg-white/10"
            onClick={onResume}
            disabled={busy}
          >
            <Play size={15} className="fill-current" /> Fortsetzen
          </button>
          <button
            className="press grid h-[52px] w-[52px] place-items-center rounded-full bg-bg/[0.12] dark:bg-white/10"
            onClick={onShare}
            aria-label="Teilen"
          >
            <Share2 size={18} />
          </button>
        </div>
      </section>

      {onSaveAsPlan && byExercise.length >= 2 && (
        <section className="card anim-rise flex items-center gap-3" style={{ animationDelay: '60ms' }}>
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-sand text-cocoa">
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
            <Link to={`/plans?edit=${saved.id}`} className="btn-ghost h-10 shrink-0 px-4 text-sm rounded-[12px]">
              Ansehen
            </Link>
          ) : (
            <button className="btn-primary h-10 shrink-0 px-4 text-sm rounded-[12px]" onClick={save} disabled={saving}>
              {saving ? 'Speichere…' : 'Speichern'}
            </button>
          )}
        </section>
      )}

      {/* Rekorde als kleine dunkle Kachel – das Highlight des Trainings */}
      {prs.length > 0 && (
        <section
          className="ink anim-rise space-y-2 rounded-[24px] bg-cocoa p-4 text-bg dark:text-cocoa"
          style={{ animationDelay: '80ms' }}
        >
          <p className="text-[12px] font-semibold uppercase tracking-[0.06em] opacity-60">
            {prs.length === 1 ? 'Neuer Rekord' : `${prs.length} neue Rekorde`}
          </p>
          {prs.map((p) => (
            <p key={p.id} className="flex items-center gap-2.5 text-[15px] font-semibold">
              <Trophy size={16} className="shrink-0 text-brand" />
              <span className="min-w-0 flex-1 truncate">{p.name}</span>
              <span className="tabular text-sm text-brand">+{Math.round(p.gain * 10) / 10} kg</span>
            </p>
          ))}
        </section>
      )}

      {byExercise.length > 0 && (
        <section className="space-y-2.5">
          <SectionHead title="Deine Übungen" />
          <ul className="card anim-rise divide-y divide-sand py-1" style={{ animationDelay: '140ms' }}>
            {byExercise.map((e) => (
              <li key={e.id} className="flex items-center gap-3 py-3">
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
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  )
}

function Stat({ value, label }: { value: string; label: string }) {
  return (
    <div>
      <BigNum value={value} size="md" />
      <p className="mt-1 text-xs text-bg/60 dark:text-cocoa-light">{label}</p>
    </div>
  )
}
