import type { CSSProperties, ReactNode } from 'react'
import { Camera, Lock, MessageSquare, Plus, ScanBarcode, Search, Sparkles, UtensilsCrossed } from 'lucide-react'

/**
 * Schnellerfassung in einer Reihe. Mit KI: Foto · Beschreiben · Was essen? · Suchen · Mehr
 * (Barcode steckt in „Suchen“ und „Mehr“). Ohne KI: Scannen · Suchen · Mehr.
 * Ohne Buddy Plus (`locked`) bleiben die KI-Kacheln sichtbar, mit Schloss; Tippen ruft `onLocked`.
 */
export function QuickAddBar({
  aiOn,
  locked = false,
  onLocked,
  onPhoto,
  onDescribe,
  onSuggest,
  onScan,
  onSearch,
  onMore,
  style,
}: {
  aiOn: boolean
  /** KI da, aber kein Buddy Plus */
  locked?: boolean
  onLocked?: () => void
  /** Foto-Datei gewählt/aufgenommen */
  onPhoto: (file: File | undefined) => void
  onDescribe: () => void
  onSuggest: () => void
  onScan: () => void
  onSearch: () => void
  onMore: () => void
  style?: CSSProperties
}) {
  // Ein klarer Einstieg für alle Wege (Suchen, Barcode, Foto, von Hand); darunter die Abkürzungen
  const main = (
    <button
      type="button"
      onClick={onMore}
      className="btn-primary w-full justify-start gap-3 rounded-[20px] px-4 py-3.5 text-left"
    >
      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-[12px] bg-white/20">
        <Plus size={20} strokeWidth={2.6} />
      </span>
      <span className="min-w-0">
        <span className="block text-[16px] font-extrabold leading-tight">Essen eintragen</span>
        <span className="block truncate text-xs font-medium opacity-85">Suchen, Scannen, Foto oder von Hand</span>
      </span>
    </button>
  )
  if (!aiOn) {
    return (
      <div className="space-y-2" style={style}>
        {main}
        <div className="grid grid-cols-2 gap-2">
          <Tile icon={<ScanBarcode size={22} />} label="Scannen" onClick={onScan} />
          <Tile icon={<Search size={22} />} label="Suchen" onClick={onSearch} />
        </div>
      </div>
    )
  }
  return (
    <div className="space-y-2" style={style}>
      {main}
      <div className="grid grid-cols-4 gap-1.5">
        {/* <label> öffnet direkt Kamera/Galerie — ohne Zwischen-Sheet */}
        <label
          className={`${tile} glass relative cursor-pointer text-cocoa`}
          onClick={(e) => {
            if (!locked) return
            e.preventDefault()
            onLocked?.()
          }}
        >
          <AiMark locked={locked} />
          <Camera size={21} />
          <span>Foto</span>
          <input
            type="file"
            accept="image/*"
            capture="environment"
            className="hidden"
            onChange={(e) => {
              onPhoto(e.target.files?.[0])
              e.target.value = ''
            }}
          />
        </label>
        <Tile icon={<MessageSquare size={21} />} label="Text" onClick={onDescribe} ai locked={locked} />
        <Tile icon={<UtensilsCrossed size={21} />} label="Ideen" onClick={onSuggest} ai locked={locked} />
        <Tile icon={<Search size={21} />} label="Suchen" onClick={onSearch} />
      </div>
    </div>
  )
}

const tile =
  'flex h-[4.5rem] min-w-0 flex-col items-center justify-center gap-1 rounded-2xl px-0.5 text-[11px] font-semibold leading-tight transition active:scale-95'

/** Kleines Funkeln oben rechts = nutzt die KI; Schloss = nur mit Buddy Plus. */
function AiMark({ primary = false, locked = false }: { primary?: boolean; locked?: boolean }) {
  const Icon = locked ? Lock : Sparkles
  return (
    <Icon
      size={11}
      aria-hidden
      className={`absolute right-1.5 top-1.5 ${primary ? 'text-on-brand/70' : 'text-brand/60'}`}
    />
  )
}

function Tile({
  icon,
  label,
  onClick,
  primary = false,
  ai = false,
  locked = false,
}: {
  icon: ReactNode
  label: string
  onClick: () => void
  primary?: boolean
  ai?: boolean
  locked?: boolean
}) {
  return (
    <button
      className={`${tile} relative ${primary ? 'bg-brand text-on-brand' : 'bg-cream text-cocoa hover:bg-sand-light'}`}
      onClick={onClick}
      aria-label={ai ? `${label} (${locked ? 'Buddy Plus' : 'KI'})` : undefined}
    >
      {ai && <AiMark locked={locked} />}
      <span className={primary ? '' : 'text-brand'}>{icon}</span>
      <span className="max-w-full truncate">{label}</span>
    </button>
  )
}
