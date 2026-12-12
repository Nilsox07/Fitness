import type { CSSProperties } from 'react'
import { UserPlus } from 'lucide-react'
import { useMyProfile } from '../../hooks/useSocial'

/** Kleine dunkle Kachel ganz unten: weitere Freunde einladen (mit eigenem Code). */
export function InviteTile({ onAdd, style }: { onAdd: () => void; style?: CSSProperties }) {
  const { data: me } = useMyProfile()
  return (
    <button
      type="button"
      onClick={onAdd}
      style={style}
      aria-label="Freund einladen"
      className="ink press flex w-full items-center gap-3 rounded-[24px] bg-cocoa p-4 text-left text-bg dark:text-cocoa"
    >
      <span className="min-w-0 flex-1">
        <span className="block text-[12px] font-semibold uppercase tracking-[0.06em] opacity-60">
          Mehr Freunde, mehr Duelle
        </span>
        <span className="mt-0.5 block truncate text-[15px] font-semibold">
          {me?.friend_code ? (
            <>
              Dein Code <span className="tabular tracking-[0.08em]">{me.friend_code}</span>
            </>
          ) : (
            'Freund einladen'
          )}
        </span>
      </span>
      <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-brand text-on-brand" aria-hidden>
        <UserPlus size={18} />
      </span>
    </button>
  )
}
