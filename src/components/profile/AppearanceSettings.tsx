import { useState, type ReactNode } from 'react'
import { ChevronRight } from 'lucide-react'
import { MyBuddy } from '../buddy/MyBuddy'
import { WardrobePart, type LookPart } from '../buddy/Wardrobe'
import { useBuddy, useBuddyLevel, useLookPrefs } from '../buddy/useBuddy'
import { useAchievements } from '../../hooks/useAchievements'
import { useUserPrefs } from '../../hooks/usePrefsSync'
import { ACCENTS, SKINS, getAccentId } from '../../lib/cosmetics'
import { useTheme } from '../../lib/theme'
import { isNative } from '../../lib/native'
import { UNLOCKS, titleLabel } from '../../lib/unlocks'
import { PremiumSheet } from '../ui/PremiumSheet'
import { Label } from '../ui/f2'
import { InfoTip } from '../ui/InfoTip'
import { Toggle } from './ui'
import { enter } from '../home/motion'

const PARTS: { part: LookPart; label: string }[] = [
  { part: 'skin', label: 'Figur' },
  { part: 'variant', label: 'Farbvariante' },
  { part: 'accessory', label: 'Accessoire' },
  { part: 'background', label: 'Hintergrund' },
  { part: 'frame', label: 'Rahmen' },
  { part: 'title', label: 'Titel' },
]

const unlockLabel = (kind: string, id: string | undefined, none: string) =>
  !id || id === 'none' || id === 'normal' ? none : (UNLOCKS.find((u) => u.kind === kind && u.id === id)?.label ?? id)

const MODE_LABEL = { system: 'wie das Handy', light: 'Hell', dark: 'Dunkel' } as const

/**
 * Profil → Aussehen: App-Farbe und Buddy an einem Ort (statt Umweg über „Erfolge“).
 * Oben die Hauptkarte als Vorschau (Buddy, Farbe, Modus); `children` (Hell/Dunkel) steht direkt darunter.
 */
export function AppearanceSettings({ children }: { children?: ReactNode }) {
  const { mode } = useTheme()
  const buddy = useBuddy()
  const level = useBuddyLevel()
  const look = useLookPrefs()
  const { earned } = useAchievements()
  const { prefs, save } = useUserPrefs()
  const [open, setOpen] = useState<LookPart | null>(null)
  const [, rerender] = useState(0)
  const ctx = { level: level.level, prestige: level.prestige, achievements: earned }

  const value: Record<LookPart, string> = {
    skin: SKINS.find((s) => s.id === look.skin)?.label ?? 'Klassik',
    variant: unlockLabel('variant', look.variant, 'Normal'),
    accessory: unlockLabel('accessory', look.accessory, 'Ohne'),
    background: unlockLabel('background', look.background, 'Ohne'),
    frame: unlockLabel('frame', look.frame, 'Ohne'),
    title: look.title && look.title !== 'none' ? titleLabel(look.title) : 'Kein Titel',
    accent: '',
    theme: '',
  }

  const accent = ACCENTS.find((a) => a.id === getAccentId()) ?? ACCENTS[0]

  return (
    <>
      <section
        className="hero flex items-center gap-4 bg-cocoa p-5 text-bg dark:bg-sand-light dark:text-cocoa"
        style={enter(1)}
      >
        <MyBuddy size={92} mood="happy" className="-my-2 shrink-0" />
        <div className="min-w-0 flex-1">
          <p className="text-[13px] font-medium text-bg/60 dark:text-cocoa-light">Dein Look</p>
          <p className="mt-0.5 flex items-center gap-2 text-[26px] font-bold leading-tight tracking-[-0.035em]">
            <span className="h-4 w-4 shrink-0 rounded-full bg-brand" aria-hidden />
            <span className="truncate">{accent.label}</span>
          </p>
          <p className="mt-1 truncate text-[13px] text-bg/60 dark:text-cocoa-light">
            {value.skin} · {MODE_LABEL[mode]}
          </p>
        </div>
      </section>

      {children}

      <section className="space-y-2" style={enter(3)}>
        <Label className="px-1">App-Farbe</Label>
        <WardrobePart part="accent" ctx={ctx} stage={buddy.stage} onChange={() => rerender((n) => n + 1)} />
        {isNative() && (
          <div className="flex min-h-[3.5rem] items-center gap-3 rounded-[24px] bg-cream px-4 py-2.5">
            <InfoTip
              className="min-w-0 flex-1 text-[15px] text-cocoa"
              info="Wechselt, sobald du die App verlässt. Manche Launcher brauchen ein paar Sekunden, Verknüpfungen und Widgets laden kurz neu."
            >
              <span className="font-semibold">App-Icon in App-Farbe</span>
            </InfoTip>
            <Toggle
              label="App-Icon in App-Farbe"
              checked={prefs.iconFollowsAccent}
              onChange={(v) => void save({ iconFollowsAccent: v })}
            />
          </div>
        )}
      </section>

      <section className="space-y-2" style={enter(4)}>
        <Label className="px-1">Dein Buddy</Label>
        <div className="overflow-hidden rounded-[24px] bg-cream">
          <div className="divide-y divide-sand-dark/40">
            {PARTS.map((p) => (
              <button
                key={p.part}
                onClick={() => setOpen(p.part)}
                className="flex min-h-[52px] w-full items-center gap-3 px-4 py-3 text-left transition-colors active:bg-sand/60"
              >
                <span className="flex-1 text-[15px] font-semibold">{p.label}</span>
                <span className="max-w-[45%] truncate text-[15px] text-cocoa-light">{value[p.part]}</span>
                <ChevronRight size={16} className="shrink-0 text-cocoa-muted" />
              </button>
            ))}
          </div>
        </div>
        <p className="px-1 text-xs text-cocoa-muted">Mehr schaltest du mit Levels frei.</p>
      </section>

      {open && (
        <PremiumSheet
          title={PARTS.find((p) => p.part === open)?.label ?? ''}
          subtitle="Tippen zum Anziehen"
          onClose={() => setOpen(null)}
          footer={
            <button className="btn-primary h-[52px] w-full text-base" onClick={() => setOpen(null)}>
              Fertig
            </button>
          }
        >
          <div className="flex justify-center pt-1">
            <MyBuddy size={104} mood="happy" />
          </div>
          <div className="card">
            <WardrobePart part={open} ctx={ctx} stage={buddy.stage} onChange={() => rerender((n) => n + 1)} />
          </div>
        </PremiumSheet>
      )}
    </>
  )
}
