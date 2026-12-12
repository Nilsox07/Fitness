import { useEffect, useRef, useState } from 'react'
import { BrowserMultiFormatReader } from '@zxing/browser'
import { BarcodeFormat, DecodeHintType } from '@zxing/library'
import { useBackClose } from '../lib/backStack'
import { haptic } from '../lib/native'
import { CameraShell, Viewfinder } from './camera/CameraShell'
import { useCamera } from './camera/useCamera'

interface Props {
  onDetected: (code: string) => void
  onClose: () => void
}

type Detector = { detect: (src: CanvasImageSource) => Promise<{ rawValue: string }[]> }

/** Systemeigene Barcode-Erkennung (Android-WebView/Chrome) – schneller als die JS-Variante. */
function nativeDetector(): Detector | null {
  const D = (window as unknown as { BarcodeDetector?: new (o: { formats: string[] }) => Detector }).BarcodeDetector
  try {
    return D ? new D({ formats: ['ean_13', 'ean_8', 'upc_a', 'upc_e'] }) : null
  } catch {
    return null
  }
}

/** Rahmen-Ausschnitt (Mitte, breit) – passt zum sichtbaren Sucher. */
function cropFrame(video: HTMLVideoElement, canvas: HTMLCanvasElement): boolean {
  const w = video.videoWidth
  const h = video.videoHeight
  if (!w || !h) return false
  const cw = Math.round(w * 0.9)
  const ch = Math.round(Math.min(h * 0.5, cw * 0.7))
  canvas.width = cw
  canvas.height = ch
  canvas
    .getContext('2d', { willReadFrequently: true })
    ?.drawImage(video, (w - cw) / 2, (h - ch) / 2, cw, ch, 0, 0, cw, ch)
  return true
}

/** Vollbild-Kamera mit Sucher für EAN/UPC-Barcodes. */
export function BarcodeScanner({ onDetected, onClose }: Props) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const cam = useCamera(videoRef)
  const [found, setFound] = useState(false)
  const cb = useRef(onDetected)
  cb.current = onDetected
  useBackClose(onClose)

  useEffect(() => {
    if (!cam.ready) return
    const video = videoRef.current!
    const canvas = document.createElement('canvas')
    const detector = nativeDetector()
    const hints = new Map()
    hints.set(DecodeHintType.POSSIBLE_FORMATS, [
      BarcodeFormat.EAN_13,
      BarcodeFormat.EAN_8,
      BarcodeFormat.UPC_A,
      BarcodeFormat.UPC_E,
    ])
    hints.set(DecodeHintType.TRY_HARDER, true)
    const reader = new BrowserMultiFormatReader(hints)
    let stop = false
    let timer: ReturnType<typeof setTimeout>

    const hit = (code: string) => {
      stop = true
      setFound(true)
      void haptic('success')
      setTimeout(() => cb.current(code), 250)
    }

    const tick = async () => {
      if (stop) return
      if (cropFrame(video, canvas)) {
        try {
          if (detector) {
            const [r] = await detector.detect(canvas)
            if (r?.rawValue) return hit(r.rawValue)
          } else {
            const r = reader.decodeFromCanvas(canvas)
            if (r) return hit(r.getText())
          }
        } catch {
          /* nichts erkannt – weiter */
        }
      }
      timer = setTimeout(tick, detector ? 120 : 200)
    }
    void tick()
    return () => {
      stop = true
      clearTimeout(timer)
    }
  }, [cam.ready])

  return (
    <CameraShell
      title="Barcode scannen"
      videoRef={videoRef}
      ready={cam.ready}
      error={cam.error}
      onRetry={cam.retry}
      onClose={onClose}
      torch={cam.torch}
      onTorch={cam.toggleTorch}
      overlay={
        <Viewfinder className="aspect-[1.55] w-[82%]" success={found}>
          {cam.ready && !found && (
            <span className="absolute inset-x-6 top-1/2 h-[2px] -translate-y-1/2 animate-pulse rounded-full bg-brand shadow-[0_0_12px_rgb(var(--c-ruby))]" />
          )}
        </Viewfinder>
      }
      bottom={
        <p className="mx-auto w-fit rounded-[10px] bg-black/45 px-4 py-2 text-center text-sm font-medium">
          {found ? 'Erkannt!' : cam.ready ? 'Barcode in den Rahmen halten' : 'Kamera startet…'}
        </p>
      }
    />
  )
}
