import type { CSSProperties } from 'react'
import { useNavigate } from 'react-router-dom'
import { Activity, Droplet, Scale, Utensils } from 'lucide-react'
import { usePrefs } from '../../lib/prefs'
import { haptic } from '../../lib/native'
import { Label } from '../ui/f2'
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
          { label: 'Essen', Icon: Utensils, tone: 'text-food', run: () => navigate('/nutrition?add=menu') },
          {
            label: 'Wasser',
            Icon: Droplet,
            tone: 'text-rest',
            run: () => setWater.mutate({ date: t.day, ml: t.waterMl + 250 }),
          },
        ]
      : []),
    { label: 'Gewicht', Icon: Scale, tone: 'text-cocoa-light', run: () => navigate('/body') },
    { label: 'Aktivität', Icon: Activity, tone: 'text-brand', run: () => navigate('/?do=activity') },
  ]
  return (
    <section style={style} aria-label="Schnell eintragen" className="space-y-2.5">
      <Label className="px-1">Schnell eintragen</Label>
      <div className="grid gap-2" style={{ gridTemplateColumns: `repeat(${items.length}, minmax(0, 1fr))` }}>
        {items.map(({ label, Icon, run }, i) => (
          <button
            key={label}
            type="button"
            onClick={() => {
              void haptic()
              run()
            }}
            className="press anim-rise flex flex-col items-center gap-2 text-[12px] font-semibold text-cocoa-light"
            style={{ animationDelay: `${i * 50}ms` }}
            aria-label={label === 'Wasser' ? '250 ml Wasser eintragen' : `${label} eintragen`}
          >
            <span className="grid h-[60px] w-[60px] place-items-center rounded-full bg-cream text-cocoa">
              <Icon size={22} strokeWidth={1.9} />
            </span>
            {label === 'Wasser' ? '+250 ml' : label}
          </button>
        ))}
      </div>
    </section>
  )
}
