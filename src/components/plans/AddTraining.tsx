import { useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { ChevronRight, Dumbbell, LayoutList } from 'lucide-react'
import { usePlanBuilder } from '../../hooks/usePlanBuilder'
import { usePlans } from '../../hooks/usePlans'
import { usePrograms } from '../../hooks/usePrograms'
import { loadLibrary } from '../../lib/exerciseLibrary'
import { errText } from '../../lib/errorText'
import { nextDayName, templateItems, type DraftDay } from '../../lib/newPlan'
import { addDayToProgram, type Program } from '../../lib/programs'
import { PremiumSheet } from '../ui/PremiumSheet'
import { DraftDaySheet } from './DraftDaySheet'

/**
 * „+ Neu“: Training oder Plan. Ein Training stellt man zusammen und entscheidet danach, ob es in den aktiven Plan
 * soll – es geht auch ohne. `into` = Plan steht schon fest („Training hinzufügen“ im Plan), dann ohne Rückfrage.
 */
export function AddTraining({
  start = 'choose',
  into,
  onDone,
  onClose,
}: {
  start?: 'choose' | 'training'
  into?: Program
  /** gespeichert: Trainings-ID und Plan (null = ohne Plan) */
  onDone: (id: string, program: Program | null) => void
  onClose: () => void
}) {
  const navigate = useNavigate()
  const { data: plans } = usePlans()
  const programs = usePrograms()
  const builder = usePlanBuilder()
  const [step, setStep] = useState<'choose' | 'training' | 'where'>(start)
  const [draft, setDraft] = useState<DraftDay | null>(null)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  const active = programs.active

  async function save(day: DraftDay, program: Program | null) {
    if (busy) return
    setBusy(true)
    setErr(null)
    try {
      const derived = programs.derived
      const [id] = await builder.buildDays([day], templateItems(day).length ? await loadLibrary() : null)
      const next = program && addDayToProgram(program, id)
      if (next) await programs.upsert(next)
      // Der abgeleitete „Mein Plan“ nähme das neue Training sonst von selbst auf → jetzt festschreiben
      else if (derived && active) await programs.upsert(active)
      onDone(id, next)
    } catch (e) {
      setErr(`Hat nicht geklappt: ${errText(e, 'unbekannter Fehler')}`)
      setBusy(false)
    }
  }

  if (step === 'choose')
    return (
      <PremiumSheet title="Neu" onClose={onClose}>
        <div className="space-y-2">
          <Option
            icon={<Dumbbell size={19} />}
            title="Training"
            sub="Eigene Übungen in deiner Reihenfolge"
            onClick={() => setStep('training')}
          />
          <Option
            icon={<LayoutList size={19} />}
            title="Plan"
            sub="Mehrere Trainings für die Woche"
            onClick={() => {
              onClose()
              navigate('/plans?program=new')
            }}
          />
        </div>
      </PremiumSheet>
    )

  if (step === 'where' && draft && active)
    return (
      <PremiumSheet
        title="In deinen Plan?"
        subtitle={draft.name}
        onClose={() => setStep('training')}
        busy={busy}
        footer={
          <>
            <button
              className="btn-primary h-[54px] w-full text-base"
              disabled={busy}
              onClick={() => save(draft, active)}
            >
              {busy ? 'Speichere …' : 'In den Plan'}
            </button>
            <button
              className="h-11 w-full text-sm font-semibold text-cocoa-light"
              disabled={busy}
              onClick={() => save(draft, null)}
            >
              Ohne Plan speichern
            </button>
          </>
        }
      >
        <p className="px-1 text-[15px] leading-snug text-cocoa-light">
          In „{active.name}“ schlägt dir Buddy das Training regelmäßig vor. Ohne Plan startest du es, wann du magst.
        </p>
        {err && <p className="px-1 text-sm text-gold">{err}</p>}
      </PremiumSheet>
    )

  return (
    <DraftDaySheet
      day={
        draft ?? {
          key: 'new',
          name: nextDayName((plans ?? []).map((p) => p.name)),
          from: { kind: 'items', items: [] },
        }
      }
      isNew={!draft}
      exclude={(into ?? active)?.dayIds}
      busy={busy || !programs.ready}
      error={err}
      onSave={(d) => {
        if (into || !active) return void save(d, into ?? null)
        // eigenes, vorhandenes Training: nur noch die Frage nach dem Plan
        setDraft(d)
        setStep('where')
      }}
      onClose={onClose}
    />
  )
}

function Option({ icon, title, sub, onClick }: { icon: ReactNode; title: string; sub: string; onClick: () => void }) {
  return (
    <button
      type="button"
      className="press flex min-h-[76px] w-full items-center gap-3 rounded-[24px] bg-cream px-4 py-3 text-left"
      onClick={onClick}
    >
      <span className="grid h-11 w-11 shrink-0 place-items-center rounded-[14px] bg-sand" aria-hidden>
        {icon}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[17px] font-bold tracking-[-0.01em]">{title}</span>
        <span className="block truncate text-xs text-cocoa-light">{sub}</span>
      </span>
      <ChevronRight size={17} className="shrink-0 text-cocoa-muted" />
    </button>
  )
}
