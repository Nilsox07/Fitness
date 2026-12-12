import { useState } from 'react'
import { Check, Loader2, Share2, UserPlus } from 'lucide-react'
import { PremiumSheet } from '../ui/PremiumSheet'
import { Label } from '../ui/f2'
import { InfoTip } from '../ui/InfoTip'
import { Toggle } from '../profile/ui'
import { useAddFriend, useMyProfile } from '../../hooks/useSocial'
import { useUserPrefs } from '../../hooks/usePrefsSync'
import { usePrefs } from '../../lib/prefs'
import { errText } from '../../lib/errorText'
import { shareText, textShareOutcomeText } from '../../lib/shareFile'
import { inviteText } from '../../lib/shareText'

/** Freund hinzufügen: eigener Code zum Teilen, Code eines Freundes eingeben, was Freunde sehen. */
export function AddFriendSheet({ onClose }: { onClose: () => void }) {
  const { data: profile } = useMyProfile()
  const { showNutrition } = usePrefs()
  const { prefs, save } = useUserPrefs()
  const addFriend = useAddFriend()
  const [code, setCode] = useState('')
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)
  const [shareMsg, setShareMsg] = useState<string | null>(null)
  const shareFood = showNutrition && prefs.shareNutrition

  async function submit() {
    if (!code.trim()) return
    setMsg(null)
    try {
      await addFriend.mutateAsync(code)
      setCode('')
      setMsg({ ok: true, text: 'Freund hinzugefügt!' })
    } catch (e) {
      setMsg({ ok: false, text: errText(e, 'Fehler') })
    }
  }

  async function share() {
    if (!profile?.friend_code) return
    const r = await shareText(inviteText(profile.friend_code), { title: 'Einladung' })
    setShareMsg(textShareOutcomeText(r, 'Einladung'))
  }

  const seen = [
    'Trainings, Volumen, Serie und Level',
    ...(prefs.shareRecords ? ['neue Rekorde (Übung + geschätztes Maximum)'] : []),
    ...(shareFood ? ['Eiweiß heute'] : []),
  ].join(', ')

  return (
    <PremiumSheet
      title="Freund hinzufügen"
      subtitle="Per Code – ohne Telefonnummer"
      onClose={onClose}
      busy={addFriend.isPending}
      bodyClassName="space-y-3"
      footer={
        <button
          className="btn-primary h-[52px] w-full gap-2 text-base"
          onClick={submit}
          disabled={!code.trim() || addFriend.isPending}
        >
          {addFriend.isPending ? <Loader2 size={18} className="animate-spin" /> : <UserPlus size={18} />}
          Hinzufügen
        </button>
      }
    >
      <section className="card anim-rise space-y-2">
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <Label>Dein Code</Label>
            <p className="tabular mt-1 text-[26px] font-bold leading-none tracking-[0.12em]">
              {profile?.friend_code ?? '…'}
            </p>
          </div>
          <button
            className="flex h-11 shrink-0 items-center gap-1.5 rounded-full bg-cocoa px-4 text-sm font-semibold text-bg transition active:scale-95 disabled:opacity-45"
            onClick={share}
            disabled={!profile?.friend_code}
          >
            <Share2 size={16} />
            Teilen
          </button>
        </div>
        {shareMsg && (
          <p role="status" className="anim-fade text-xs text-cocoa-light">
            {shareMsg}
          </p>
        )}
      </section>

      <section className="card anim-rise space-y-2.5" style={{ animationDelay: '60ms' }}>
        <Label>Code von deinem Freund</Label>
        <input
          className="input tabular text-lg font-semibold uppercase tracking-[0.12em] placeholder:font-normal placeholder:normal-case placeholder:tracking-normal"
          placeholder="z. B. ABC123"
          value={code}
          autoCapitalize="characters"
          onChange={(e) => setCode(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && submit()}
          aria-label="Code eingeben"
        />
        {msg && (
          <p
            role="status"
            className={`anim-fade flex items-center gap-1.5 text-sm font-semibold ${msg.ok ? 'text-success' : 'text-red-500 dark:text-red-400'}`}
          >
            {msg.ok && <Check size={15} strokeWidth={3} />}
            {msg.text}
          </p>
        )}
      </section>

      <section className="card anim-rise space-y-1 p-0" style={{ animationDelay: '120ms' }}>
        <div className="px-4 pt-4">
          <InfoTip info={`${seen}. Nie einzelne Sätze oder Lebensmittel.`} className="text-sm text-cocoa-light">
            Was deine Freunde sehen
          </InfoTip>
        </div>
        <div className="divide-y divide-sand-dark/40">
          <label className="flex min-h-[56px] items-center gap-3 px-4 py-2.5">
            <span className="min-w-0 flex-1 text-[15px] font-semibold">Rekorde teilen</span>
            <Toggle
              checked={prefs.shareRecords}
              onChange={(v) => void save({ shareRecords: v })}
              label="Rekorde im Feed teilen"
            />
          </label>
          {showNutrition && (
            <label className="flex min-h-[56px] items-center gap-3 px-4 py-2.5">
              <span className="min-w-0 flex-1">
                <span className="block text-[15px] font-semibold">Eiweiß teilen</span>
                <span className="block text-xs text-cocoa-light">Für Eiweiß-Duell und Bestenliste</span>
              </span>
              <Toggle
                checked={prefs.shareNutrition}
                onChange={(v) => void save({ shareNutrition: v })}
                label="Eiweiß mit Freunden teilen"
              />
            </label>
          )}
        </div>
      </section>
    </PremiumSheet>
  )
}
