import type { CSSProperties } from 'react'
import { useNavigate } from 'react-router-dom'
import { Activity, Droplet, Plus, Scale, Utensils } from 'lucide-react'
import { usePrefs } from '../../lib/prefs'
import { haptic } from '../../lib/native'
import { useSetWater } from '../../hooks/useWater'
import type { TodaySummary } from '../../hooks/useToday'

/** „Schnell eintragen“ auf Heute: Essen, Wasser, Gewicht, Aktivität mit einem Tipp. */
export function QuickLog({ t, style }: { t: TodaySummary; style?: CSSProperties }) {
  const navigate = useNavigate()
  const { showNutrition } = usePrefs()
  const setWater = useSetWater()
  const items = [
    ...(showNutrition
      ? [
          { label: 'Essen', Icon: Utensils, tone: 'bg-food/15 text-food', run: () => navigate('/nutrition?add=menu') },
          {
            label: 'Wasser',
            Icon: Droplet,
            tone: 'bg-rest/15 text-rest',
            run: () => setWater.mutate({ date: t.day, ml: t.waterMl + 250 }),
          },
        ]
      : []),
    { label: 'Gewicht', Icon: Scale, tone: 'bg-sand text-cocoa', run: () => navigate('/body') },
    { label: 'Aktivität', Icon: Activity, tone: 'bg-brand/10 text-brand', run: () => navigate('/?do=activity') },
  ]
  return (
    <section style={style} aria-label="Schnell eintragen">
      <h2 className="mb-2 px-1 text-xs font-semibold uppercase tracking-wide text-cocoa-muted">Schnell eintragen</h2>
      <div className="grid gap-2.5" style={{ gridTemplateColumns: `repeat(${items.length}, minmax(0, 1fr))` }}>
        {items.map(({ label, Icon, tone, run }, i) => (
          <button
            key={label}
            type="button"
            onClick={() => {
              void haptic()
              run()
            }}
            className="flex flex-col items-center gap-1.5 text-xs font-semibold text-cocoa-light"
            style={{ animation: `fade-in .45s ${0.1 + i * 0.06}s both` }}
            aria-label={label === 'Wasser' ? '250 ml Wasser eintragen' : `${label} eintragen`}
          >
            <span
              className={`relative grid h-14 w-14 place-items-center rounded-2xl transition active:scale-90 ${tone}`}
            >
              <Icon size={22} strokeWidth={1.9} />
              <span className="absolute -right-1 -top-1 grid h-5 w-5 place-items-center rounded-full bg-cocoa text-bg ring-2 ring-bg dark:bg-sand-dark dark:text-cocoa">
                <Plus size={11} strokeWidth={3.4} />
              </span>
            </span>
            {label === 'Wasser' ? '+250 ml' : label}
          </button>
        ))}
      </div>
    </section>
  )
}
