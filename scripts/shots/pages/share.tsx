// Teilen-Sheet und Teilen-Bilder (Training, Monats-Rückblick, Level).
// ?p=share&card=training|month|level|training-sheet|host[&accent=lime] öffnet das Sheet (host = über openShareImage);
// window.__shareImage(card, format, theme) liefert das Bild als data-URL (zum Speichern per Playwright);
// theme 'clear' = durchsichtiges Bild zum Drüberlegen.
import { useMemo, useRef } from 'react'
import { show } from '../shell'
import { ShareSheet } from '../../../src/components/share/ShareSheet'
import { ShareImageSheet } from '../../../src/components/share/ShareImageSheet'
import { ShareHost, openShareImage } from '../../../src/components/share/ShareHost'
import { MyBuddy } from '../../../src/components/buddy/MyBuddy'
import { applyAccent } from '../../../src/lib/cosmetics'
import { localDate, shiftDate } from '../../../src/lib/day'
import {
  levelCard,
  monthCard,
  monthDays,
  weekShape,
  workoutCard,
  workoutShare,
  type ShareCard,
  type ShareFormat,
  type ShareLook,
} from '../../../src/lib/shareCard'
import { renderShareCard, renderShareSticker, svgToImage } from '../../../src/lib/shareRender'

const q = new URLSearchParams(location.search)
applyAccent(q.get('accent') ?? 'ruby')
const which = q.get('card') ?? 'training'

const today = localDate()
const trained = [0, -2, -4, -7, -9, -11].map((d) => shiftDate(today, d))
const content = workoutShare({
  title: 'Pull',
  date: new Date(today + 'T12:00:00'),
  volumeKg: 6480,
  sets: 16,
  exercises: 5,
  minutes: 52,
  weekStreak: 8,
  record: q.get('record') === '0' ? null : 'Klimmzug',
})
// Vormonat (voller Monat)
const prev = new Date(Number(today.slice(0, 4)), Number(today.slice(5, 7)) - 2, 15)
const month = localDate(prev).slice(0, 7)
const cards: Record<string, ShareCard> = {
  training: workoutCard(content, weekShape(today, trained)),
  month: monthCard(
    {
      monthName: prev.toLocaleDateString('de-DE', { month: 'long', year: 'numeric' }),
      sessions: 13,
      volume: 48250,
      prs: 4,
      weekStreak: 8,
      topExercise: 'Bankdrücken',
      loggedDays: 21,
      proteinDays: 14,
      weightChange: -1.4,
      days: monthDays(
        month,
        [2, 4, 6, 9, 11, 13, 16, 17, 19, 20, 23, 25, 27].map((d) => `${month}-${String(d).padStart(2, '0')}`),
        today,
      ),
    },
    q.get('nutrition') !== '0',
  ),
  level: levelCard({ level: 12, sessions: 48, xp: 7340, rank: 'Eisen-Athlet' }),
}

function Page() {
  const ref = useRef<HTMLDivElement>(null)
  const card = useMemo(() => cards[which] ?? cards.training, [])
  ;(window as unknown as { __shareImage: unknown }).__shareImage = async (
    name: string,
    format: ShareFormat,
    theme: ShareLook,
  ) => {
    const svg = ref.current?.querySelector('svg') ?? null
    const img = svg ? await svgToImage(svg) : null
    const blob =
      theme === 'clear'
        ? await renderShareSticker(cards[name], { buddy: img })
        : await renderShareCard(cards[name], { format, theme, buddy: img })
    return await new Promise<string>((res) => {
      const r = new FileReader()
      r.onload = () => res(String(r.result))
      r.readAsDataURL(blob)
    })
  }
  return (
    <>
      <div ref={ref} className="pointer-events-none fixed -left-[9999px] top-0" aria-hidden>
        <MyBuddy size={420} mood="proud" animate={false} />
      </div>
      {q.get('sheet') === '0' ? null : which === 'host' ? (
        <ShareHost />
      ) : which === 'training-sheet' ? (
        <ShareSheet content={content} filename={`training-${today}`} onClose={() => {}} />
      ) : (
        <ShareImageSheet
          title={which === 'month' ? 'Monats-Rückblick' : which === 'level' ? 'Level teilen' : 'Training teilen'}
          card={card}
          filename={which}
          onClose={() => {}}
        />
      )}
    </>
  )
}

show(<Page />, (c) =>
  c.setQueryData(
    ['sets', 'all'],
    trained.map((date, i) => ({
      id: `s${i}`,
      workout_id: `w${i}`,
      exercise_id: 'e1',
      set_number: 1,
      reps: 8,
      weight: 60,
      set_type: 'normal',
      date,
      created_at: `${date}T10:00:00Z`,
    })),
  ),
)
if (which === 'host')
  setTimeout(
    () => openShareImage({ title: 'Level teilen', card: cards.level, filename: 'level-12', kind: 'level' }),
    300,
  )
