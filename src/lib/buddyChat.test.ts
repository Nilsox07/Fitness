import { describe, expect, it } from 'vitest'
import { chatHistory, retryHistory, showAvatar, type BuddyMsg } from './buddyChat'

const q: BuddyMsg = { role: 'user', content: 'Wie lief meine Woche?' }
const a: BuddyMsg = { role: 'assistant', content: 'Drei Trainings – stark!' }
const err: BuddyMsg = { role: 'assistant', content: 'Keine Verbindung', error: true }

describe('Buddy-Chat', () => {
  it('schickt keine Fehler an die KI und hängt erledigte Aktionen an', () => {
    const done: BuddyMsg = { role: 'assistant', content: 'Viel Spaß!', note: 'Gym-Status gesetzt' }
    expect(chatHistory([q, err, q, done])).toEqual([
      { role: 'user', content: q.content },
      { role: 'user', content: q.content },
      { role: 'assistant', content: 'Viel Spaß!\n\n✅ Gym-Status gesetzt' },
    ])
  })

  it('„Nochmal“ nimmt den Fehler weg und lässt die Frage stehen', () => {
    expect(retryHistory([q, a, q, err])).toEqual([q, a, q])
    expect(retryHistory([q, err, err])).toEqual([q])
  })

  it('„Nochmal“ nur, wenn am Ende ein Fehler nach einer Frage steht', () => {
    expect(retryHistory([q, a])).toBeNull()
    expect(retryHistory([err])).toBeNull()
    expect(retryHistory([])).toBeNull()
  })

  it('Avatar nur an der letzten Blase von Buddy', () => {
    const msgs = [q, a, a, q]
    expect(showAvatar(msgs, 0, false)).toBe(false)
    expect(showAvatar(msgs, 1, false)).toBe(false)
    expect(showAvatar(msgs, 2, false)).toBe(true)
    expect(showAvatar([q, a], 1, false)).toBe(true)
    // Buddy tippt schon die nächste Antwort → Avatar wandert zur Tipp-Anzeige
    expect(showAvatar([q, a], 1, true)).toBe(false)
  })
})
