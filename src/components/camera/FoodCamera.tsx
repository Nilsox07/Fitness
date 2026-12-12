import { useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Camera, Image as ImageIcon, RotateCcw, Sparkles } from 'lucide-react'
import { useBackClose } from '../../lib/backStack'
import { MicButton } from '../MicButton'
import { haptic } from '../../lib/native'
import { fileToDataUrl } from '../../lib/image'
import { CameraShell, Viewfinder } from './CameraShell'
import { grabFrame, useCamera } from './useCamera'

/** Schnell-Bausteine für den Hinweis nach dem Foto (ein Tipp hängt sie an den Text an) */
const QUICK_HINTS = ['Halbe Portion', 'Große Portion', 'Mit Öl gebraten', 'Ohne Soße', 'Zuckerfrei']

/**
 * Eigene Kamera für Essensfotos: Sucher für den Teller, Auslöser und Galerie. Nach dem Foto kommt ein
 * kurzer Schritt mit Vorschau, in dem man noch etwas dazuschreiben (oder sagen) kann – z. B. „mit Öl
 * gebraten, halbe Portion“ – bevor Buddy analysiert. Neu aufnehmen geht dort auch.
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
  const [shot, setShot] = useState<string | null>(null)
  const [hint, setHint] = useState('')
  const [err, setErr] = useState<string | null>(null)
  useBackClose(onClose)
  // Im Vorschau-Schritt führt „Zurück“ zur Kamera (neu aufnehmen) statt alles zu schließen
  useBackClose(() => setShot(null), !!shot)

  const send = (dataUrl: string) => setShot(dataUrl)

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
    <>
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
            <p className="mx-auto w-fit rounded-[10px] bg-black/45 px-4 py-2 text-center text-sm font-medium">
              {err ?? (cam.ready ? 'Teller von oben, gut ausgeleuchtet' : 'Kamera startet…')}
            </p>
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
              <span aria-hidden />
            </div>
          </div>
        }
      />
      {shot && (
        <PhotoReview
          photo={shot}
          hint={hint}
          onHint={setHint}
          onRetake={() => setShot(null)}
          onAnalyze={() => onCapture(shot, hint.trim() || undefined)}
        />
      )}
    </>
  )
}

/** Nach dem Foto: Vorschau + optionaler Hinweis (tippen, diktieren oder Baustein antippen), dann analysieren. */
function PhotoReview({
  photo,
  hint,
  onHint,
  onRetake,
  onAnalyze,
}: {
  photo: string
  hint: string
  onHint: (v: string) => void
  onRetake: () => void
  onAnalyze: () => void
}) {
  // Mitten im Satz klein weiter („mit Öl gebraten, halbe Portion“)
  const add = (t: string) =>
    onHint(hint.trim() ? `${hint.trim().replace(/[,.]$/, '')}, ${t[0].toLowerCase()}${t.slice(1)}` : t)
  return createPortal(
    <div className="anim-fade fixed inset-0 z-[71] flex flex-col bg-black" role="dialog" aria-label="Foto prüfen">
      <div className="relative min-h-0 flex-1">
        <img src={photo} alt="Dein Foto" className="absolute inset-0 h-full w-full object-cover" />
        <button
          type="button"
          onClick={onRetake}
          className="absolute left-4 flex h-11 items-center gap-2 rounded-full bg-black/55 px-4 text-sm font-semibold text-white transition active:scale-95"
          style={{ top: 'calc(env(safe-area-inset-top) + 12px)' }}
        >
          <RotateCcw size={16} /> Neu aufnehmen
        </button>
      </div>
      <div
        className="anim-sheet relative z-10 -mt-7 space-y-3 rounded-t-[28px] bg-bg px-4 pt-5 text-cocoa"
        style={{ paddingBottom: 'calc(env(safe-area-inset-bottom) + 16px)' }}
      >
        <div className="px-1">
          <h2 className="text-[20px] font-bold tracking-[-0.02em]">Noch was dazu?</h2>
          <p className="text-sm text-cocoa-light">Hilft Buddy beim Schätzen – kannst du auch weglassen.</p>
        </div>
        <div className="card flex items-end gap-2 p-3">
          <textarea
            className="min-h-[52px] flex-1 resize-none bg-transparent px-1 py-1.5 text-[16px] leading-snug outline-none placeholder:text-cocoa-muted"
            rows={2}
            enterKeyHint="done"
            placeholder="z. B. mit Olivenöl gebraten, ca. 200 g Reis"
            value={hint}
            onChange={(e) => onHint(e.target.value)}
            aria-label="Hinweis zum Essen"
          />
          <MicButton variant="round" prompt="Was ist auf dem Teller?" onResult={(t) => add(t)} />
        </div>
        <div className="-mx-4 flex gap-2 overflow-x-auto px-4 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {QUICK_HINTS.map((q) => (
            <button
              key={q}
              type="button"
              onClick={() => add(q)}
              className="press h-10 shrink-0 rounded-[12px] bg-cream px-3.5 text-[14px] font-semibold text-cocoa"
            >
              {q}
            </button>
          ))}
        </div>
        <button type="button" onClick={onAnalyze} className="btn-primary h-[54px] w-full gap-2 text-base">
          <Sparkles size={18} /> Analysieren
        </button>
      </div>
    </div>,
    document.body,
  )
}
