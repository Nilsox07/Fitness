// Für heute gewählter Trainingstag („Anderer Tag“, Kachel antippen): ersetzt den Vorschlag bis zum
// Tageswechsel. Startet nichts – gestartet wird nur über „Training starten“. Pro Gerät (localStorage).

const KEY = 'training_day_choice'
export const DAY_CHOICE_EVENT = 'training-day-choice'

interface Stored {
  date: string
  planId: string
}

/** Gespeicherte Wahl lesen – nur gültig am selben Trainings-Tag. */
export function parseDayChoice(raw: string | null, today: string): string | null {
  if (!raw) return null
  try {
    const s = JSON.parse(raw) as Partial<Stored> | null
    return s && s.date === today && typeof s.planId === 'string' && s.planId ? s.planId : null
  } catch {
    return null
  }
}

export function readDayChoice(today: string): string | null {
  try {
    return parseDayChoice(localStorage.getItem(KEY), today)
  } catch {
    return null
  }
}

/** Trainingstag für heute wählen (`null` = zurück zum Vorschlag). */
export function setDayChoice(today: string, planId: string | null) {
  try {
    if (planId) localStorage.setItem(KEY, JSON.stringify({ date: today, planId } satisfies Stored))
    else localStorage.removeItem(KEY)
  } catch {
    /* ohne Speicher gilt die Wahl nur bis zum Neuladen nicht – egal */
  }
  try {
    window.dispatchEvent(new Event(DAY_CHOICE_EVENT))
  } catch {
    /* kein Fenster (Tests) */
  }
}

export function subscribeDayChoice(cb: () => void): () => void {
  window.addEventListener(DAY_CHOICE_EVENT, cb)
  window.addEventListener('storage', cb)
  return () => {
    window.removeEventListener(DAY_CHOICE_EVENT, cb)
    window.removeEventListener('storage', cb)
  }
}

/** Vorschlag mit der Wahl verrechnen: gilt nur für Trainingstage, die es (noch) gibt. */
export function applyDayChoice<P extends { planId: string | null; fromRhythm: boolean; rest: boolean }>(
  pick: P,
  choice: string | null,
  exists: (id: string) => boolean,
): P & { chosen: boolean } {
  if (!choice || choice === pick.planId || !exists(choice)) return { ...pick, chosen: false }
  return { ...pick, planId: choice, fromRhythm: false, rest: false, chosen: true }
}
