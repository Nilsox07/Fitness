import { useState } from 'react'
import { Handshake, Loader2, Minus, Plus } from 'lucide-react'
import { PremiumSheet } from '../ui/PremiumSheet'
import { BigNum, Label } from '../ui/f2'
import { InfoTip } from '../ui/InfoTip'
import { useCreateChallenge } from '../../hooks/useChallenges'
import { CHALLENGE_KINDS, STAKE_PRESETS, type ChallengeKind } from '../../lib/stakes'

/** Wette mit einem Freund für diese Woche: Ziel + Einsatz. */
export function StakeSheet({
  friendId,
  friendName,
  showNutrition,
  onClose,
}: {
  friendId: string
  friendName: string
  showNutrition: boolean
  onClose: () => void
}) {
  const create = useCreateChallenge()
  const kinds = CHALLENGE_KINDS.filter((k) => showNutrition || !k.nutrition)
  const [kind, setKind] = useState<ChallengeKind>('sessions')
  const [target, setTarget] = useState(4)
  const [stake, setStake] = useState(STAKE_PRESETS[0])
  const [custom, setCustom] = useState('')
  const unit = CHALLENGE_KINDS.find((k) => k.kind === kind)!.unit
  const finalStake = (custom.trim() || stake).slice(0, 60)

  async function send() {
    await create.mutateAsync({ opponent: friendId, kind, target, stake: finalStake })
    onClose()
  }

  return (
    <PremiumSheet
      title="Wette starten"
      subtitle={`Du gegen ${friendName} · bis Sonntag`}
      onClose={onClose}
      busy={create.isPending}
      bodyClassName="space-y-3"
      footer={
        <button className="btn-primary h-[52px] w-full gap-2 text-base" onClick={send} disabled={create.isPending}>
          {create.isPending ? <Loader2 size={18} className="animate-spin" /> : <Handshake size={18} />}
          {friendName} herausfordern
        </button>
      }
    >
      <section className="card anim-rise space-y-3">
        <Label>Worum geht’s?</Label>
        <div
          className="grid gap-1 rounded-[14px] bg-sand p-1"
          style={{ gridTemplateColumns: `repeat(${kinds.length}, 1fr)` }}
          role="radiogroup"
        >
          {kinds.map((k) => (
            <button
              key={k.kind}
              role="radio"
              aria-checked={kind === k.kind}
              onClick={() => {
                setKind(k.kind)
                setTarget(k.kind === 'sessions' ? 4 : 5)
              }}
              className={`h-10 truncate rounded-[10px] px-1 text-[13px] font-semibold transition-colors duration-200 ${
                kind === k.kind ? 'bg-cocoa text-bg' : 'text-cocoa-light'
              }`}
            >
              {k.label}
            </button>
          ))}
        </div>
        <div className="flex items-center justify-between gap-3 pt-1">
          <span className="min-w-0">
            <span className="block text-[15px] font-semibold">Ziel je Person</span>
            <span className="block text-xs text-cocoa-light">{unit} bis Sonntag</span>
          </span>
          <span className="flex shrink-0 items-center gap-1.5">
            <button
              aria-label="Weniger"
              className="grid h-11 w-11 place-items-center rounded-full bg-sand active:scale-90"
              onClick={() => setTarget((t) => Math.max(1, t - 1))}
            >
              <Minus size={16} />
            </button>
            <BigNum value={target} size="md" className="w-9 text-center" />
            <button
              aria-label="Mehr"
              className="grid h-11 w-11 place-items-center rounded-full bg-sand active:scale-90"
              onClick={() => setTarget((t) => Math.min(7, t + 1))}
            >
              <Plus size={16} />
            </button>
          </span>
        </div>
      </section>

      <section className="card anim-rise space-y-3" style={{ animationDelay: '60ms' }}>
        <Label>Einsatz</Label>
        <div className="flex flex-wrap gap-2">
          {STAKE_PRESETS.map((p) => (
            <button
              key={p}
              onClick={() => {
                setStake(p)
                setCustom('')
              }}
              aria-pressed={!custom && stake === p}
              className={`h-10 rounded-[10px] px-3.5 text-sm font-semibold transition-colors duration-200 ${
                !custom && stake === p ? 'bg-cocoa text-bg' : 'bg-sand'
              }`}
            >
              {p}
            </button>
          ))}
        </div>
        <input
          className="input"
          maxLength={60}
          placeholder="Oder eigener Einsatz"
          value={custom}
          onChange={(e) => setCustom(e.target.value)}
        />
      </section>

      <InfoTip
        className="px-1 text-xs text-cocoa-light"
        info={`Schaffen es beide, entfällt der Einsatz. ${friendName} muss die Wette erst annehmen.`}
      >
        Wer keine {target} {unit} schafft, schuldet: <b className="text-cocoa">{finalStake}</b>
      </InfoTip>
      {create.error && <p className="text-sm text-red-500">{(create.error as Error).message}</p>}
    </PremiumSheet>
  )
}
