import type { CSSProperties } from 'react'
import { LoaderCircle, Sparkles, X } from 'lucide-react'
import { MicButton } from '../MicButton'
import { PlusBadge } from '../premium/PlusBadge'
import { fmtInt } from '../../lib/nutritionHome'

const DAY_OPTIONS = [3, 7, 14]

/** Dunkle Hero-Karte „Dein Ernährungsplan": Tage, Wünsche, Ziel und großer Erstellen-Knopf. */
export function PlanHero({
  days,
  onDays,
  wish,
  onWish,
  targets,
  routineCount,
  busy,
  hasPlan,
  onGenerate,
  locked = false,
  onCancel,
  style,
}: {
  days: number
  onDays: (d: number) => void
  wish: string
  onWish: (w: string) => void
  targets: { kcal: number; protein: number }
  routineCount: number
  busy: boolean
  hasPlan: boolean
  onGenerate: () => void
  /** nur mit Buddy Plus */
  locked?: boolean
  /** nur wenn schon ein Plan existiert: zurück zum Plan */
  onCancel?: () => void
  style?: CSSProperties
}) {
  return (
    <section
      className="hero relative overflow-hidden bg-cocoa p-5 text-bg dark:bg-sand-light dark:text-cocoa"
      style={style}
    >
      <div className="relative">
        <div className="flex items-start justify-between gap-2">
          <p className="flex items-center gap-1.5 text-[12px] font-semibold uppercase tracking-[0.06em] text-bg/60 dark:text-cocoa-light">
            <Sparkles size={13} />
            {hasPlan ? 'Neuer Plan' : 'KI-Planer'}
          </p>
          {onCancel && (
            <button
              className="-mr-1 -mt-1 grid h-10 w-10 place-items-center rounded-full bg-bg/10 text-bg/80 transition active:scale-90 dark:bg-white/5 dark:text-cocoa-light"
              onClick={onCancel}
              aria-label="Zurück zum aktuellen Plan"
            >
              <X size={16} strokeWidth={2.5} />
            </button>
          )}
        </div>
        <h2 className="mt-1.5 text-[26px] font-bold leading-tight tracking-[-0.03em]">Dein Ernährungsplan</h2>
        <p className="mt-1 text-sm text-bg/60 dark:text-cocoa-light">Passend zu deinem Ziel – mit Einkaufsliste.</p>

        <div
          className="mt-4 flex gap-1 rounded-[14px] bg-bg/10 p-1 dark:bg-white/5"
          role="radiogroup"
          aria-label="Anzahl Tage"
        >
          {DAY_OPTIONS.map((d) => (
            <button
              key={d}
              role="radio"
              aria-checked={days === d}
              onClick={() => onDays(d)}
              className={`tabular h-9 flex-1 rounded-[10px] text-sm font-semibold transition-colors duration-200 ${
                days === d ? 'bg-bg text-cocoa dark:bg-cocoa dark:text-bg' : 'text-bg/70 dark:text-cocoa-light'
              }`}
            >
              {d} Tage
            </button>
          ))}
        </div>

        <div className="mt-3 flex gap-2">
          <input
            className="h-12 w-full rounded-full bg-bg/10 px-4 text-sm text-bg outline-none placeholder:text-bg/45 focus:ring-2 focus:ring-brand dark:bg-cream dark:text-cocoa dark:placeholder:text-cocoa-muted"
            placeholder="Wünsche: proteinreich, vegetarisch, günstig …"
            value={wish}
            onChange={(e) => onWish(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && !busy && onGenerate()}
            aria-label="Wünsche für den Plan"
          />
          <MicButton onResult={(t) => onWish(wish ? wish + ' ' + t : t)} />
        </div>

        <p className="tabular mt-2.5 text-xs text-bg/60 dark:text-cocoa-light">
          Ziel ~{fmtInt(targets.kcal)} kcal · {fmtInt(targets.protein)} g Eiweiß pro Tag
          {routineCount > 0 && ` · ${routineCount} ${routineCount === 1 ? 'Routine' : 'Routinen'}`}
        </p>

        <button className="btn-primary mt-4 w-full gap-2 py-3.5 text-base" onClick={onGenerate} disabled={busy}>
          {busy ? <LoaderCircle size={18} className="animate-spin" /> : <Sparkles size={18} />}
          {busy ? 'Erstelle Plan…' : 'Plan erstellen'}
          {locked && <PlusBadge onDark />}
        </button>
      </div>
    </section>
  )
}
