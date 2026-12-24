import { useMemo, useState } from 'react'
import { ChevronDown, Trash2 } from 'lucide-react'
import { usePrograms } from '../../hooks/usePrograms'
import { useTrainingRhythm } from '../../hooks/usePrefsSync'
import { usePlans } from '../../hooks/usePlans'
import { trainingDay } from '../../lib/day'
import { isConfigured } from '../../lib/schedule'
import { restrictSchedule, uniqueProgramName, type Program } from '../../lib/programs'
import { RhythmFields, draftFrom, draftToSchedule, type RhythmDraft } from '../profile/RhythmEditor'
import { PremiumSheet } from '../ui/PremiumSheet'
import { Label } from '../ui/f2'
import { moveItem } from '../../lib/newPlan'
import { ExerciseSortList } from './ExerciseSortList'
import { askConfirm } from '../ui/ConfirmHost'

/**
 * Plan-Einstellungen hinter dem Stift: Name, Reihenfolge der Tage und löschen. Die Woche steht auf der Plan-Seite selbst; nur die
 * seltene feste Reihenfolge ohne Wochentage wird hier (eingeklappt) eingestellt.
 */
export function PlanSettingsSheet({
  program,
  openRotation = false,
  onClose,
  onDeleted,
}: {
  program: Program
  openRotation?: boolean
  onClose: () => void
  onDeleted: () => void
}) {
  const st = usePrograms()
  const { data: plans } = usePlans()
  const today = trainingDay()
  const { history } = useTrainingRhythm(today)
  const [dayIds, setDayIds] = useState(program.dayIds)
  const days = useMemo(
    () => dayIds.map((id) => plans?.find((p) => p.id === id)).filter((p) => p != null),
    [dayIds, plans],
  )
  const [name, setName] = useState(program.name)
  const [rhythm, setRhythm] = useState<RhythmDraft>(() => draftFrom(program.schedule, dayIds))
  const [advanced, setAdvanced] = useState(openRotation)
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
        dayIds,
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
      text: 'Nur der Plan wird gelöscht – die Trainings darin und dein Verlauf bleiben.',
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
          {ok ? 'Speichern' : 'Wähle mindestens ein Training'}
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
      {days.length > 1 && (
        <section className="space-y-2.5">
          <Label className="px-1">Reihenfolge der Trainings</Label>
          <ExerciseSortList
            rows={days.map((d) => ({ id: d.id, title: d.name }))}
            onMove={(from, to) =>
              setDayIds(
                moveItem(
                  days.map((d) => d.id),
                  from,
                  to,
                ),
              )
            }
          />
        </section>
      )}
      <section className="space-y-2.5">
        <button
          type="button"
          aria-expanded={advanced}
          onClick={() => setAdvanced((v) => !v)}
          className="flex w-full items-center gap-3 rounded-[24px] bg-cream px-4 py-3.5 text-left"
        >
          <span className="min-w-0 flex-1">
            <span className="block text-[15px] font-semibold">Feste Reihenfolge ohne Wochentage</span>
            <span className="block truncate text-xs text-cocoa-light">z. B. Push → Pull → Beine → Ruhe</span>
          </span>
          <ChevronDown
            size={18}
            className={`shrink-0 text-cocoa-muted transition-transform ${advanced ? 'rotate-180' : ''}`}
          />
        </button>
        {advanced && (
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
        )}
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
