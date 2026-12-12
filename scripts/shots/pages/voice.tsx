// Sprach-Fenster mit simulierter Erkennung (Live-Text Wort für Wort, ohne Ende).
import { show } from '../shell'
import { VoiceSheet } from '../../../src/components/VoiceSheet'

class FakeRecognition {
  onaudiostart?: () => void
  onresult?: (e: unknown) => void
  start() {
    setTimeout(() => this.onaudiostart?.(), 50)
    const words = 'Zwei Scheiben Mischbrot mit Mettwurst und ein Glas Milch'.split(' ')
    words.forEach((_, i) =>
      setTimeout(
        () => this.onresult?.({ results: [{ isFinal: false, 0: { transcript: words.slice(0, i + 1).join(' ') } }] }),
        200 + i * 100,
      ),
    )
  }
  stop() {}
  abort() {}
}
const w = window as unknown as { SpeechRecognition: unknown; webkitSpeechRecognition: unknown }
w.SpeechRecognition = w.webkitSpeechRecognition = FakeRecognition

show(<VoiceSheet prompt="Was hast du gegessen" onResult={() => {}} onClose={() => {}} />)
