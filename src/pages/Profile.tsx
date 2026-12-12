import { isNative } from '../lib/native'
import { openPlanWizard } from '../components/onboarding/Onboarding'
import { AppearanceSettings } from '../components/profile/AppearanceSettings'
import { useEffect, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import {
  ChevronRight,
  Wand2,
  Apple,
  Bell,
  Download,
  Dumbbell,
  LogOut,
  PenLine,
  MessageSquare,
  Palette,
  Target,
  User,
  Volume2,
  ToggleRight,
  ClipboardList,
  SlidersHorizontal,
  Search,
  CalendarDays,
  LayoutDashboard,
  Smile,
  Sparkles,
  Watch,
  FlaskConical,
  MessageSquareWarning,
  ShieldCheck,
  ShieldOff,
  Trash2,
  Upload,
} from 'lucide-react'
import { signOut } from '../lib/userData'
import { useAuth } from '../lib/auth'
import { useTheme, type ThemeMode } from '../lib/theme'
import { usePrefs } from '../lib/prefs'
import { useAiStatus } from '../hooks/useAi'
import { COACH_TONE_LABEL, getCoachTone, setCoachTone, type CoachTone } from '../lib/ai'
import { useAllSets } from '../hooks/useWorkouts'
import { useExercises } from '../hooks/useExercises'
import { useAllFoodEntries } from '../hooks/useNutrition'
import { exportNutritionCsv, exportSetsCsv } from '../lib/exportData'
import { pushSupported } from '../lib/push'
import { setSoundEnabled, soundEnabled } from '../lib/sound'
import { ACCENTS, getAccentId, getSkinId } from '../lib/cosmetics'
import { GoalEditor } from '../components/GoalEditor'
import { getStoredReview } from '../lib/weeklyReview'
import { WeeklyReviewView } from '../components/review/WeeklyReviewView'
import { useNutritionSettings } from '../hooks/useNutrition'
import { GOAL_LABEL } from '../lib/nutrition'
import { Group, Row, SEG_TRACK, SubCard, SubHeader, Toggle, segBtn } from '../components/profile/ui'
import { BigNum, Label } from '../components/ui/f2'
import { MyBuddy } from '../components/buddy/MyBuddy'
import { ProfileHeader } from '../components/profile/ProfileHeader'
import { NameSheet } from '../components/profile/NameSheet'
import { useMyProfile } from '../hooks/useSocial'
import { SettingsEditor } from '../components/profile/SettingsEditor'
import { NotificationSettings } from '../components/profile/NotificationSettings'
import { ModuleSettings } from '../components/profile/ModuleSettings'
import { openSearch } from '../components/search/SearchSheet'
import { openBuddySheet } from '../components/buddy/BuddySheet'
import { usePremium } from '../hooks/usePremium'
import { openPlusSheet } from '../lib/premium'
import { FeedbackSheet } from '../components/profile/FeedbackSheet'
import { DeleteAccountSheet } from '../components/privacy/DeleteAccountSheet'
import { APP_VERSION } from '../lib/whatsnew'
import { BUILD } from '../build'
import { enter } from '../components/home/motion'
import { ImportView } from '../components/import/ImportView'

/**
 * Unterseiten des Profils, per ?s=… in der URL → Zurück-Geste funktioniert.
 * Der Trainingsrhythmus liegt jetzt bei den Plänen (/plans?rhythm=1); alte Links
 * auf ?s=rhythm werden dorthin umgeleitet.
 */
type Sub = 'settings' | 'goal' | 'review' | 'coach' | 'push' | 'export' | 'import' | 'modules' | 'appearance'

const SUB_TITLE: Record<Sub, string> = {
  settings: 'Meine Einstellungen',
  goal: 'Ziel & Körperdaten',
  review: 'Wochenfazit',
  coach: 'Buddy-Ton',
  push: 'Benachrichtigungen',
  export: 'Daten exportieren',
  import: 'Daten übernehmen',
  modules: 'Bereiche',
  appearance: 'Aussehen',
}

const SUB_SUBTITLE: Record<Sub, string> = {
  settings: 'Training & Ernährung',
  goal: 'Nährwerte automatisch berechnet',
  review: 'Jeden Montag neu',
  coach: 'Wie Buddy mit dir redet',
  push: 'Erinnerungen einzeln einstellen',
  export: 'CSV-Download',
  import: 'Aus Strong, Hevy & Co.',
  modules: 'Ein- und ausblenden, Uhr verbinden',
  appearance: 'App-Farbe, Buddy & Hell/Dunkel',
}

/** Hörprobe je Buddy-Ton (fester Text, keine KI). */
const TONE_SAMPLE: Record<CoachTone, string> = {
  coach: 'Stark, dass du heute da bist – noch zwei Sätze, du schaffst das!',
  sergeant: 'Keine Ausreden. Hantel hoch, zwei Sätze. Los!',
  bro: 'Bro, heute wird’s legendär 💪 Noch zwei Sätze, dann Shake!',
}

const MODES: { v: ThemeMode; label: string }[] = [
  { v: 'system', label: 'System' },
  { v: 'light', label: 'Hell' },
  { v: 'dark', label: 'Dunkel' },
]

export default function Profile() {
  const navigate = useNavigate()
  const { user } = useAuth()
  const { data: myProfile } = useMyProfile()
  const [nameOpen, setNameOpen] = useState(false)
  const [feedbackOpen, setFeedbackOpen] = useState(false)
  const [deleteMode, setDeleteMode] = useState<'delete' | 'revoke' | null>(null)
  const { mode, setMode } = useTheme()
  const { showNutrition, hasWatch } = usePrefs()
  const { data: ai } = useAiStatus()
  const { data: allSets } = useAllSets()
  const { data: exercises } = useExercises()
  const { data: foodEntries } = useAllFoodEntries()
  const [tone, setTone] = useState<CoachTone>(getCoachTone())
  const accent = getAccentId()
  const skin = getSkinId()
  const [sound, setSound] = useState(soundEnabled())
  const { data: settings } = useNutritionSettings()
  const { premium, testFree, setTestFree } = usePremium()

  const tones: CoachTone[] = ['coach', 'sergeant', 'bro']
  const reviewHint = `Kommt jeden Montag automatisch – ${showNutrition ? 'Training und Ernährung' : 'dein Training'} der letzten Woche.`

  // ---------- Kopfkarte + gruppierte Listen + Unterseiten ----------
  const [params, setParams] = useSearchParams()

  const available: Record<Sub, boolean> = {
    settings: true,
    goal: showNutrition,
    review: true,
    coach: Boolean(ai?.enabled),
    push: pushSupported || isNative(),
    export: true,
    import: true,
    modules: true,
    appearance: true,
  }
  const rawSub = params.get('s') as Sub | null
  const sub: Sub | null =
    rawSub && Object.prototype.hasOwnProperty.call(SUB_TITLE, rawSub) && available[rawSub] ? rawSub : null

  // Direkt-Links (z. B. aus der Suche): Name/Feedback öffnen ihr Sheet über der Liste,
  // das Wetter-Widget steht in „Meine Einstellungen“
  const link = params.get('s')
  useEffect(() => {
    if (link === 'name') setNameOpen(true)
    else if (link === 'feedback') setFeedbackOpen(true)
    else if (link !== 'weather') return
    setParams(link === 'weather' ? { s: 'settings' } : {}, { replace: true })
  }, [link, setParams])

  // Alte Links (/profile?s=rhythm) → Trainingsrhythmus bei den Plänen
  const legacyRhythm = rawSub === ('rhythm' as string)
  useEffect(() => {
    if (legacyRhythm) navigate('/plans?rhythm=1', { replace: true })
  }, [legacyRhythm, navigate])

  /** Unterseite öffnen = neuer History-Eintrag → Browser-/Gesten-Zurück führt zur Liste. */
  const openSub = (s: Sub) => setParams({ s })
  const closeSub = () => {
    const idx = (window.history.state as { idx?: number } | null)?.idx ?? 0
    if (idx > 0) navigate(-1)
    else setParams({}, { replace: true })
  }

  const currentAccent = ACCENTS.find((a) => a.id === accent)

  if (legacyRhythm) return null
  if (sub) {
    return (
      <div className="anim-fade space-y-5">
        <SubHeader title={SUB_TITLE[sub]} subtitle={SUB_SUBTITLE[sub]} />

        {sub === 'settings' && (
          <SettingsEditor
            onOpenRhythm={() => navigate('/plans?rhythm=1')}
            onOpenGoal={showNutrition ? () => openSub('goal') : undefined}
          />
        )}

        {sub === 'goal' && <GoalEditor onSaved={closeSub} />}

        {sub === 'modules' && <ModuleSettings />}

        {sub === 'appearance' && (
          <>
            <AppearanceSettings>
              <SubCard style={enter(2)}>
                <Label>Modus</Label>
                <div className={`${SEG_TRACK} grid-cols-3`} role="radiogroup" aria-label="Hell oder dunkel">
                  {MODES.map((m) => (
                    <button
                      key={m.v}
                      type="button"
                      role="radio"
                      onClick={() => setMode(m.v)}
                      aria-checked={mode === m.v}
                      className={segBtn(mode === m.v)}
                    >
                      {m.label}
                    </button>
                  ))}
                </div>
              </SubCard>
            </AppearanceSettings>
            <Group style={enter(5)}>
              <Row
                icon={Volume2}
                label="Sound-Effekte"
                hint="Bei Level-up und Quests"
                trailing={
                  <Toggle
                    label="Sound-Effekte"
                    checked={sound}
                    onChange={(v) => {
                      setSound(v)
                      setSoundEnabled(v)
                    }}
                  />
                }
              />
            </Group>
          </>
        )}

        {sub === 'review' &&
          (() => {
            const r = getStoredReview()
            return r ? (
              <WeeklyReviewView review={r} />
            ) : (
              <div className="hero anim-rise flex flex-col items-center gap-2 bg-cocoa px-6 py-8 text-center text-bg dark:bg-sand-light dark:text-cocoa">
                <span className="grid h-12 w-12 place-items-center rounded-full bg-bg/10 dark:bg-white/10">
                  <ClipboardList size={20} />
                </span>
                <p className="text-[17px] font-semibold">Noch kein Wochenfazit</p>
                <p className="text-sm text-bg/60 dark:text-cocoa-light">{reviewHint}</p>
              </div>
            )
          })()}

        {sub === 'coach' && (
          <section
            className="hero flex items-center gap-4 bg-cocoa p-5 text-bg dark:bg-sand-light dark:text-cocoa"
            style={enter(1)}
          >
            <MyBuddy size={76} mood="happy" className="-my-1 shrink-0" />
            <div className="min-w-0 flex-1">
              <p className="text-[13px] font-medium text-bg/60 dark:text-cocoa-light">{COACH_TONE_LABEL[tone]}</p>
              <p key={tone} className="anim-fade mt-1 text-[17px] font-semibold leading-snug">
                „{TONE_SAMPLE[tone]}“
              </p>
            </div>
          </section>
        )}

        {sub === 'coach' && (
          <SubCard style={enter(2)}>
            <Label>So spricht dein Buddy</Label>
            <div className={`${SEG_TRACK} grid-cols-3`} role="radiogroup" aria-label="Buddy-Ton">
              {tones.map((t) => (
                <button
                  key={t}
                  type="button"
                  role="radio"
                  onClick={() => {
                    setTone(t)
                    setCoachTone(t)
                  }}
                  aria-checked={tone === t}
                  className={segBtn(tone === t, 'text-[13px]')}
                >
                  {COACH_TONE_LABEL[t]}
                </button>
              ))}
            </div>
          </SubCard>
        )}

        {sub === 'push' && <NotificationSettings />}

        {sub === 'import' && <ImportView />}

        {sub === 'export' && (
          <section className="hero bg-cocoa p-5 text-bg dark:bg-sand-light dark:text-cocoa" style={enter(1)}>
            <p className="text-[13px] font-medium text-bg/60 dark:text-cocoa-light">Deine Daten</p>
            <div className="mt-2 grid grid-cols-2 gap-3">
              <div>
                <BigNum value={(allSets?.length ?? 0).toLocaleString('de-DE')} size="lg" />
                <p className="mt-1 text-[13px] text-bg/60 dark:text-cocoa-light">Sätze</p>
              </div>
              {showNutrition && (
                <div>
                  <BigNum value={(foodEntries?.length ?? 0).toLocaleString('de-DE')} size="lg" />
                  <p className="mt-1 text-[13px] text-bg/60 dark:text-cocoa-light">Essens-Einträge</p>
                </div>
              )}
            </div>
            <p className="mt-4 text-[13px] text-bg/60 dark:text-cocoa-light">
              Gehören dir – als CSV jederzeit mitnehmen.
            </p>
          </section>
        )}

        {sub === 'export' && (
          <Group style={enter(2)} footer="Jede Zeile ein Eintrag – öffnet sich in Excel oder Numbers.">
            <Row
              icon={Dumbbell}
              label="Training"
              hint={allSets?.length ? `${allSets.length.toLocaleString('de-DE')} Sätze` : 'Noch keine Sätze'}
              trailing={<Download size={18} className="shrink-0 text-cocoa-muted" />}
              chevron={false}
              onClick={allSets?.length ? () => exportSetsCsv(allSets ?? [], exercises ?? []) : undefined}
            />
            {showNutrition && (
              <Row
                icon={Apple}
                label="Ernährung"
                hint={
                  foodEntries?.length ? `${foodEntries.length.toLocaleString('de-DE')} Einträge` : 'Noch keine Einträge'
                }
                trailing={<Download size={18} className="shrink-0 text-cocoa-muted" />}
                chevron={false}
                onClick={foodEntries?.length ? () => exportNutritionCsv(foodEntries ?? []) : undefined}
              />
            )}
          </Group>
        )}
      </div>
    )
  }

  const review = getStoredReview()
  const goalValue = settings?.kcal_target ? `${settings.kcal_target.toLocaleString('de-DE')} kcal` : undefined
  const goalHint = settings ? GOAL_LABEL[settings.goal] : undefined
  let gi = 2
  return (
    <div className="space-y-6">
      <header style={enter(0)}>
        <h1 className="text-[34px] font-bold leading-[1.1] tracking-[-0.035em]">Profil</h1>
      </header>

      <ProfileHeader
        sets={allSets ?? []}
        foodEntries={foodEntries ?? []}
        skin={skin}
        email={user?.email}
        showNutrition={showNutrition}
        onOpen={() => navigate('/badges')}
      />

      <button
        onClick={openSearch}
        style={enter(gi++)}
        className="press flex h-12 w-full items-center gap-2.5 rounded-full bg-cream px-4 text-left text-[15px] text-cocoa-muted"
      >
        <Search size={18} /> Einstellung suchen
      </button>

      <Group title="Training & Ziele" style={enter(gi++)}>
        {showNutrition && (
          <Row
            icon={Target}
            label="Ziel & Körperdaten"
            hint={goalHint}
            value={goalValue}
            onClick={() => openSub('goal')}
          />
        )}
        <Row icon={CalendarDays} label="Trainingsrhythmus" onClick={() => navigate('/plans?rhythm=1')} />
        <Row icon={Wand2} label="Plan neu erstellen" hint="Ziel, Tage, Ausdauer" onClick={openPlanWizard} />
        <Row
          icon={SlidersHorizontal}
          label="Meine Einstellungen"
          hint={showNutrition ? 'Wochenziel, Pausen, Kalorien' : 'Wochenziel, Pausen, Tageswechsel'}
          onClick={() => openSub('settings')}
        />
      </Group>

      {/* Wochenfazit als kleine dunkle Kachel – das Neue der Woche, mitten in der langen Liste */}
      <button
        type="button"
        onClick={() => openSub('review')}
        style={enter(gi++)}
        className="ink press flex w-full items-center gap-3 rounded-[24px] bg-cocoa p-4 text-left text-bg dark:text-cocoa"
      >
        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-[14px] bg-bg/10 dark:bg-white/10">
          <ClipboardList size={20} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-[12px] font-semibold uppercase tracking-[0.06em] opacity-60">
            Wochenfazit{review ? ` · ${review.weekId.replace(/^\d{4}-W/, 'KW ')}` : ''}
          </span>
          <span className="mt-0.5 block truncate text-[15px] font-semibold">
            {review?.data?.headline || (review ? 'Deine Woche im Rückblick' : 'Kommt jeden Montag')}
          </span>
        </span>
        <ChevronRight size={18} className="shrink-0 opacity-50" />
      </button>

      <Group title="App" style={enter(gi++)}>
        <Row
          icon={Palette}
          label="Aussehen"
          hint="Farbe, Buddy, Hell/Dunkel"
          value={currentAccent?.label}
          onClick={() => openSub('appearance')}
        />
        <Row icon={ToggleRight} label="Bereiche" hint="Ernährung, Community, Uhr" onClick={() => openSub('modules')} />
        <Row
          icon={LayoutDashboard}
          label="Heute anpassen"
          hint="Widgets & Reihenfolge"
          onClick={() => navigate('/today?edit=1')}
        />
        {(pushSupported || isNative()) && (
          <Row icon={Bell} label="Benachrichtigungen" onClick={() => openSub('push')} />
        )}
        <Row icon={Watch} label="Smartwatch" value={hasWatch ? 'An' : 'Aus'} onClick={() => openSub('modules')} />
      </Group>

      {ai?.enabled && (
        <Group title="Buddy" style={enter(gi++)}>
          <Row
            icon={Sparkles}
            label="Buddy Plus"
            hint="Alle KI-Funktionen"
            value={premium ? 'Aktiv' : 'Kostenlos'}
            onClick={openPlusSheet}
          />
          <Row icon={MessageSquare} label="Buddy fragen" hint="Dein KI-Coach" onClick={() => openBuddySheet()} />
          <Row icon={Smile} label="Buddy-Ton" value={COACH_TONE_LABEL[tone]} onClick={() => openSub('coach')} />
        </Group>
      )}

      <Group title="Konto & Daten" style={enter(gi++)}>
        <Row
          icon={PenLine}
          tint="neutral"
          label="Name"
          value={myProfile?.display_name || '—'}
          onClick={() => setNameOpen(true)}
        />
        <Row icon={User} tint="neutral" label="E-Mail" value={user?.email ?? '—'} />
        <Row
          icon={Upload}
          tint="neutral"
          label="Daten übernehmen"
          hint="Aus Strong, Hevy & Co."
          onClick={() => openSub('import')}
        />
        <Row icon={Download} tint="neutral" label="Daten exportieren" value="CSV" onClick={() => openSub('export')} />
        <Row
          icon={FlaskConical}
          tint="neutral"
          label="Kostenlose Version testen"
          hint="Zeigt die App ohne Buddy Plus"
          trailing={<Toggle label="Kostenlose Version testen" checked={testFree} onChange={setTestFree} />}
        />
      </Group>

      <Group title="Hilfe & Datenschutz" style={enter(gi++)}>
        <Row
          icon={MessageSquareWarning}
          tint="neutral"
          label="Feedback & Problem melden"
          hint="Idee, Wunsch oder Fehler"
          onClick={() => setFeedbackOpen(true)}
        />
        <Row icon={ShieldCheck} tint="neutral" label="Datenschutzerklärung" onClick={() => navigate('/datenschutz')} />
        <Row
          icon={ShieldOff}
          tint="neutral"
          label="Einwilligung widerrufen"
          hint="Löscht dein Konto mit allen Daten"
          onClick={() => setDeleteMode('revoke')}
        />
      </Group>

      <Group style={enter(gi++)}>
        <Row icon={LogOut} label="Abmelden" danger onClick={() => void signOut()} />
        <Row icon={Trash2} label="Konto & Daten löschen" danger onClick={() => setDeleteMode('delete')} />
      </Group>
      <p className="pb-2 text-center text-[12px] text-cocoa-muted">
        Version {APP_VERSION} · Stand {BUILD}
      </p>
      {nameOpen && <NameSheet current={myProfile?.display_name ?? ''} onClose={() => setNameOpen(false)} />}
      {feedbackOpen && <FeedbackSheet onClose={() => setFeedbackOpen(false)} />}
      {deleteMode && <DeleteAccountSheet revoke={deleteMode === 'revoke'} onClose={() => setDeleteMode(null)} />}
    </div>
  )
}
