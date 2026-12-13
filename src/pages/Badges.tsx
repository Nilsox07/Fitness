import { useMemo, useState } from 'react'
import { TabHeader } from '../components/ui/TabHeader'
import { BigNum, Label } from '../components/ui/f2'
import { enter } from '../components/home/motion'
import {
  Award,
  Check,
  Crown,
  Dumbbell,
  Flame,
  Gift,
  Lock,
  Medal,
  Mountain,
  Palette,
  PartyPopper,
  Share2,
  Star,
  Trophy,
  Weight,
  type LucideIcon,
} from 'lucide-react'
import { MonthRecapSheet } from '../components/progress/MonthRecapSheet'
import { Ink, INK_SUB } from '../components/health/Ink'
import { useAllSets } from '../hooks/useWorkouts'
import { rankForSessions } from '../lib/gamification'
import { ACHIEVEMENTS, PRESTIGE_LEVEL, UNLOCKS, nextUnlocks, titleLabel, type UnlockKind } from '../lib/unlocks'
import { accessoryProps } from '../lib/seasonBadges'
import { useNavigate } from 'react-router-dom'
import { SeasonThemeCard } from '../components/buddy/SeasonThemeCard'
import { BuddyBackdrop } from '../components/buddy/BuddyBackdrop'
import { useAchievements } from '../hooks/useAchievements'
import { useUserPrefs } from '../hooks/usePrefsSync'
import { usePrefs } from '../lib/prefs'
import { milestones } from '../lib/milestones'

/** Meilensteine als Symbole statt Emojis (F2). */
const MILESTONE_ICON: Record<string, LucideIcon> = {
  first: PartyPopper,
  s10: Dumbbell,
  pr: Trophy,
  streak4: Flame,
  s50: Medal,
  kg100: Weight,
  streak12: Mountain,
  s100: Crown,
}
import { Buddy } from '../components/buddy/Buddy'
import { useBuddy, useBuddyLevel, useLookPrefs } from '../components/buddy/useBuddy'

const KIND_LABEL: Record<UnlockKind, string> = {
  accessory: 'Accessoire',
  skin: 'Skin',
  frame: 'Rahmen',
  background: 'Hintergrund',
  title: 'Titel',
  accent: 'App-Farbe',
  theme: 'Theme',
  variant: 'Variante',
}

/** Abschnittskopf wie SectionHead, rechts optional ein Zähler. */
function Head({ title, right }: { title: string; right?: string }) {
  return (
    <div className="mb-2.5 flex items-baseline justify-between px-1">
      <h2 className="text-[20px] font-bold tracking-[-0.02em]">{title}</h2>
      {right && <span className="tabular text-sm font-semibold text-cocoa-muted">{right}</span>}
    </div>
  )
}

export default function Badges() {
  return <BuddyPage />
}

