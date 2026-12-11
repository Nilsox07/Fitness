import { X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { BrowserMultiFormatReader } from '@zxing/browser'
import { BarcodeFormat, DecodeHintType } from '@zxing/library'
import { useBackClose } from '../lib/backStack'

interface Props {
  onDetected: (code: string) => void
  onClose: () => void
}

/** Vollbild-Kamera, die 1D-Barcodes (EAN/UPC) erkennt. */
export function BarcodeScanner({ onDetected, onClose }: Props) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const cb = useRef(onDetected)
  cb.current = onDetected
  const [error, setError] = useState<string | null>(null)
  useBackClose(onClose)

  useEffect(() => {
    const hints = new Map()
    hints.set(DecodeHintType.POSSIBLE_FORMATS, [
      BarcodeFormat.EAN_13,
      BarcodeFormat.EAN_8,
      BarcodeFormat.UPC_A,
      BarcodeFormat.UPC_E,
    ])
    const reader = new BrowserMultiFormatReader(hints)
    let controls: { stop: () => void } | undefined
    let cancelled = false

    reader
      .decodeFromVideoDevice(undefined, videoRef.current!, (result, _err, c) => {
        if (c && !controls) controls = c
        if (result) {
          controls?.stop()
          cb.current(result.getText())
        }
      })
      .then((c) => {
        controls = c
        if (cancelled) c.stop()
      })
      .catch((e) => setError('Kamera nicht verfügbar: ' + (e?.message ?? String(e))))

    return () => {
      cancelled = true
      controls?.stop()
    }
  }, [])

  return (
    <div className="anim-fade fixed inset-0 z-40 flex flex-col bg-black px-4 pb-[calc(1rem+env(safe-area-inset-bottom))] pt-[calc(0.75rem+env(safe-area-inset-top))] text-white">
      <div className="flex items-center justify-between gap-3">
        <p className="text-[17px] font-bold">Barcode scannen</p>
        <button
          className="grid h-11 w-11 place-items-center rounded-full bg-white/15 transition active:scale-90"
          onClick={onClose}
          aria-label="Schließen"
        >
          <X size={20} strokeWidth={2.5} />
        </button>
      </div>
      <div className="flex flex-1 items-center justify-center">
        {error ? (
          <p className="px-6 text-center text-sm text-white/80">{error}</p>
        ) : (
          <div className="w-full">
            <div className="relative overflow-hidden rounded-[24px]">
              <video ref={videoRef} className="block w-full" autoPlay muted playsInline />
              <span
                aria-hidden
                className="pointer-events-none absolute inset-x-[12%] top-1/2 h-[38%] -translate-y-1/2 rounded-2xl border-2 border-white/80"
              />
            </div>
            <p className="mt-4 text-center text-sm text-white/70">Barcode in den Rahmen halten</p>
          </div>
        )}
      </div>
    </div>
  )
}
