import { useState } from 'react'
import { titleLabel } from '../../lib/unlocks'
import { Check, ChevronRight, Flame, Hand, Handshake, Send } from 'lucide-react'
import { StakeSheet } from './StakeSheet'
import { PremiumSheet, SheetHero } from '../ui/PremiumSheet'
import { Label } from '../ui/f2'
import { useGiveKudos, useSendPoke } from '../../hooks/useSocial'
import { effectiveMonthlyPrs, effectiveProteinDays, effectiveSessions } from '../../lib/duel'
import { useBuddySkin } from '../buddy/useBuddy'
import { RingAvatar } from './Avatar'
import { shortName } from '../community/communityUtils'
import { buddyLook, firstName, jointStreak, proteinToday, statusLine, type Person } from './format'

const PRESETS = ['Heute Gym? 💪', 'Kommst du mit?', 'Wo bleibst du? 😄']

/** Detail-Sheet zu einer Person: Level, „Du vs. Name", Anstupsen & Kudos. */
export function FriendSheet({
  person,
  me,
  today,
  showNutrition,
  kudosGiven,
  onClose,
}: {
  person: Person
  me: Person
  today: string
  showNutrition: boolean
  kudosGiven: boolean
  onClose: () => void
}) {
  const isMe = person.user_id === me.user_id
  const name = isMe ? 'Du' : firstName(person)
  const sendPoke = useSendPoke()
  const giveKudos = useGiveKudos()
  const [text, setText] = useState('')
  const [sent, setSent] = useState<string | null>(null)
  const [stakeOpen, setStakeOpen] = useState(false)
  const st = statusLine(person, today)
  const mySkin = useBuddySkin()
  // Eigene Zahl ist lokal frisch; bei Freunden nur, wenn sie von heute stammt.
  const protein = (u: Person) => (u.user_id === me.user_id ? Math.round(u.protein_today ?? 0) : proteinToday(u, today))

  const rows: { label: string; get: (u: Person) => number; unit?: string }[] = [
    { label: 'Trainings diese Woche', get: (u) => effectiveSessions(u, today) },
    { label: 'Trainings gesamt', get: (u) => u.total_sessions ?? 0 },
    { label: 'Streak (Wochen)', get: (u) => u.week_streak ?? 0 },
    { label: 'Rekorde diesen Monat', get: (u) => effectiveMonthlyPrs(u, today) },
    ...(showNutrition
      ? [
          { label: 'Protein-Tage (Woche)', get: (u: Person) => effectiveProteinDays(u, today) },
          { label: 'Protein heute', get: protein, unit: ' g' },
        ]
      : []),
  ]

  const presets = [
    ...PRESETS,
    ...(showNutrition && !isMe ? [`😂 Nur ${protein(person)} g Protein heute? Schwach!`] : []),
  ]

  function poke(t: string) {
    const msg = t.trim()
    if (!msg) return
    sendPoke.mutate(
      { toUser: person.user_id, text: msg },
      {
        onSuccess: () => {
          setSent(msg)
          setText('')
        },
      },
    )
  }

  const streak = isMe ? 0 : jointStreak(me, person)
  const level = `Level ${person.level ?? 1}${
    titleLabel(person.look?.title) || person.rank_title
      ? ` · ${titleLabel(person.look?.title) || person.rank_title}`
      : ''
  }`

  return (
    <PremiumSheet
      title={isMe ? 'Deine Woche' : name}
      onClose={onClose}
      hero={
        <SheetHero
          art={
            <RingAvatar
              name={person.display_name}
              buddy={buddyLook(person, isMe, mySkin, today)}
              sessions={effectiveSessions(person, today)}
              size={96}
              innerClassName="bg-cream"
            />
          }
          title={isMe ? firstName(person) : name}
          subtitle={
            <span className="flex items-center justify-center gap-1.5">
              {level}
              <span className="opacity-50">·</span>
              {st.kind === 'trained' && <span className="h-1.5 w-1.5 rounded-full bg-success" />}
              {st.text}
            </span>
          }
        />
      }
      footer={
        isMe ? undefined : (
          <button
            className="btn-primary h-[52px] w-full gap-2 text-base disabled:opacity-60"
            onClick={() => giveKudos.mutate(person.user_id)}
            disabled={kudosGiven || giveKudos.isPending}
          >
            {kudosGiven ? <Check size={18} strokeWidth={3} /> : <Hand size={18} />}
            {kudosGiven ? 'Kudos gegeben' : 'Kudos geben'}
          </button>
        )
      }
    >
      {/* Gemeinsame Serie: Wochen am Stück, in denen ihr beide trainiert habt */}
      {streak >= 1 && (
        <div className="card anim-rise flex items-center gap-3">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-[14px] bg-sand text-brand">
            <Flame size={19} strokeWidth={2.2} aria-hidden />
          </span>
          <div className="min-w-0 flex-1">
            <div className="text-[15px] font-semibold">
              {streak} {streak === 1 ? 'Woche' : 'Wochen'} gemeinsame Serie
            </div>
            <div className="truncate text-xs text-cocoa-light">Ihr habt beide jede Woche trainiert</div>
          </div>
        </div>
      )}

      {/* Kennzahlen: Du vs. Name */}
      <div className="card anim-rise" style={{ animationDelay: '60ms' }}>
        {!isMe && (
          <div className="grid grid-cols-[1fr_4rem_4.5rem] gap-2 pb-1.5">
            <span />
            <Label className="text-right">Du</Label>
            <Label className="truncate text-right">{shortName(person.display_name)}</Label>
          </div>
        )}
        <div className="divide-y divide-sand-dark/40">
          {rows.map((r) => {
            const a = r.get(me)
            const b = r.get(person)
            return (
              <div
                key={r.label}
                className={`tabular grid min-h-[40px] items-center gap-2 py-1.5 text-sm ${
                  isMe ? 'grid-cols-[1fr_4rem]' : 'grid-cols-[1fr_4rem_4.5rem]'
                }`}
              >
                <span className="text-cocoa-light">{r.label}</span>
                <span className={`text-right ${!isMe && a > b ? 'font-bold' : 'font-medium'}`}>
                  {a}
                  {r.unit}
                </span>
                {!isMe && (
                  <span className={`text-right ${b > a ? 'font-bold' : 'font-medium'}`}>
                    {b}
                    {r.unit}
                  </span>
                )}
              </div>
            )
          })}
        </div>
      </div>

      {!isMe && (
        <>
          {/* Anstupsen */}
          <div className="card anim-rise space-y-3" style={{ animationDelay: '120ms' }}>
            <Label>Anstupsen</Label>
            <div className="flex flex-wrap gap-2">
              {presets.map((p) => (
                <button
                  key={p}
                  className="h-10 rounded-[10px] bg-sand px-3.5 text-sm font-medium text-cocoa transition active:scale-95 disabled:opacity-50"
                  onClick={() => poke(p)}
                  disabled={sendPoke.isPending}
                >
                  {p}
                </button>
              ))}
            </div>
            <div className="flex gap-2">
              <input
                className="input py-2.5 text-sm"
                placeholder={`Nachricht an ${name}…`}
                value={text}
                onChange={(e) => setText(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && poke(text)}
                aria-label="Eigene Nachricht"
              />
              <button
                className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-cocoa text-bg transition active:scale-90 disabled:opacity-40"
                onClick={() => poke(text)}
                disabled={!text.trim() || sendPoke.isPending}
                aria-label="Senden"
              >
                <Send size={16} />
              </button>
            </div>
            {sent && (
              <p className="anim-fade flex items-center gap-1 text-xs font-semibold text-success">
                <Check size={14} strokeWidth={3} />
                Gesendet: „{sent}“
              </p>
            )}
          </div>

          {/* Wette */}
          <button
            className="card press anim-rise flex w-full items-center gap-3 text-left"
            style={{ animationDelay: '180ms' }}
            onClick={() => setStakeOpen(true)}
          >
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-[14px] bg-sand text-cocoa">
              <Handshake size={19} />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-[15px] font-semibold">Wette starten</span>
              <span className="block truncate text-xs text-cocoa-light">Wer sein Ziel verpasst, gibt einen aus</span>
            </span>
            <ChevronRight size={16} className="shrink-0 text-cocoa-muted" />
          </button>
          {stakeOpen && (
            <StakeSheet
              friendId={person.user_id}
              friendName={name}
              showNutrition={showNutrition}
              onClose={() => setStakeOpen(false)}
            />
          )}
        </>
      )}
    </PremiumSheet>
  )
}