/** „Buddy" — Level, Wachstum, Meilensteine und Freischaltungen an einem Ort. */
function BuddyPage() {
  const { data: allSets } = useAllSets()
  const { showNutrition } = usePrefs()
  const buddy = useBuddy()
  const level = useBuddyLevel()
  const sessions = level.sessions
  const stage = buddy.stage
  const rank = rankForSessions(sessions)
  const list = useMemo(() => milestones(allSets ?? []), [allSets])
  const doneCount = list.filter((m) => m.done).length

  const look = useLookPrefs()
  const { progress, earned } = useAchievements()
  const { prefs, save } = useUserPrefs()
  const ctx = { level: level.level, prestige: level.prestige, achievements: earned }
  const navigate = useNavigate()
  const next = nextUnlocks(ctx, 3)
  const [confirmPrestige, setConfirmPrestige] = useState(false)
  const [recapOpen, setRecapOpen] = useState(false)

  function startPrestige() {
    void save({ prestige: { count: prefs.prestige.count + 1, xpOffset: level.totalXp } })
    try {
      localStorage.setItem('seen_buddy_level', '1')
    } catch {
      /* ignore */
    }
    setConfirmPrestige(false)
  }

  return (
    <div className="space-y-4">
      <TabHeader overline="Level & Meilensteine" title="Erfolge" style={enter(0)} />

      {/* Hauptkarte: Buddy, Level groß, XP-Balken */}
      <section
        className="hero relative overflow-hidden bg-cocoa p-5 text-bg shadow-[0_18px_40px_-20px_rgb(0_0_0/0.5)] dark:bg-sand-light dark:text-cocoa dark:shadow-none"
        style={enter(1)}
      >
        <div className="flex justify-center">
          <BuddyBackdrop background={look.background} className="-mx-1 -mt-1 h-36 w-[calc(100%+0.5rem)] rounded-[22px]">
            <Buddy
              size={124}
              stage={stage}
              skin={look.skin}
              variant={look.variant}
              {...accessoryProps(look.accessory)}
              mood={buddy.mood}
              className="-mt-1"
            />
          </BuddyBackdrop>
        </div>
        <div className="mt-3 flex items-end justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[12px] font-semibold uppercase tracking-[0.06em] text-bg/60 dark:text-cocoa-light">
              Buddy-Level
            </p>
            <BigNum className="mt-1" value={level.level} size="xl" />
          </div>
          <div className="min-w-0 pb-1 text-right">
            <p className="truncate text-[15px] font-semibold">{rank.title}</p>
            <p className="tabular text-xs text-bg/60 dark:text-cocoa-light">
              {sessions} {sessions === 1 ? 'Training' : 'Trainings'}
            </p>
          </div>
        </div>
        {(titleLabel(look.title) || level.prestige > 0) && (
          <div className="mt-2 flex flex-wrap items-center gap-1.5">
            {level.prestige > 0 && (
              <span className="rounded-[8px] bg-brand px-2.5 py-0.5 text-xs font-bold text-on-brand">
                <span className="inline-flex items-center gap-1">
                  {Array.from({ length: Math.min(level.prestige, 5) }, (_, i) => (
                    <Star key={i} size={11} className="fill-current" aria-hidden />
                  ))}
                  Prestige {level.prestige}
                </span>
              </span>
            )}
            {titleLabel(look.title) && (
              <span className="rounded-[8px] bg-bg/10 px-2.5 py-0.5 text-xs font-bold dark:bg-white/10">
                {titleLabel(look.title)}
              </span>
            )}
          </div>
        )}
        <div
          className="mt-4 h-2 overflow-hidden rounded-full bg-bg/15 dark:bg-white/10"
          role="progressbar"
          aria-valuenow={level.progress}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label="Fortschritt zum nächsten Level"
        >
          <div className="anim-grow-x h-full rounded-full bg-brand" style={{ width: `${level.progress}%` }} />
        </div>
        <div className="tabular mt-1.5 flex justify-between text-[11px] text-bg/60 dark:text-cocoa-light">
          <span>
            {level.xpInLevel.toLocaleString('de-DE')} / {level.xpForLevel.toLocaleString('de-DE')} XP
          </span>
          <span>
            noch {(level.xpForLevel - level.xpInLevel).toLocaleString('de-DE')} bis Lv {level.level + 1}
          </span>
        </div>
        <p className="mt-3 text-sm text-bg/70 dark:text-cocoa-light">„{buddy.line}“</p>
        <p className="mt-1 text-[11px] text-bg/50 dark:text-cocoa-muted">
          {showNutrition
            ? `XP aus Training (${level.fitnessXp.toLocaleString('de-DE')}) + Ernährung (${level.nutritionXp.toLocaleString('de-DE')})`
            : 'XP aus deinen Trainings'}
        </p>
      </section>

      <SeasonThemeCard />

      {recapOpen && <MonthRecapSheet onClose={() => setRecapOpen(false)} />}

      {/* Als Nächstes */}
      {next.length > 0 && (
        <section>
          <Head title="Als Nächstes" />
          <div className="divide-y divide-sand-dark/40 overflow-hidden rounded-[24px] bg-cream">
            {next.map((u) => (
              <div key={u.kind + u.id} className="flex items-center gap-3 px-4 py-3">
                <span className="tabular grid h-10 w-12 shrink-0 place-items-center rounded-[14px] bg-sand text-xs font-bold">
                  Lv {u.level}
                </span>
                <span className="min-w-0 flex-1 text-sm font-semibold">{u.label}</span>
                <span className="text-xs text-cocoa-muted">{KIND_LABEL[u.kind]}</span>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Erfolge */}
      <section>
        <Head title="Erfolge" right={`${ACHIEVEMENTS.filter((a) => earned.has(a.id)).length}/${ACHIEVEMENTS.length}`} />
        <div className="divide-y divide-sand-dark/40 overflow-hidden rounded-[24px] bg-cream">
          {ACHIEVEMENTS.map((a) => {
            const done = earned.has(a.id)
            const val = Math.min(a.goal, progress[a.id].value)
            const reward = UNLOCKS.find((u) => u.achievement === a.id)
            return (
              <div key={a.id} className="flex items-center gap-3 px-4 py-3">
                <span
                  className={`grid h-9 w-9 shrink-0 place-items-center rounded-full ${
                    done ? 'anim-check bg-brand text-on-brand' : 'bg-sand text-cocoa-muted'
                  }`}
                >
                  {done ? <Check size={17} strokeWidth={3} /> : <Lock size={15} />}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[15px] font-semibold">{a.label}</span>
                  <span className="block text-xs text-cocoa-light">
                    {a.hint}
                    {reward && (
                      <>
                        {' · '}
                        <Gift size={11} className="-mt-0.5 inline text-cocoa-muted" aria-label="Belohnung" />{' '}
                        {reward.label}
                      </>
                    )}
                  </span>
                  {!done && a.id !== 'prestige1' && (
                    <span className="mt-1.5 block h-1.5 overflow-hidden rounded-full bg-sand">
                      <span
                        className="anim-grow-x block h-full rounded-full bg-brand"
                        style={{ width: `${(val / a.goal) * 100}%` }}
                      />
                    </span>
                  )}
                </span>
                {!done && a.id !== 'prestige1' && (
                  <span className="tabular shrink-0 text-xs text-cocoa-muted">
                    {a.id === 'photo8w' ? `${Math.round(val / 7)}/8 Wo.` : `${val}/${a.goal}`}
                  </span>
                )}
              </div>
            )
          })}
        </div>
      </section>

      {/* Meilensteine: kompakte Leiste statt großem Raster */}
      <section>
        <Head title="Meilensteine" right={`${doneCount}/${list.length}`} />
        <ul className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none]">
          {list.map((m, i) => {
            const Icon = MILESTONE_ICON[m.id] ?? Award
            return (
              <li
                key={m.id}
                className={`anim-rise flex w-[88px] shrink-0 flex-col items-center rounded-[20px] px-1.5 py-3 text-center ${
                  m.done ? 'bg-cream' : 'ring-1 ring-inset ring-sand-dark'
                }`}
                style={{ animationDelay: `${i * 40}ms` }}
                aria-label={`${m.label}${m.done ? ' – erreicht' : ' – offen'}`}
              >
                <span
                  className={`grid h-10 w-10 place-items-center rounded-[14px] ${
                    m.done ? 'bg-sand text-cocoa' : 'text-cocoa-muted'
                  }`}
                >
                  {m.done ? <Icon size={19} strokeWidth={2.2} /> : <Lock size={18} />}
                </span>
                <span
                  className={`mt-1 text-[11px] leading-tight ${m.done ? 'font-semibold text-cocoa' : 'text-cocoa-light'}`}
                >
                  {m.label}
                </span>
              </li>
            )
          })}
        </ul>
      </section>

      {/* Prestige */}
      {level.level >= PRESTIGE_LEVEL && (
        <section className="card">
          <div className="space-y-2">
            <Label>Prestige {level.prestige + 1}</Label>
            <h2 className="text-xl font-bold">Level {PRESTIGE_LEVEL} geschafft</h2>
            <p className="text-sm leading-snug text-cocoa-light">
              Starte dein Level neu bei 1: Alles Freigeschaltete bleibt, du bekommst einen Stern neben deinem Namen und
              den Prestige-Rahmen.
            </p>
            {confirmPrestige ? (
              <div className="flex gap-2 pt-1">
                <button className="btn-ghost h-12 flex-1" onClick={() => setConfirmPrestige(false)}>
                  Abbrechen
                </button>
                <button className="btn-primary h-12 flex-1" onClick={startPrestige}>
                  Ja, Prestige starten
                </button>
              </div>
            ) : (
              <button className="btn-primary h-12 w-full" onClick={() => setConfirmPrestige(true)}>
                Prestige starten
              </button>
            )}
          </div>
        </section>
      )}

      {/* Selten gebraucht ganz unten: Teilen (als dunkle Kachel) und Aussehen (Garderobe liegt unter Profil) */}
      <div className="grid grid-cols-2 gap-3">
        <Ink label="Teilen" onClick={() => setRecapOpen(true)} right={<Share2 size={16} className={INK_SUB} />}>
          <span className="mt-auto block text-[15px] font-bold leading-snug">Monats-Rückblick</span>
          <span className={`block text-xs ${INK_SUB}`}>Als Bild für Story & Chats</span>
        </Ink>
        <button
          onClick={() => navigate('/profile?s=appearance')}
          className="card press flex w-full flex-col gap-2 text-left"
        >
          <span className="flex min-h-[20px] w-full items-center justify-between gap-2">
            <Label>Aussehen</Label>
            <Palette size={16} className="shrink-0 text-cocoa-muted" />
          </span>
          <span className="mt-auto block text-[15px] font-bold leading-snug">Buddy & Farben</span>
          <span className="block text-xs text-cocoa-light">Skins, Rahmen, App-Farbe</span>
        </button>
      </div>
    </div>
  )
}
