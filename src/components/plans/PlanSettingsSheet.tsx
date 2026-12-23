import { useMemo, useState } from 'react'
import { Trash2 } from 'lucide-react'
import { usePrograms } from '../../hooks/usePrograms'
import { useTrainingRhythm } from '../../hooks/usePrefsSync'
import { usePlans } from '../../hooks/usePlans'
import { trainingDay } from '../../lib/day'
import { isConfigured } from '../../lib/schedule'
import { restrictSchedule, uniqueProgramName, type Program } from '../../lib/programs'
import { RhythmFields, draftFrom, draftToSchedule, type RhythmDraft } from '../profile/RhythmEditor'
import { PremiumSheet } from '../ui/PremiumSheet'
import { Label } from '../ui/f2'
import { askConfirm } from '../ui/ConfirmHost'

/** Plan-Einstellungen hinter dem Stift: Name, wann trainiert wird, löschen. */
export function PlanSettingsSheet({
  program,
  onClose,
  onDeleted,
}: {
  program: Program
  onClose: () => void
  onDeleted: () => void
}) {
  const st = usePrograms()
  const { data: plans } = usePlans()
  const today = trainingDay()
  const { history } = useTrainingRhythm(today)
  const { dayIds } = program
  const days = useMemo(
    () => dayIds.map((id) => plans?.find((p) => p.id === id)).filter((p) => p != null),
    [dayIds, plans],
  )
  const [name, setName] = useState(program.name)
  const [rhythm, setRhythm] = useState<RhythmDraft>(() => draftFrom(program.schedule, dayIds))
  const [touched, setTouched] = useState(false)
  const [busy, setBusy] = useState(false)

  const schedule = restrictSchedule(draftToSchedule(rhythm, dayIds), dayIds)
  // Feste Tage / Reihenfolge brauchen mindestens einen Trainingstag
  const ok = rhythm.type === 'flexible' || isConfigured(schedule)

  async function submit() {
    if (busy || !ok) return
    setBusy(true)
    try {
      const others = st.programs.filter((p) => p.id !== program.id).map((p) => p.name)
      await st.upsert({
        ...program,
        name: uniqueProgramName(name.trim() || program.name, others),
        // Rhythmus nur schreiben, wenn er hier geändert wurde – „nicht festgelegt“ bleibt sonst so
        schedule: touched ? schedule : program.schedule,
      })
      onClose()
    } finally {
      setBusy(false)
    }
  }

  async function removeProgram() {
    const yes = await askConfirm({
      title: `„${program.name}“ löschen?`,
      text: 'Nur der Plan wird gelöscht – deine Trainingstage und Trainings bleiben.',
      confirm: 'Löschen',
      danger: true,
    })
    if (!yes) return
    await st.remove(program.id)
    onDeleted()
  }

  return (
    <PremiumSheet
      title="Plan bearbeiten"
      onClose={onClose}
      busy={busy}
      footer={
        <button className="btn-primary h-[54px] w-full text-base" onClick={submit} disabled={busy || !ok}>
          {ok ? 'Speichern' : 'Wähle mindestens einen Tag'}
        </button>
      }
    >
      <section className="space-y-2.5">
        <Label className="px-1">Name</Label>
        <div className="card">
          <input
            className="input"
            aria-label="Name des Plans"
            value={name}
            maxLength={60}
            onChange={(e) => setName(e.target.value)}
          />
        </div>
      </section>
      <section className="space-y-2.5">
        <Label className="px-1">Wann trainierst du?</Label>
        <RhythmFields
          draft={rhythm}
          onChange={(d) => {
            setTouched(true)
            setRhythm(d)
          }}
          days={days.map((d) => ({ id: d.id, name: d.name }))}
          history={history}
          today={today}
        />
      </section>
      <button
        className="flex h-11 w-full items-center justify-center gap-2 text-sm font-semibold text-brand active:opacity-60"
        onClick={removeProgram}
        disabled={busy}
      >
        <Trash2 size={15} />
        Plan löschen
      </button>
    </PremiumSheet>
  )
}
