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
  /** Foto-Erfassung öffnen (Kamera oder Galerie) */
  onPhoto: () => void
  onDescribe: () => void
  onSuggest: () => void
  onScan: () => void
  onSearch: () => void
  onMore: () => void
  style?: CSSProperties
}) {
  if (!aiOn) {
    return (
      <div className="flex items-start gap-2" style={style}>
        <Wide icon={<ScanBarcode size={20} />} label="Scannen" onClick={onScan} />
        <Round icon={<Search size={20} />} label="Suchen" onClick={onSearch} />
        <Round icon={<Plus size={20} strokeWidth={2.25} />} label="Mehr" onClick={onMore} />
      </div>
    )
  }
  return (
    <div className="flex items-start gap-2" style={style}>
      {/* Öffnet „Foto“ mit Kamera oder Galerie */}
      <Wide
        icon={locked ? <Lock size={16} /> : <Camera size={20} />}
        label="Foto"
        onClick={() => (locked ? onLocked?.() : onPhoto())}
      />
      <Round icon={<MessageSquare size={19} />} label="Text" onClick={onDescribe} ai locked={locked} />
      <Round icon={<UtensilsCrossed size={19} />} label="Ideen" onClick={onSuggest} ai locked={locked} />
      <Round icon={<Search size={19} />} label="Suchen" onClick={onSearch} />
      <Round icon={<Plus size={20} strokeWidth={2.25} />} label="Mehr" onClick={onMore} />
    </div>
  )
}

/** Hauptweg zum Eintragen: breite Kapsel in der Akzentfarbe. */
function Wide({ icon, label, onClick }: { icon: ReactNode; label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="press flex h-[52px] min-w-0 flex-1 items-center justify-center gap-2 rounded-full bg-brand text-[15px] font-semibold text-on-brand"
    >
      {icon}
      {label}
    </button>
  )
}

/** Weitere Wege: runde Knöpfe mit kleiner Beschriftung. Funkeln = KI, Schloss = Buddy Plus. */
function Round({
  icon,
  label,
  onClick,
  ai = false,
  locked = false,
}: {
  icon: ReactNode
  label: string
  onClick: () => void
  ai?: boolean
  locked?: boolean
}) {
  const Mark = locked ? Lock : Sparkles
  return (
    <button
      type="button"
      onClick={onClick}
      className="press flex w-[52px] shrink-0 flex-col items-center gap-1 text-[11px] font-semibold text-cocoa-light"
      aria-label={ai ? `${label} (${locked ? 'Buddy Plus' : 'KI'})` : label}
    >
      <span className="relative grid h-[52px] w-[52px] place-items-center rounded-full bg-cream text-cocoa">
        {icon}
        {ai && <Mark size={10} aria-hidden className="absolute right-2 top-2 text-cocoa-muted" />}
      </span>
      {label}
    </button>
  )
}
