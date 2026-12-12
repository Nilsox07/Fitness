// Spracheingabe mit Live-Text: in der App über das eigene Speech-Plugin (Ereignisse), im Browser
// über die Web Speech API. Ältere App-Versionen ohne `start` fallen auf den System-Dialog zurück.

import { registerPlugin, type PluginListenerHandle } from '@capacitor/core'
import { isNative } from './native'

export interface SpeechHandlers {
  onPartial: (text: string) => void
  /** Lautstärke 0–1 für die Wellen */
  onLevel: (level: number) => void
  onFinal: (text: string) => void
  onError: (message: string) => void
  /** ready = hört zu, processing = wertet aus */
  onState?: (state: 'ready' | 'speaking' | 'processing') => void
}

export interface SpeechSession {
  stop: () => void
  cancel: () => void
}

interface SpeechPlugin {
  start(): Promise<void>
  stop(): Promise<void>
  cancel(): Promise<void>
  listen(o?: { prompt?: string }): Promise<{ text: string }>
  addListener(event: 'partial' | 'final', cb: (e: { text: string }) => void): Promise<PluginListenerHandle>
  addListener(event: 'level', cb: (e: { rms: number }) => void): Promise<PluginListenerHandle>
  addListener(event: 'error', cb: (e: { code: number }) => void): Promise<PluginListenerHandle>
  addListener(
    event: 'state',
    cb: (e: { state: 'ready' | 'speaking' | 'processing' }) => void,
  ): Promise<PluginListenerHandle>
}

const Native = registerPlugin<SpeechPlugin>('Speech')

/** Android liefert die Lautstärke in dB (etwa −2 bis 10) → 0–1. */
export function rmsToLevel(rms: number): number {
  if (!Number.isFinite(rms)) return 0
  return Math.max(0, Math.min(1, (rms + 2) / 12))
}

/** Fehlercodes von Android-SpeechRecognizer → kurzer Text. */
export function speechErrorText(code: number | string): string {
  switch (code) {
    case 6:
    case 7:
    case 'no-speech':
      return 'Nichts verstanden – sag’s nochmal.'
    case 1:
    case 2:
    case 4:
    case 'network':
      return 'Keine Verbindung zur Spracherkennung.'
    case 9:
    case 'denied':
    case 'not-allowed':
      return 'Mikrofon ist nicht erlaubt – in den Einstellungen freigeben.'
    case 8:
      return 'Spracherkennung ist gerade beschäftigt – kurz warten.'
    default:
      return 'Hat nicht geklappt – versuch’s nochmal.'
  }
}

type WebResult = { isFinal: boolean; 0: { transcript: string } }
type WebRecognition = {
  lang: string
  interimResults: boolean
  continuous: boolean
  maxAlternatives: number
  onresult: (e: { results: ArrayLike<WebResult> }) => void
  onerror: (e: { error: string }) => void
  onend: () => void
  onaudiostart?: () => void
  onspeechstart?: () => void
  start: () => void
  stop: () => void
  abort: () => void
}

function webRecognition(): WebRecognition | null {
  const w = window as unknown as {
    SpeechRecognition?: new () => WebRecognition
    webkitSpeechRecognition?: new () => WebRecognition
  }
  const Ctor = w.SpeechRecognition || w.webkitSpeechRecognition
  return Ctor ? new Ctor() : null
}

export const speechAvailable: boolean = isNative() || (typeof window !== 'undefined' && Boolean(webRecognition()))

/** Zuhören starten; Ergebnisse kommen über die Handler. */
export async function startSpeech(h: SpeechHandlers): Promise<SpeechSession> {
  return isNative() ? startNative(h) : startWeb(h)
}

/** Laufende Sitzung – ein spätes cancel() einer älteren Sitzung darf die neue nicht beenden. */
let nativeToken = 0

async function startNative(h: SpeechHandlers): Promise<SpeechSession> {
  const token = ++nativeToken
  const handles: PluginListenerHandle[] = []
  let done = false
  const finish = () => {
    done = true
    for (const x of handles) void x.remove()
  }
  handles.push(
    await Native.addListener('partial', (e) => !done && h.onPartial(e.text)),
    await Native.addListener('level', (e) => !done && h.onLevel(rmsToLevel(e.rms))),
    await Native.addListener('state', (e) => !done && h.onState?.(e.state)),
    await Native.addListener('final', (e) => {
      if (done) return
      finish()
      if (e.text.trim()) h.onFinal(e.text.trim())
      else h.onError(speechErrorText(7))
    }),
    await Native.addListener('error', (e) => {
      if (done) return
      finish()
      h.onError(speechErrorText(e.code))
    }),
  )
  try {
    await Native.start()
  } catch (e) {
    finish()
    const code = (e as { code?: string }).code
    // Alte App-Version ohne eigenes Fenster → System-Dialog
    if (code === 'UNIMPLEMENTED' || /not implemented/i.test(String((e as Error).message))) {
      try {
        const { text } = await Native.listen()
        if (text?.trim()) h.onFinal(text.trim())
        else h.onError(speechErrorText(7))
      } catch {
        h.onError(speechErrorText('failed'))
      }
    } else h.onError(speechErrorText(code ?? 'failed'))
    return { stop: () => {}, cancel: () => {} }
  }
  return {
    stop: () => {
      if (token === nativeToken) void Native.stop()
    },
    cancel: () => {
      finish()
      if (token === nativeToken) void Native.cancel()
    },
  }
}

function startWeb(h: SpeechHandlers): SpeechSession {
  const rec = webRecognition()
  if (!rec) {
    h.onError(speechErrorText('failed'))
    return { stop: () => {}, cancel: () => {} }
  }
  let text = ''
  let done = false
  let fake: ReturnType<typeof setInterval> | null = null
  const end = () => {
    done = true
    if (fake) clearInterval(fake)
  }
  rec.lang = 'de-DE'
  rec.interimResults = true
  rec.continuous = false
  rec.maxAlternatives = 1
  rec.onaudiostart = () => {
    h.onState?.('ready')
    // Der Browser liefert keine Lautstärke → sanftes Wippen, solange zugehört wird
    fake = setInterval(() => h.onLevel(0.15 + Math.random() * 0.35), 140)
  }
  rec.onspeechstart = () => h.onState?.('speaking')
  rec.onresult = (e) => {
    text = Array.from(e.results)
      .map((r) => r[0].transcript)
      .join('')
      .trim()
    h.onPartial(text)
  }
  rec.onerror = (e) => {
    if (done) return
    end()
    if (e.error === 'aborted') return
    if (text) h.onFinal(text)
    else h.onError(speechErrorText(e.error))
  }
  rec.onend = () => {
    if (done) return
    end()
    if (text) h.onFinal(text)
    else h.onError(speechErrorText(7))
  }
  rec.start()
  return {
    stop: () => {
      h.onState?.('processing')
      rec.stop()
    },
    cancel: () => {
      end()
      rec.abort()
    },
  }
}
