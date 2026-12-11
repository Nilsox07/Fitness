import { useEffect, useState } from 'react'
import { Check } from 'lucide-react'
import { MyBuddy } from './buddy/MyBuddy'
import { PremiumSheet, SheetHero } from './ui/PremiumSheet'
import { APP_VERSION, RELEASES, lastSeenVersion, markSeen, shouldShowWhatsNew } from '../lib/whatsnew'
import { useUserPrefs } from '../hooks/usePrefsSync'

/** Zeigt beim ersten Öffnen nach einem Update die neuen Features. */
export function WhatsNew() {
  const { prefs, ready, source, save } = useUserPrefs()
  const [closed, setClosed] = useState(false)
  const local = lastSeenVersion()
  // Neue Nutzer sehen erst das Intro; frisches Gerät oder schon woanders gesehen → nur still merken
  const loaded = ready && source !== null
  const open = loaded && !closed && shouldShowWhatsNew({ onboarded: prefs.onboarded, local, remote: prefs.seenVersion })
  useEffect(() => {
    if (!loaded || !prefs.onboarded || open) return
    if (local !== APP_VERSION) markSeen()
    if (prefs.seenVersion !== APP_VERSION) void save({ seenVersion: APP_VERSION })
  }, [loaded, open, local, prefs.onboarded, prefs.seenVersion, save])

  if (!open) return null
  const release = RELEASES.find((r) => r.version === APP_VERSION) ?? RELEASES[0]
  if (!release) return null

  function close() {
    markSeen()
    void save({ seenVersion: APP_VERSION })
    setClosed(true)
  }

  return (
    <PremiumSheet
      title={release.title}
      onClose={close}
      hero={
        <SheetHero
          art={<MyBuddy size={88} mood="cheer" />}
          title={release.title}
          subtitle={`Version ${release.version} · das ist neu`}
        />
      }
      footer={
        <button className="btn-primary h-[52px] w-full text-base" onClick={close}>
          Los geht's
        </button>
      }
    >
      {release.groups.map((g, gi) => (
        <section key={g.title} className="anim-rise space-y-2" style={{ animationDelay: `${120 + gi * 80}ms` }}>
          <h3 className="px-1 text-[12px] font-semibold uppercase tracking-[0.06em] text-cocoa-muted">{g.title}</h3>
          <ul className="divide-y divide-sand-dark/40 overflow-hidden rounded-[24px] bg-cream">
            {g.items.map((it, i) => (
              <li key={i} className="flex gap-3 px-4 py-3.5 text-[15px] leading-snug text-cocoa">
                <Check size={16} strokeWidth={3} className="mt-0.5 shrink-0 text-brand" />
                <span className="min-w-0">{it}</span>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </PremiumSheet>
  )
}
