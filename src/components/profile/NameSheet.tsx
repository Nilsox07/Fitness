import { useState } from 'react'
import { PremiumSheet } from '../ui/PremiumSheet'
import { Label } from '../ui/f2'
import { BIG_INPUT, ErrorNote } from '../ui/GroupList'
import { useUpdateDisplayName } from '../../hooks/useSocial'
import { errText } from '../../lib/errorText'

/** Anzeigenamen ändern — erscheint in Begrüßung, Community und Aktivitäten. */
export function NameSheet({ current, onClose }: { current: string; onClose: () => void }) {
  const [name, setName] = useState(current)
  const [error, setError] = useState<string | null>(null)
  const update = useUpdateDisplayName()

  async function save() {
    setError(null)
    try {
      await update.mutateAsync(name)
      onClose()
    } catch (e) {
      setError(errText(e, 'Speichern fehlgeschlagen.'))
    }
  }

  return (
    <PremiumSheet
      title="Dein Name"
      subtitle="Begrüßung & Community"
      onClose={onClose}
      busy={update.isPending}
      bodyClassName="space-y-3"
      footer={
        <button
          className="btn-primary h-[52px] w-full text-base"
          onClick={() => void save()}
          disabled={update.isPending || !name.trim() || name.trim() === current.trim()}
        >
          {update.isPending ? 'Speichere…' : 'Speichern'}
        </button>
      }
    >
      <div className="card space-y-2.5">
        <Label>Anzeigename</Label>
        <input
          className={`${BIG_INPUT} text-lg font-semibold`}
          value={name}
          maxLength={40}
          autoFocus
          placeholder="z. B. Jens"
          aria-label="Anzeigename"
          onChange={(e) => setName(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && void save()}
        />
      </div>
      <p className="px-1 text-xs text-cocoa-muted">So sehen dich auch deine Freunde.</p>
      <ErrorNote error={error} />
    </PremiumSheet>
  )
}
