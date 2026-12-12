import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Download, Loader2, Share2 } from 'lucide-react'
import { PremiumSheet } from '../ui/PremiumSheet'
import { MyBuddy } from '../buddy/MyBuddy'
import type { BuddyMood } from '../../lib/buddyMood'
import { shareFilename, type ShareCard, type ShareFormat, type ShareTheme } from '../../lib/shareCard'
import { renderShareCard, svgToImage } from '../../lib/shareRender'
import { saveImage, saveOutcomeText, shareFile, shareOutcomeText } from '../../lib/shareFile'
import { track } from '../../lib/track'

const KEY = 'share_look'

interface Look {
  format: ShareFormat
  theme: ShareTheme
}

function loadLook(): Look {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<Look>
    return {
      format: v.format === 'square' ? 'square' : 'story',
      theme: v.theme === 'light' ? 'light' : 'dark',
    }
  } catch {
    return { format: 'story', theme: 'dark' }
  }
}

/** Umschalter wie `ViewSwitch`: Schiene als abgerundetes Rechteck, aktiver Teil schwarz. */
function Switch<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string
  value: T
  options: { id: T; label: string }[]
  onChange: (v: T) => void
}) {
  return (
    <div role="radiogroup" aria-label={label} className="grid grid-cols-2 gap-1 rounded-[14px] bg-cream p-1">
      {options.map((o) => (
        <button
          key={o.id}
          type="button"
          role="radio"
          aria-checked={value === o.id}
          onClick={() => onChange(o.id)}
          className={`h-10 rounded-[10px] text-sm font-semibold transition-colors duration-200 ${
            value === o.id ? 'bg-cocoa text-bg' : 'text-cocoa-light'
          }`}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}

/**
 * Teilen-Sheet für alle Bilder der App: große Vorschau, Story/Quadrat und Dunkel/Hell,
 * „Teilen“ als Kapsel, darunter „Bild speichern“. Das Bild zeichnet `renderShareCard` aus einer `ShareCard`.
 * `controls` = eigene Auswahl über der Vorschau (z. B. Monat).
 */
export function ShareImageSheet({
  title = 'Teilen',
  subtitle,
  card,
  filename,
  mood = 'proud',
  controls,
  kind = 'image',
  onClose,
}: {
  title?: string
  subtitle?: string
  /** Bitte stabil halten (useMemo) – jede neue Karte zeichnet das Bild neu. */
  card: ShareCard
  /** ohne Endung, z. B. „training-2026-12-12“ */
  filename: string
  mood?: BuddyMood
  controls?: ReactNode
  /** für die Nutzungs-Statistik, z. B. „training“ */
  kind?: string
  onClose: () => void
}) {
  const [look, setLook] = useState<Look>(loadLook)
  const [preview, setPreview] = useState<{ url: string; blob: Blob } | null>(null)
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<string | null>(null)
  const buddyRef = useRef<HTMLDivElement>(null)
  const name = shareFilename(filename, look.format)

  useEffect(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify(look))
    } catch {
      /* ignore */
    }
    let alive = true
    let url = ''
    setPreview(null)
    setMsg(null)
    const t = setTimeout(async () => {
      try {
        const svg = card.buddy ? (buddyRef.current?.querySelector('svg') ?? null) : null
        const img = svg ? await svgToImage(svg) : null
        const blob = await renderShareCard(card, { format: look.format, theme: look.theme, buddy: img })
        if (!alive) return
        url = URL.createObjectURL(blob)
        setPreview({ url, blob })
      } catch {
        if (alive) setMsg('Das Bild ging gerade nicht. Versuch es bitte nochmal.')
      }
    }, 60)
    return () => {
      alive = false
      clearTimeout(t)
      if (url) URL.revokeObjectURL(url)
    }
  }, [look, card])

  async function share() {
    if (!preview) return
    setBusy(true)
    setMsg(null)
    try {
      const r = await shareFile(preview.blob, name, { title: card.title })
      if (r === 'shared') track('share', { kind, format: look.format, theme: look.theme })
      setMsg(shareOutcomeText(r))
    } finally {
      setBusy(false)
    }
  }

  async function save() {
    if (!preview) return
    setBusy(true)
    setMsg(null)
    try {
      const r = await saveImage(preview.blob, name.replace(/\.png$/, `-${Date.now()}.png`))
      if (r !== 'failed') track('share', { kind, format: look.format, theme: look.theme, saved: true })
      setMsg(saveOutcomeText(r))
    } finally {
      setBusy(false)
    }
  }

  const story = look.format === 'story'
  // Vorschau so groß wie möglich, Umschalter und Knöpfe bleiben ohne Scrollen sichtbar
  const size = controls ? 'min(46dvh, 440px)' : 'min(52dvh, 480px)'

  return (
    <PremiumSheet
      title={title}
      subtitle={subtitle}
      onClose={onClose}
      z="z-[70]"
      bodyClassName="space-y-3"
      footer={
        <>
          <button className="btn-primary h-[52px] w-full gap-2 text-base" onClick={share} disabled={!preview || busy}>
            {busy ? <Loader2 size={18} className="animate-spin" /> : <Share2 size={18} />} Teilen
          </button>
          <button className="btn h-12 w-full gap-2 bg-cream text-cocoa" onClick={save} disabled={!preview || busy}>
            <Download size={18} className="text-cocoa-light" /> Bild speichern
          </button>
        </>
      }
    >
      {/* unsichtbarer Buddy als Vorlage für das Bild */}
      {card.buddy && (
        <div ref={buddyRef} className="pointer-events-none fixed -left-[9999px] top-0" aria-hidden>
          <MyBuddy size={420} mood={mood} animate={false} />
        </div>
      )}

      {controls}

      {/* Vorschau in einer Karte – so hebt sich auch das dunkle Bild im Dunkelmodus ab */}
      <div className="card p-3">
        <div
          className="relative mx-auto overflow-hidden rounded-[16px] bg-sand"
          style={
            story ? { aspectRatio: '9 / 16', height: size } : { aspectRatio: '1 / 1', width: `min(100%, ${size})` }
          }
        >
          {preview ? (
            <img
              src={preview.url}
              alt={`Vorschau: ${card.title}`}
              className="anim-fade absolute inset-0 h-full w-full object-cover"
            />
          ) : (
            <Loader2 className="absolute left-1/2 top-1/2 -ml-3 -mt-3 animate-spin text-cocoa-muted" />
          )}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <Switch
          label="Format"
          value={look.format}
          options={[
            { id: 'story', label: 'Story' },
            { id: 'square', label: 'Quadrat' },
          ]}
          onChange={(format) => setLook((l) => ({ ...l, format }))}
        />
        <Switch
          label="Farbe"
          value={look.theme}
          options={[
            { id: 'dark', label: 'Dunkel' },
            { id: 'light', label: 'Hell' },
          ]}
          onChange={(theme) => setLook((l) => ({ ...l, theme }))}
        />
      </div>

      {msg && (
        <p role="status" className="text-center text-xs text-cocoa-light">
          {msg}
        </p>
      )}
    </PremiumSheet>
  )
}
