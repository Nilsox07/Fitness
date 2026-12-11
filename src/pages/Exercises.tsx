import { useMemo, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import {
  Camera,
  Check,
  ChevronRight,
  BookOpen,
  ClipboardList,
  Dumbbell,
  Mic,
  PenLine,
  Plus,
  Search,
  Sparkles,
  TriangleAlert,
  type LucideIcon,
} from 'lucide-react'
import { useCreateExercise, useExercises, useUpdateExercise, type ExerciseInput } from '../hooks/useExercises'
import { useAllSets } from '../hooks/useWorkouts'
import { useAiGate } from '../hooks/usePremium'
import { PlusBadge } from '../components/premium/PlusBadge'
import { parseEquipmentList, parseNewExercise, type ExerciseDraft } from '../lib/ai'
import { MicButton, speechSupported } from '../components/MicButton'
import { Sheet } from '../components/workout/Sheet'
import { EMPTY_EXERCISE, ExerciseForm, cleanExerciseInput } from '../components/ExerciseForm'
import { ExerciseEmpty, ExerciseListNew } from '../components/exercises/ExerciseListNew'
import { LibrarySheet } from '../components/library/LibrarySheet'
import { LibraryBrowser } from '../components/library/LibraryBrowser'
import { useLibrary, useLibraryLinks } from '../components/library/useLibrary'
import { AutoLinkSheet, UnlinkedCard } from '../components/exercises/AutoLink'
import { StarterSetCard } from '../components/exercises/StarterSet'
import { enter } from '../components/exercises/muscle'
import { MUSCLE_GROUPS, type Exercise, type MuscleGroup, type SetWithDate } from '../types'
import { errText } from '../lib/errorText'

function fileToDataUrl(file: File, maxDim = 1280): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onerror = () => reject(new Error('Bild konnte nicht gelesen werden'))
    reader.onload = () => {
      const img = new Image()
      img.onload = () => {
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height))
        const canvas = document.createElement('canvas')
        canvas.width = Math.round(img.width * scale)
        canvas.height = Math.round(img.height * scale)
        const ctx = canvas.getContext('2d')
        if (!ctx) return resolve(reader.result as string)
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
        resolve(canvas.toDataURL('image/jpeg', 0.8))
      }
      img.onerror = () => resolve(reader.result as string)
      img.src = reader.result as string
    }
    reader.readAsDataURL(file)
  })
}

/** Entwürfe nach Gerät gruppieren (Reihenfolge bleibt erhalten). */
function groupByDevice(drafts: ExerciseDraft[]): { device: string | null; idx: number[] }[] {
  const groups: { device: string | null; idx: number[] }[] = []
  drafts.forEach((d, i) => {
    const device = d.device ?? null
    const g = device ? groups.find((x) => x.device === device) : undefined
    if (g) g.idx.push(i)
    else groups.push({ device, idx: [i] })
  })
  return groups
}

/** Standard-Auswahl: je Gerät mit mehreren Vorschlägen nur die ersten 2. */
function defaultSelection(drafts: ExerciseDraft[]): Set<number> {
  const sel = new Set<number>()
  for (const g of groupByDevice(drafts)) g.idx.slice(0, 2).forEach((i) => sel.add(i))
  return sel
}

/** Umschalter-Teil: aktiv schwarz (F2). */
const seg = (active: boolean) =>
  `h-10 rounded-full px-2 text-sm font-semibold transition-colors duration-200 ${
    active ? 'bg-cocoa text-bg' : 'text-cocoa-light'
  }`

function AddOption({
  Icon,
  title,
  desc,
  onClick,
  primary = false,
  locked = false,
}: {
  Icon: LucideIcon
  title: string
  desc: string
  onClick: () => void
  primary?: boolean
  /** nur mit Buddy Plus */
  locked?: boolean
}) {
  return (
    <button
      className="flex min-h-[3.5rem] w-full items-center gap-3 px-3 py-3 text-left transition-colors active:bg-sand"
      onClick={onClick}
    >
      <span
        className={`grid h-10 w-10 shrink-0 place-items-center rounded-[14px] ${
          primary ? 'bg-cocoa text-bg' : 'bg-sand text-cocoa'
        }`}
      >
        <Icon size={18} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block font-semibold text-cocoa">{title}</span>
        <span className="block truncate text-xs text-cocoa-light">{desc}</span>
      </span>
      {locked && <PlusBadge />}
      <ChevronRight size={18} className="shrink-0 text-cocoa-muted" />
    </button>
  )
}

