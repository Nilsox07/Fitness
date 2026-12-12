// Buddy-Chat: Verlauf für die KI und „Nochmal“ nach einem Fehler. Reine Logik (getestet in buddyChat.test.ts).
import type { ChatMsg } from './ai'

/** Nachricht im Buddy-Chat: Antwort, ggf. mit erledigter Aktion oder als Fehler. */
export interface BuddyMsg extends ChatMsg {
  /** Was Buddy gerade erledigt hat (z. B. „Gym-Status gesetzt“) – steht unter der Blase */
  note?: string
  /** Fehler statt Antwort – geht nicht an die KI zurück */
  error?: boolean
}

/** Verlauf für die KI: ohne Fehlermeldungen, erledigte Aktionen als Teil der Antwort. */
export function chatHistory(messages: BuddyMsg[]): ChatMsg[] {
  return messages
    .filter((m) => !m.error)
    .map((m) => ({ role: m.role, content: m.note ? `${m.content}\n\n✅ ${m.note}` : m.content }))
}

/** Verlauf für „Nochmal“: Fehler am Ende weg, die letzte Frage bleibt. `null`, wenn keine Frage offen ist. */
export function retryHistory(messages: BuddyMsg[]): BuddyMsg[] | null {
  let end = messages.length
  while (end > 0 && messages[end - 1].error) end--
  if (end === messages.length || end === 0 || messages[end - 1].role !== 'user') return null
  return messages.slice(0, end)
}

/** Avatar nur an der letzten Blase einer Folge von Buddy (und nicht, solange er gleich weiterschreibt). */
export function showAvatar(messages: BuddyMsg[], i: number, busy: boolean): boolean {
  if (messages[i]?.role !== 'assistant') return false
  if (i === messages.length - 1) return !busy
  return messages[i + 1].role !== 'assistant'
}
