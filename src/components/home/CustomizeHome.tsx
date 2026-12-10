import { useState } from 'react'
import { SlidersHorizontal } from 'lucide-react'
import { PremiumSheet } from '../ui/PremiumSheet'
import { HOME_CARDS, useHomeCards } from '../../lib/homeCards'
import { usePrefs } from '../../lib/prefs'

/** Unauffälliger Knopf am Ende der Startseite + Sheet mit Schaltern für Zusatz-Karten. */
export function CustomizeHome({ area }: { area: 'food' | 'training' }) {
  const [open, setOpen] = useState(false)
  const [cards, setCard] = useHomeCards()
  const { showNutrition } = usePrefs()
  // Ohne Ernährungs-Modul keine Ernährungs-Karten anbieten
  const list = HOME_CARDS[area].filter((c) => showNutrition || !c.needsNutrition)
  return (
    <>
      <button
        className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-sand text-cocoa transition active:scale-90"
        onClick={() => setOpen(true)}
        aria-label="Seite anpassen"
        title="Seite anpassen"
      >
        <SlidersHorizontal size={17} />
      </button>
      {open && (
        <PremiumSheet
          title="Seite anpassen"
          subtitle="Zusätzliche Karten ein- oder ausblenden"
          leading={
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-brand/10 text-brand">
              <SlidersHorizontal size={18} />
            </span>
          }
          onClose={() => setOpen(false)}
          bodyClassName="space-y-2"
        >
          {list.map((c) => {
            const on = !!cards[c.id]
            return (
              <button
                key={c.id}
                role="switch"
                aria-checked={on}
                onClick={() => setCard(c.id, !on)}
                className="flex w-full items-center gap-3 rounded-2xl bg-cream p-3.5 text-left"
              >
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-semibold text-cocoa">{c.label}</span>
                  <span className="block text-xs text-cocoa-light">{c.hint}</span>
                </span>
                <span
                  className={`relative h-7 w-12 shrink-0 rounded-full transition-colors duration-200 ${on ? 'bg-brand' : 'bg-sand-dark'}`}
                >
                  <span
                    className={`absolute top-0.5 h-6 w-6 rounded-full bg-white shadow transition-transform duration-200 ${
                      on ? 'translate-x-[22px]' : 'translate-x-0.5'
                    }`}
                  />
                </span>
              </button>
            )
          })}
        </PremiumSheet>
      )}
    </>
  )
}
