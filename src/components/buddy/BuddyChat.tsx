import { useEffect, useMemo, useRef, useState, type RefObject } from 'react'
import { useNavigate } from 'react-router-dom'
import { ArrowUp, Check, Lock, RotateCcw, TriangleAlert } from 'lucide-react'
import { useAllSets } from '../../hooks/useWorkouts'
import { useExercises, useCreateExercise } from '../../hooks/useExercises'
import { useAddFoodEntries, useFoodEntries, useNutritionSettings } from '../../hooks/useNutrition'
import { useSetGymStatus } from '../../hooks/useSocial'
import { usePrefs } from '../../lib/prefs'
import { assistant, type AssistantAction } from '../../lib/ai'
import { chatHistory, retryHistory, showAvatar, type BuddyMsg } from '../../lib/buddyChat'
import { trainingSummary } from '../../lib/analytics'
import { sumEntries } from '../../lib/nutrition'
import { loggedNote } from '../../lib/buddyMeals'
import { currentMeal } from '../recipes/recipeUtils'
import { MicButton } from '../MicButton'
import { Buddy } from './Buddy'
import { errText } from '../../lib/errorText'

function todayLocal(): string {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

export interface BuddyChatState {
  messages: BuddyMsg[]
  input: string
  setInput: (v: string | ((v: string) => string)) => void
  busy: boolean
  /** sendet die Eingabe – oder direkt einen Text (z. B. „Frag Buddy“ von einer Seite) */
  send: (text?: string) => Promise<void>
  /** letzte Frage nach einem Fehler noch einmal schicken */
  retry: () => Promise<void>
  suggestions: string[]
  inputRef: RefObject<HTMLInputElement>
  endRef: RefObject<HTMLDivElement>
}

/**
 * Chat-Logik des Buddys (KI-Assistent): Kontext, Senden, Aktionen ausführen
 * (navigieren, Gym-Status, Essen loggen, Übung anlegen).
 * `onNavigate` wird nach einer Navigations-Aktion aufgerufen (z. B. Sheet schließen).
 */
export function useBuddyChat(onNavigate?: () => void, contextSuggestions?: string[]): BuddyChatState {
  const navigate = useNavigate()
  const { data: allSets } = useAllSets()
  const { data: exercises } = useExercises()
  const { data: settings } = useNutritionSettings()
  const today = todayLocal()
  const { data: entries } = useFoodEntries(today)
  const addEntries = useAddFoodEntries()
  const createEx = useCreateExercise()
  const setGym = useSetGymStatus()
  const { showNutrition } = usePrefs()
  const endRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  const [messages, setMessages] = useState<BuddyMsg[]>([])
  const [input, setInput] = useState('')
  const [busy, setBusy] = useState(false)

  // Neue Nachricht / Tipp-Anzeige → ans Ende scrollen
  useEffect(() => {
    if (messages.length || busy) endRef.current?.scrollIntoView({ block: 'end', behavior: 'smooth' })
  }, [messages, busy])

  const context = useMemo(() => {
    const base = {
      uebungen: (exercises ?? []).map((e) => e.name),
      training: trainingSummary(allSets ?? [], exercises ?? []),
    }
    // Ernährung ausgeblendet → keine kcal/Protein-Daten an die KI.
    if (!showNutrition) {
      return {
        ...base,
        hinweis: 'Ernährungstracking ist ausgeschaltet: keine Ernährungsdaten, kein log_food.',
      }
    }
    const totals = sumEntries(entries ?? [])
    return {
      ziel: settings ? { kcal: settings.kcal_target, eiweiss: settings.protein_target } : null,
      heute: { kcal: totals.kcal, eiweiss: totals.protein },
      ...base,
    }
  }, [entries, settings, exercises, allSets, showNutrition])

  async function runAction(action: AssistantAction): Promise<string | null> {
    switch (action.type) {
      case 'navigate':
        navigate(action.to)
        onNavigate?.()
        return null
      case 'set_gym_status':
        await setGym.mutateAsync(action.text)
        return `Gym-Status gesetzt: „${action.text}"`
      case 'log_food': {
        // wie gesagt („mittags …“) – nur ohne Angabe nach Uhrzeit
        const items = action.items.map((it) => ({ ...it, meal: it.meal ?? currentMeal() }))
        // alles in einem Rutsch: bricht das Netz ab, steht nichts halb drin und „Nochmal“ trägt nichts doppelt ein
        await addEntries.mutateAsync(
          items.map((it) => ({
            date: today,
            name: it.name,
            amount_g: it.amount_g,
            kcal: it.kcal,
            protein: it.protein,
            carbs: it.carbs,
            fat: it.fat,
            fiber: it.fiber,
            sugar: it.sugar,
            sat_fat: it.sat_fat,
            salt: it.salt,
            barcode: null,
            meal: it.meal,
          })),
        )
        return loggedNote(items.map((it) => it.meal))
      }
      case 'add_exercise': {
        const d = action.draft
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
        return `Übung „${d.name}" angelegt.`
      }
      default:
        return null
    }
  }

  /** Verlauf (endet mit der Frage) an die KI schicken und die Antwort anhängen. */
  async function request(next: BuddyMsg[]) {
    setMessages(next)
    setBusy(true)
    try {
      const res = await assistant(chatHistory(next), context)
      let reply: BuddyMsg
      if (res.action.type === 'log_food' && !showNutrition) {
        // Ernährungstracking ist aus → nichts loggen (auch wenn die KI es vorschlägt).
        reply = {
          role: 'assistant',
          content:
            'Ernährungstracking ist ausgeschaltet – ich habe nichts geloggt. Du kannst es im Profil unter „Bereiche“ einschalten.',
        }
      } else {
        const note = await runAction(res.action)
        reply = { role: 'assistant', content: res.reply, ...(note ? { note } : {}) }
      }
      setMessages((m) => [...m, reply])
    } catch (e) {
      setMessages((m) => [...m, { role: 'assistant', content: errText(e, 'Fehler'), error: true }])
    } finally {
      setBusy(false)
    }
  }

  async function send(direct?: string) {
    const text = (direct ?? input).trim()
    if (!text || busy) return
    setInput('')
    await request([...messages, { role: 'user', content: text }])
  }

  async function retry() {
    // Fehlermeldung weg – die letzte Frage bleibt stehen und geht noch einmal raus
    const again = busy ? null : retryHistory(messages)
    if (again) await request(again)
  }

  const suggestions = contextSuggestions ?? [
    ...(showNutrition ? ['Logg 200 g Magerquark und eine Banane', 'Wie viele Kalorien hab ich noch heute?'] : []),
    'Leg die Übung Kniebeugen an, 5er-Schritte 20–120',
    'Bring mich zur Auswertung',
    'Ich gehe heute um 18 Uhr ins Gym',
  ]

  return { messages, input, setInput, busy, send, retry, suggestions, inputRef, endRef }
}

/** Buddys Blase links (weiße Karte), Ecke unten links zum Avatar hin. */
const BUDDY_BUBBLE = 'rounded-[22px] rounded-bl-[8px] bg-cream text-cocoa'

/**
 * Nachrichtenverlauf wie in einem Chat: du rechts dunkel, Buddy links als weiße Karte mit kleinem Avatar.
 * Erledigte Aktionen und „Nochmal“ stehen als kleine Rechtecke unter der Blase; solange Buddy antwortet,
 * zeigt nur die Tipp-Anzeige (drei Punkte), dass etwas passiert.
 */
export function BuddyChatMessages({ chat, stage, skin }: { chat: BuddyChatState; stage: number; skin: string }) {
  const last = chat.messages.length - 1
  return (
    <div className="space-y-3" aria-live="polite">
      {chat.messages.map((m, i) => {
        if (m.role === 'user')
          return (
            <div key={i} className="anim-fade flex justify-end pl-12">
              <div className="whitespace-pre-wrap break-words rounded-[22px] rounded-br-[8px] bg-cocoa px-4 py-2.5 text-[15px] leading-snug text-bg dark:bg-[rgb(var(--c-raised))] dark:text-cocoa">
                {m.content}
              </div>
            </div>
          )
        const avatar = showAvatar(chat.messages, i, chat.busy)
        const retry = m.error && i === last && !chat.busy
        return (
          <div key={i} className="anim-fade space-y-1.5 pr-8">
            <div className="flex items-end gap-2">
              <span className="w-7 shrink-0" aria-hidden>
                {avatar && (
                  <Buddy size={28} mood={m.error ? 'sad' : 'happy'} stage={stage} skin={skin} animate={false} />
                )}
              </span>
              <div
                className={`min-w-0 whitespace-pre-wrap break-words px-4 py-2.5 text-[15px] leading-snug ${BUDDY_BUBBLE}`}
              >
                {m.error && <TriangleAlert size={15} className="-mt-0.5 mr-1.5 inline text-gold" aria-label="Fehler" />}
                {m.content}
              </div>
            </div>
            {/* Unter der Blase: was Buddy erledigt hat bzw. „Nochmal“ – als kleine Rechtecke */}
            {m.note && (
              <p className="ml-9 flex w-fit items-center gap-1.5 rounded-[10px] bg-cream px-2.5 py-1.5 text-[13px] font-medium text-cocoa-light">
                <Check size={14} strokeWidth={2.5} className="shrink-0 text-cocoa" />
                {m.note}
              </p>
            )}
            {retry && (
              <button
                type="button"
                onClick={() => void chat.retry()}
                className="press ml-9 flex h-9 items-center gap-1.5 rounded-[10px] bg-cream px-3 text-[13px] font-semibold text-cocoa"
              >
                <RotateCcw size={14} strokeWidth={2.5} />
                Nochmal
              </button>
            )}
          </div>
        )
      })}

      {chat.busy && (
        <div className="anim-fade flex items-end gap-2" role="status" aria-label="Buddy tippt …">
          <Buddy size={28} mood="focus" stage={stage} skin={skin} className="shrink-0" />
          <div className={`flex h-[42px] items-center gap-1 px-4 ${BUDDY_BUBBLE}`}>
            {[0, 1, 2].map((d) => (
              <span
                key={d}
                className="h-[7px] w-[7px] animate-pulse rounded-full bg-cocoa-muted"
                style={{ animationDelay: `${d * 200}ms`, animationDuration: '1.2s' }}
              />
            ))}
          </div>
        </div>
      )}
      <div ref={chat.endRef} className="h-px" />
    </div>
  )
}

/**
 * Eingabe als große weiße Kapsel mit feiner Kontur: „Frag Buddy …“, Mikrofon (falls Sprache geht) und
 * runder Senden-Knopf. `locked` (ohne Buddy Plus): sieht gleich aus, Antippen öffnet Buddy Plus.
 */
export function BuddyChatComposer({
  chat,
  locked,
  onLocked,
}: {
  chat: BuddyChatState
  locked?: boolean
  onLocked?: () => void
}) {
  const { input, setInput, busy, send, inputRef } = chat
  const shell =
    'flex min-h-[52px] w-full items-center gap-1 rounded-full bg-cream py-1.5 pl-5 pr-1.5 ring-1 ring-sand-dark/80 transition dark:ring-white/10'
  if (locked)
    return (
      <button
        type="button"
        onClick={onLocked}
        className={`${shell} press text-left`}
        aria-label="Frag Buddy – mit Buddy Plus"
      >
        <span className="min-w-0 flex-1 truncate text-base text-cocoa-muted">Frag Buddy …</span>
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-sand text-cocoa-muted">
          <Lock size={16} strokeWidth={2.25} />
        </span>
      </button>
    )
  const ready = !busy && !!input.trim()
  return (
    <form
      className={`${shell} focus-within:ring-cocoa/25 dark:focus-within:ring-white/25`}
      onSubmit={(e) => {
        e.preventDefault()
        void send()
      }}
    >
      <input
        ref={inputRef}
        className="min-w-0 flex-1 bg-transparent py-2 text-base text-cocoa outline-none placeholder:text-cocoa-muted"
        placeholder="Frag Buddy …"
        aria-label="Nachricht an Buddy"
        enterKeyHint="send"
        value={input}
        onChange={(e) => setInput(e.target.value)}
      />
      <MicButton variant="round" prompt="Frag Buddy" onResult={(t) => setInput((v) => (v ? v + ' ' + t : t))} />
      <button
        type="submit"
        className={`grid h-10 w-10 shrink-0 place-items-center rounded-full transition active:scale-90 ${
          ready ? 'bg-brand text-on-brand' : 'bg-sand text-cocoa-muted'
        }`}
        disabled={!ready}
        aria-label="Senden"
      >
        <ArrowUp size={19} strokeWidth={2.5} />
      </button>
    </form>
  )
}
