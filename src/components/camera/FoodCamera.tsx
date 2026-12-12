import { useRef, useState } from 'react'
import { Camera, Image as ImageIcon, PenLine } from 'lucide-react'
import { useBackClose } from '../../lib/backStack'
import { haptic } from '../../lib/native'
import { fileToDataUrl } from '../../lib/image'
import { CameraShell, Viewfinder } from './CameraShell'
import { grabFrame, useCamera } from './useCamera'

/**
 * Eigene Kamera für Essensfotos: Sucher für den Teller, Auslöser, Galerie und ein optionaler
 * Hinweis („ca. 300 g, mit Reis“). Das Bild geht direkt in die Analyse.
 */
export function FoodCamera({
  onCapture,
  onClose,
}: {
  onCapture: (dataUrl: string, hint?: string) => void
  onClose: () => void
}) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const cam = useCamera(videoRef)
  const [flash, setFlash] = useState(false)
  const [hintOpen, setHintOpen] = useState(false)
  const [hint, setHint] = useState('')
  const [err, setErr] = useState<string | null>(null)
  useBackClose(onClose)

  const send = (dataUrl: string) => onCapture(dataUrl, hint.trim() || undefined)

  function shoot() {
    const v = videoRef.current
    if (!v || !cam.ready) return
    const shot = grabFrame(v)
    if (!shot) return
    setFlash(true)
    void haptic('medium')
    setTimeout(() => send(shot), 180)
  }

  async function fromFile(file: File | undefined) {
    if (!file) return
    try {
      send(await fileToDataUrl(file))
    } catch {
      setErr('Bild konnte nicht gelesen werden')
    }
  }

  const fileInput = (capture: boolean) => (
    <input
      type="file"
      accept="image/*"
      {...(capture ? { capture: 'environment' as const } : {})}
      className="hidden"
      onChange={(e) => {
        void fromFile(e.target.files?.[0])
        e.target.value = ''
      }}
    />
  )

  return (
    <CameraShell
      title="Essen fotografieren"
      videoRef={videoRef}
      ready={cam.ready}
      error={cam.error}
      onRetry={cam.retry}
      onClose={onClose}
      torch={cam.torch}
      onTorch={cam.toggleTorch}
      fallback={
        <>
          <label className="btn h-12 cursor-pointer gap-2 bg-white/15 px-5 text-white">
            <ImageIcon size={16} /> Galerie
            {fileInput(false)}
          </label>
          <label className="btn h-12 cursor-pointer gap-2 bg-white/15 px-5 text-white">
            <Camera size={16} /> System-Kamera
            {fileInput(true)}
          </label>
        </>
      }
      overlay={
        <>
          <Viewfinder className="aspect-square w-[84%]" />
          {flash && <div className="anim-fade pointer-events-none absolute inset-0 bg-white/80" />}
        </>
      }
      bottom={
        <div className="space-y-4">
          {hintOpen ? (
            <input
              className="h-12 w-full rounded-full bg-black/55 px-5 text-[15px] text-white outline-none ring-1 ring-white/25 placeholder:text-white/55 focus:ring-white/60"
              placeholder="Hinweis, z. B. ca. 300 g, mit Reis"
              value={hint}
              autoFocus
              onChange={(e) => setHint(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
            />
          ) : (
            <p className="mx-auto w-fit rounded-[10px] bg-black/45 px-4 py-2 text-center text-sm font-medium">
              {err ?? (cam.ready ? 'Teller von oben, gut ausgeleuchtet' : 'Kamera startet…')}
            </p>
          )}
          <div className="grid grid-cols-[1fr_auto_1fr] items-center">
            <label
              className="grid h-[52px] w-[52px] cursor-pointer place-items-center justify-self-start rounded-full bg-black/45 transition active:scale-90"
              aria-label="Aus Galerie wählen"
            >
              <ImageIcon size={21} />
              {fileInput(false)}
            </label>
            <button
              className="grid h-[78px] w-[78px] place-items-center rounded-full border-[4px] border-white transition active:scale-90 disabled:opacity-50"
              onClick={shoot}
              disabled={!cam.ready}
              aria-label="Foto aufnehmen"
            >
              <span className="h-[62px] w-[62px] rounded-full bg-white" />
            </button>
            <button
              className={`grid h-[52px] w-[52px] place-items-center justify-self-end rounded-full transition active:scale-90 ${
                hintOpen || hint ? 'bg-white text-black' : 'bg-black/45'
              }`}
              onClick={() => setHintOpen((v) => !v)}
              aria-label="Hinweis zum Essen"
              aria-pressed={hintOpen}
            >
              <PenLine size={20} />
            </button>
          </div>
        </div>
      }
    />
  )
}