export default function Exercises() {
  const navigate = useNavigate()
  const { data: exercises, isLoading } = useExercises()
  const { data: allSets } = useAllSets()
  const createEx = useCreateExercise()
  const updateEx = useUpdateExercise()

  const gate = useAiGate()
  const aiOn = gate.enabled
  const [editing, setEditing] = useState<Exercise | null>(null)
  const [form, setForm] = useState<ExerciseInput>(EMPTY_EXERCISE)
  const [open, setOpen] = useState(false)
  const [saveErr, setSaveErr] = useState<string | null>(null)
  const [assistOpen, setAssistOpen] = useState(false)
  const [assistText, setAssistText] = useState('')
  const [assistBusy, setAssistBusy] = useState(false)
  const [assistErr, setAssistErr] = useState<string | null>(null)
  const [equipOpen, setEquipOpen] = useState(false)
  const [equipText, setEquipText] = useState('')
  const [equipBusy, setEquipBusy] = useState(false)
  const [equipErr, setEquipErr] = useState<string | null>(null)
  const [equipDrafts, setEquipDrafts] = useState<ExerciseDraft[] | null>(null)
  const [equipSel, setEquipSel] = useState<Set<number>>(new Set())

  const [addOpen, setAddOpen] = useState(false)
  const [libraryOpen, setLibraryOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [muscle, setMuscle] = useState<MuscleGroup | null>(null)
  // „Meine Übungen | Alle Übungen" (per ?view=library → Zurück-Geste behält den Tab)
  const [params, setParams] = useSearchParams()
  const tab: 'mine' | 'library' = params.get('view') === 'library' ? 'library' : 'mine'
  const setTab = (t: 'mine' | 'library') => setParams(t === 'library' ? { view: 'library' } : {}, { replace: true })
  const { list: library } = useLibrary()
  const { byExercise: thumbs } = useLibraryLinks(exercises, library)
  const unlinked = useMemo(
    () => (library && exercises ? exercises.filter((e) => !thumbs.has(e.id)) : []),
    [library, exercises, thumbs],
  )
  const [autoLinkOpen, setAutoLinkOpen] = useState(false)

  const setsByExercise = useMemo(() => {
    const map = new Map<string, SetWithDate[]>()
    for (const s of allSets ?? []) {
      const list = map.get(s.exercise_id) ?? []
      list.push(s)
      map.set(s.exercise_id, list)
    }
    return map
  }, [allSets])

  const usedGroups = useMemo(
    () => MUSCLE_GROUPS.filter((g) => exercises?.some((e) => e.muscle_group === g)),
    [exercises],
  )

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return (exercises ?? []).filter(
      (e) =>
        (!muscle || e.muscle_group === muscle) &&
        (!q || e.name.toLowerCase().includes(q) || e.muscle_group.toLowerCase().includes(q)),
    )
  }, [exercises, query, muscle])

  async function genEquip(image?: string) {
    if (!equipText.trim() && !image) return
    if (!gate.requirePlus()) return
    setEquipBusy(true)
    setEquipErr(null)
    try {
      const drafts = await parseEquipmentList(equipText.trim(), image)
      if (drafts.length === 0) setEquipErr('Keine Geräte erkannt.')
      else {
        setEquipSel(defaultSelection(drafts))
        setEquipDrafts(drafts)
      }
    } catch (e) {
      setEquipErr(errText(e, 'KI-Fehler'))
    } finally {
      setEquipBusy(false)
    }
  }

  async function genEquipPhoto(file: File | undefined) {
    if (!file) return
    setEquipBusy(true)
    setEquipErr(null)
    try {
      await genEquip(await fileToDataUrl(file))
    } catch (e) {
      setEquipErr(errText(e, 'KI-Fehler'))
      setEquipBusy(false)
    }
  }

  async function createAllDrafts(drafts: ExerciseDraft[]) {
    for (const d of drafts) {
      await createEx.mutateAsync({
        name: d.name,
        muscle_group: d.muscle_group,
        notes: null,
        target_rep_min: d.target_rep_min,
        target_rep_max: d.target_rep_max,
        increment: d.increment,
        unilateral: d.unilateral,
        weight_steps: d.weight_steps,
        secondary_muscles: d.secondary_muscles,
      })
    }
    setEquipDrafts(null)
    setEquipOpen(false)
    setEquipText('')
  }

  function toggleDraft(i: number) {
    setEquipSel((prev) => {
      const next = new Set(prev)
      if (next.has(i)) next.delete(i)
      else next.add(i)
      return next
    })
  }

  async function runAssistant() {
    if (!assistText.trim() || !gate.requirePlus()) return
    setAssistBusy(true)
    setAssistErr(null)
    try {
      const draft = await parseNewExercise(assistText.trim())
      setEditing(null)
      setForm({ ...EMPTY_EXERCISE, ...draft })
      setAssistOpen(false)
      setAssistText('')
      setOpen(true)
    } catch (e) {
      setAssistErr(errText(e, 'KI-Fehler'))
    } finally {
      setAssistBusy(false)
    }
  }

  function startNew() {
    setEditing(null)
    setForm(EMPTY_EXERCISE)
    setSaveErr(null)
    setOpen(true)
  }

  const saving = createEx.isPending || updateEx.isPending

  async function save() {
    if (!form.name.trim() || saving) return
    setSaveErr(null)
    const clean = cleanExerciseInput(form)
    try {
      if (editing) {
        await updateEx.mutateAsync({ id: editing.id, ...clean })
      } else {
        await createEx.mutateAsync(clean)
      }
      setOpen(false)
    } catch (e) {
      setSaveErr(
        `Konnte nicht speichern: ${errText(e, 'Unbekannter Fehler')}. Bitte Verbindung prüfen und erneut versuchen.`,
      )
    }
  }

  function closeForm() {
    setOpen(false)
    setSaveErr(null)
  }

  const selectedCount = equipDrafts ? equipDrafts.filter((_, i) => equipSel.has(i)).length : 0

  return (
    <div className="space-y-4">
      <header className="flex items-start justify-between gap-3" style={enter(0)}>
        <div className="min-w-0">
          <h1 className="text-[34px] font-bold leading-tight tracking-[-0.03em]">Übungen</h1>
          <p className="tabular truncate text-sm text-cocoa-light">
            {exercises
              ? `${exercises.length} ${exercises.length === 1 ? 'Übung' : 'Übungen'} · ${usedGroups.length} ${
                  usedGroups.length === 1 ? 'Muskelgruppe' : 'Muskelgruppen'
                }`
              : 'Lädt…'}
          </p>
        </div>
        <div className="mt-1.5 flex shrink-0 gap-2">
          <button
            className="grid h-11 w-11 place-items-center rounded-full bg-cream text-cocoa transition active:scale-90"
            onClick={() => navigate('/plans', { replace: true })}
            aria-label="Trainingspläne"
          >
            <ClipboardList size={19} />
          </button>
          <button
            className="grid h-11 w-11 place-items-center rounded-full bg-brand text-on-brand transition active:scale-90"
            onClick={() => setAddOpen(true)}
            aria-label="Übung hinzufügen"
          >
            <Plus size={20} strokeWidth={2.5} />
          </button>
        </div>
      </header>

      {addOpen && (
        <Sheet title="Übung hinzufügen" onClose={() => setAddOpen(false)}>
          <div className="divide-y divide-sand-dark/40 overflow-hidden rounded-[20px] bg-sand-light">
            <AddOption
              Icon={BookOpen}
              title="Aus Bibliothek wählen"
              desc="Über 600 Übungen mit Animation & Ausführung"
              primary
              onClick={() => {
                setAddOpen(false)
                setLibraryOpen(true)
              }}
            />
            <AddOption
              Icon={PenLine}
              title="Selbst eintragen"
              desc="Name, Muskeln und Wiederholungen manuell festlegen"
              onClick={() => {
                setAddOpen(false)
                startNew()
              }}
            />
            {aiOn && (
              <AddOption
                Icon={Sparkles}
                title={speechSupported ? 'Beschreiben oder sprechen' : 'Beschreiben'}
                desc="Die KI erstellt Muskeln & Gewichtsstufen für dich"
                locked={gate.locked}
                onClick={() => {
                  if (!gate.requirePlus()) return
                  setAddOpen(false)
                  setAssistOpen(true)
                }}
              />
            )}
            {aiOn && (
              <AddOption
                Icon={Camera}
                title="Geräte importieren"
                desc="Geräte deines Studios per Text oder Foto übernehmen"
                locked={gate.locked}
                onClick={() => {
                  if (!gate.requirePlus()) return
                  setAddOpen(false)
                  setEquipOpen(true)
                }}
              />
            )}
          </div>
        </Sheet>
      )}

      {libraryOpen && (
        <LibrarySheet
          onClose={() => setLibraryOpen(false)}
          onAdded={(ex) => {
            setLibraryOpen(false)
            navigate(`/exercises/${ex.id}`)
          }}
          existingAction={{
            label: 'Übung öffnen',
            run: (ex) => {
              setLibraryOpen(false)
              navigate(`/exercises/${ex.id}`)
            },
          }}
        />
      )}

      {equipOpen && !equipDrafts && (
        <div className="fixed inset-0 z-30 flex items-end justify-center bg-black/60 p-4">
          <div className="card w-full max-w-md space-y-3">
            <h2 className="flex items-center gap-1.5 text-lg font-bold">
              <Dumbbell size={18} className="shrink-0 text-cocoa-light" /> Geräte deines Studios importieren
            </h2>
            <p className="text-xs text-cocoa-light">
              Zähl deine Geräte/Maschinen auf{speechSupported ? ' (Text/Sprache)' : ''} oder fotografiere die
              Geräteschilder — die KI legt daraus Übungen mit Muskeln an. Für Kabelzug, Multipresse &amp; Co. gibt es
              mehrere Vorschläge zur Auswahl.
            </p>
            <div className="flex gap-2">
              <input
                className="input"
                placeholder="z. B. Latzug, Beinpresse, Kabelzug, Multipresse, Beinbeuger…"
                value={equipText}
                onChange={(e) => setEquipText(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && genEquip()}
              />
              <MicButton onResult={(t) => setEquipText((v) => (v ? v + ', ' + t : t))} />
            </div>
            <label className="btn-ghost flex w-full cursor-pointer items-center justify-center gap-1.5">
              {equipBusy ? (
                '… erkenne'
              ) : (
                <>
                  <Camera size={16} className="text-cocoa-light" /> Geräte fotografieren
                </>
              )}
              <input
                type="file"
                accept="image/*"
                capture="environment"
                className="hidden"
                onChange={(e) => genEquipPhoto(e.target.files?.[0])}
              />
            </label>
            {equipErr && (
              <p className="flex items-center gap-1.5 text-sm text-red-500 dark:text-red-400">
                <TriangleAlert size={16} className="shrink-0" /> {equipErr}
              </p>
            )}
            <div className="flex gap-2 pt-1">
              <button className="btn-ghost flex-1" onClick={() => setEquipOpen(false)}>
                Abbrechen
              </button>
              <button className="btn-primary flex-1" onClick={() => genEquip()} disabled={equipBusy}>
                {equipBusy ? 'Erkenne…' : 'Erkennen'}
              </button>
            </div>
          </div>
        </div>
      )}

      {equipDrafts && (
        <div className="fixed inset-0 z-30 flex items-end justify-center bg-black/60 p-4">
          <div className="card max-h-[90vh] w-full max-w-md space-y-3 overflow-y-auto">
            <h2 className="text-lg font-bold">{equipDrafts.length} Übungen vorgeschlagen</h2>
            <p className="text-xs text-cocoa-light">
              Wähle aus, was du anlegen willst — Gewichtsstufen kannst du später je Übung ergänzen.
            </p>
            <div className="space-y-3">
              {groupByDevice(equipDrafts).map((g, gi) => (
                <div key={gi}>
                  {g.device && (
                    <div className="mb-1 px-1 text-xs font-semibold uppercase tracking-wide text-cocoa-muted">
                      {g.device}
                    </div>
                  )}
                  <ul className="divide-y divide-sand-dark/40 overflow-hidden rounded-2xl bg-sand-light">
                    {g.idx.map((i) => {
                      const d = equipDrafts[i]
                      const on = equipSel.has(i)
                      return (
                        <li key={i}>
                          <button
                            type="button"
                            role="checkbox"
                            aria-checked={on}
                            onClick={() => toggleDraft(i)}
                            className="flex min-h-11 w-full items-center gap-3 px-3 py-2 text-left text-sm"
                          >
                            <span
                              className={`grid h-5 w-5 shrink-0 place-items-center rounded-md border ${
                                on ? 'border-cocoa bg-cocoa text-bg' : 'border-sand-dark bg-cream'
                              }`}
                            >
                              {on && <Check size={14} strokeWidth={3} />}
                            </span>
                            <span className={`min-w-0 flex-1 ${on ? '' : 'opacity-60'}`}>
                              <span className="block font-medium">{d.name}</span>
                              <span className="block text-xs text-cocoa-light">
                                {d.muscle_group}
                                {d.secondary_muscles.length ? ` · +${d.secondary_muscles.join(', ')}` : ''}
                                {d.unilateral ? ' · einseitig' : ''}
                              </span>
                            </span>
                          </button>
                        </li>
                      )
                    })}
                  </ul>
                </div>
              ))}
            </div>
            <div className="flex gap-2 pt-1">
              <button className="btn-ghost flex-1" onClick={() => setEquipDrafts(null)}>
                Zurück
              </button>
              <button
                className="btn-primary flex-1"
                onClick={() => createAllDrafts(equipDrafts.filter((_, i) => equipSel.has(i)))}
                disabled={createEx.isPending || selectedCount === 0}
              >
                {createEx.isPending ? 'Lege an…' : `${selectedCount} anlegen`}
              </button>
            </div>
          </div>
        </div>
      )}

      {assistOpen && (
        <div className="fixed inset-0 z-30 flex items-end justify-center bg-black/60 p-4">
          <div className="card w-full max-w-md space-y-3">
            <h2 className="flex items-center gap-1.5 text-lg font-bold">
              {speechSupported ? (
                <Mic size={18} className="shrink-0 text-cocoa-light" />
              ) : (
                <Sparkles size={18} className="shrink-0 text-cocoa-light" />
              )}{' '}
              {speechSupported ? 'Übung per Sprache anlegen' : 'Übung beschreiben'}
            </h2>
            <p className="text-xs text-cocoa-light">
              Beschreib die Übung — Name und, wenn du magst, die Gewichtsstufen der Maschine. Die KI erkennt Muskeln &
              Leiter automatisch.
            </p>
            <div className="flex gap-2">
              <input
                className="input"
                autoFocus
                placeholder="z. B. Kniebeugen, 5er-Schritte von 20 bis 120"
                value={assistText}
                onChange={(e) => setAssistText(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && runAssistant()}
              />
              <MicButton onResult={(t) => setAssistText((v) => (v ? v + ' ' + t : t))} />
            </div>
            {assistErr && (
              <p className="flex items-center gap-1.5 text-sm text-red-500 dark:text-red-400">
                <TriangleAlert size={16} className="shrink-0" /> {assistErr}
              </p>
            )}
            <div className="flex gap-2 pt-1">
              <button className="btn-ghost flex-1" onClick={() => setAssistOpen(false)}>
                Abbrechen
              </button>
              <button className="btn-primary flex-1" onClick={runAssistant} disabled={assistBusy}>
                {assistBusy ? 'Erstelle…' : 'Entwurf erstellen'}
              </button>
            </div>
          </div>
        </div>
      )}

      <div
        className="grid grid-cols-2 gap-1 rounded-full bg-cream p-1"
        style={enter(1)}
        role="tablist"
        aria-label="Ansicht"
      >
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'mine'}
          onClick={() => setTab('mine')}
          className={seg(tab === 'mine')}
        >
          Meine Übungen
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'library'}
          onClick={() => setTab('library')}
          className={seg(tab === 'library')}
        >
          Alle Übungen{library ? <span className="tabular font-medium opacity-70"> ({library.length})</span> : null}
        </button>
      </div>

      {tab === 'library' ? (
        <div style={enter(2)}>
          <LibraryBrowser
            inline
            backLabel="Alle Übungen"
            existingAction={{ label: 'Übung öffnen', run: (ex) => navigate(`/exercises/${ex.id}`) }}
          />
        </div>
      ) : (
        <>
          {exercises && exercises.length < 5 && <StarterSetCard style={enter(1)} tone="brand" />}
          {library && unlinked.length > 0 && (
            <UnlinkedCard count={unlinked.length} onOpen={() => setAutoLinkOpen(true)} style={enter(1)} />
          )}

          <div className="relative" style={enter(1)}>
            <Search
              size={18}
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-cocoa-muted"
            />
            <input
              className="input pl-10"
              type="search"
              placeholder="Übung suchen"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              aria-label="Übung suchen"
            />
          </div>

          {usedGroups.length > 1 && (
            <div
              className="-mx-4 flex gap-1.5 overflow-x-auto px-4 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
              style={enter(1)}
            >
              {[null, ...usedGroups].map((g) => {
                const on = muscle === g
                return (
                  <button
                    key={g ?? 'all'}
                    type="button"
                    onClick={() => setMuscle(g)}
                    className={`h-9 shrink-0 rounded-full px-3.5 text-sm font-semibold transition-colors duration-200 ${
                      on ? 'bg-cocoa text-bg' : 'bg-cream text-cocoa-light'
                    }`}
                  >
                    {g ?? 'Alle'}
                  </button>
                )
              })}
            </div>
          )}

          {isLoading && (
            <div className="space-y-px overflow-hidden rounded-[24px]" aria-hidden>
              {[0, 1, 2, 3].map((i) => (
                <div key={i} className="h-16 animate-pulse bg-sand" />
              ))}
            </div>
          )}

          {exercises?.length === 0 && <ExerciseEmpty onAdd={() => setAddOpen(true)} />}
          {!!exercises?.length && filtered.length === 0 && (
            <p className="py-6 text-center text-sm text-cocoa-light">Keine Übung gefunden.</p>
          )}

          {filtered.length > 0 && (
            <ExerciseListNew
              exercises={filtered}
              setsByExercise={setsByExercise}
              onOpen={(ex) => navigate(`/exercises/${ex.id}`)}
              thumbs={thumbs}
            />
          )}

          {autoLinkOpen && library && (
            <AutoLinkSheet
              exercises={unlinked}
              list={library}
              aiOn={gate.canUse}
              onClose={() => setAutoLinkOpen(false)}
            />
          )}
        </>
      )}

      {open && (
        <div className="fixed inset-0 z-40 flex items-end justify-center bg-black/60 p-4">
          <div className="card max-h-[90vh] w-full max-w-md space-y-3 overflow-y-auto">
            <h2 className="text-lg font-bold">{editing ? 'Übung bearbeiten' : 'Neue Übung'}</h2>
            <ExerciseForm form={form} setForm={setForm} aiOn={aiOn} autoFocus />
            {saveErr && (
              <p className="flex items-center gap-1.5 text-sm text-red-500 dark:text-red-400">
                <TriangleAlert size={16} className="shrink-0" /> {saveErr}
              </p>
            )}
            <div className="flex gap-2 pt-2">
              <button className="btn-ghost flex-1" onClick={closeForm}>
                Abbrechen
              </button>
              <button className="btn-primary flex-1" onClick={save} disabled={saving || !form.name.trim()}>
                {saving ? 'Speichere…' : 'Speichern'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
