import { Suspense, lazy, useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { defaultRecapKey, isRecapKey, type RecapKey } from '../../lib/recap'
import { markRecapSeen } from '../../lib/recapSeen'

const RecapStory = lazy(() => import('./RecapStory').then((m) => ({ default: m.RecapStory })))
const EVENT = 'app-recap'

/** Rückblick von überall öffnen („2026-12“ oder „2026“). Braucht den `RecapHost` in App.tsx. */
export function openRecap(key: RecapKey) {
  window.dispatchEvent(new CustomEvent<RecapKey>(EVENT, { detail: key }))
}

/** Einmal in App.tsx mounten. Auch per Link: ?recap=month|year|2026-12 (Suche). */
export function RecapHost() {
  const [key, setKey] = useState<RecapKey | null>(null)
  const [params, setParams] = useSearchParams()
  const wanted = params.get('recap')

  useEffect(() => {
    const on = (e: Event) => setKey((e as CustomEvent<RecapKey>).detail)
    window.addEventListener(EVENT, on)
    return () => window.removeEventListener(EVENT, on)
  }, [])

  useEffect(() => {
    if (!wanted) return
    if (wanted === 'month' || wanted === 'year') setKey(defaultRecapKey(wanted))
    else if (isRecapKey(wanted)) setKey(wanted)
    setParams(
      (p) => {
        const n = new URLSearchParams(p)
        n.delete('recap')
        return n
      },
      { replace: true },
    )
  }, [wanted, setParams])

  if (!key) return null
  return (
    <Suspense fallback={null}>
      <RecapStory
        key={key}
        recapKey={key}
        onClose={() => {
          markRecapSeen(key)
          setKey(null)
        }}
      />
    </Suspense>
  )
}
