import { useCallback, useEffect, useRef, useState, type RefObject } from 'react'

/** Fehler beim Kamerastart → kurzer, verständlicher Text. */
export function cameraErrorText(e: unknown): string {
  const name = (e as { name?: string })?.name ?? ''
  if (name === 'NotAllowedError' || name === 'SecurityError')
    return 'Kamera ist nicht erlaubt – in den Einstellungen freigeben.'
  if (name === 'NotFoundError' || name === 'OverconstrainedError') return 'Keine Kamera gefunden.'
  if (name === 'NotReadableError' || name === 'AbortError') return 'Kamera ist gerade belegt – andere App schließen.'
  return 'Kamera ließ sich nicht starten.'
}

type TorchTrack = MediaStreamTrack & {
  getCapabilities?: () => { torch?: boolean }
}

/**
 * Rückkamera in ein <video> holen. Liefert `ready`, `error`, Blitz (falls vorhanden) und `retry`.
 * Stoppt die Kamera beim Schließen.
 */
export function useCamera(videoRef: RefObject<HTMLVideoElement>) {
  const [ready, setReady] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [torch, setTorch] = useState<{ available: boolean; on: boolean }>({ available: false, on: false })
  const [attempt, setAttempt] = useState(0)
  const track = useRef<TorchTrack | null>(null)

  useEffect(() => {
    let stream: MediaStream | null = null
    let alive = true
    setError(null)
    setReady(false)
    ;(async () => {
      try {
        if (!navigator.mediaDevices?.getUserMedia)
          throw Object.assign(new Error('no camera'), { name: 'NotFoundError' })
        stream = await navigator.mediaDevices.getUserMedia({
          audio: false,
          video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1080 } },
        })
        if (!alive) return stream.getTracks().forEach((t) => t.stop())
        const v = videoRef.current
        if (!v) return
        v.srcObject = stream
        await v.play().catch(() => {})
        const t = stream.getVideoTracks()[0] as TorchTrack | undefined
        track.current = t ?? null
        const caps = t?.getCapabilities?.() as { torch?: boolean } | undefined
        setTorch({ available: !!caps?.torch, on: false })
        setReady(true)
      } catch (e) {
        if (alive) setError(cameraErrorText(e))
      }
    })()
    return () => {
      alive = false
      track.current = null
      stream?.getTracks().forEach((t) => t.stop())
    }
  }, [videoRef, attempt])

  const toggleTorch = useCallback(async () => {
    const t = track.current
    if (!t) return
    const on = !torch.on
    try {
      await t.applyConstraints({ advanced: [{ torch: on } as MediaTrackConstraintSet] })
      setTorch((s) => ({ ...s, on }))
    } catch {
      setTorch({ available: false, on: false })
    }
  }, [torch.on])

  return { ready, error, torch, toggleTorch, retry: () => setAttempt((a) => a + 1) }
}

/** Aktuelles Videobild als verkleinertes JPEG (Data-URL). */
export function grabFrame(video: HTMLVideoElement, maxDim = 1024, quality = 0.82): string | null {
  const w = video.videoWidth
  const h = video.videoHeight
  if (!w || !h) return null
  const scale = Math.min(1, maxDim / Math.max(w, h))
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(w * scale)
  canvas.height = Math.round(h * scale)
  const ctx = canvas.getContext('2d')
  if (!ctx) return null
  ctx.drawImage(video, 0, 0, canvas.width, canvas.height)
  return canvas.toDataURL('image/jpeg', quality)
}
