import { useEffect } from 'react'
import { finishSplash } from '../lib/splash'

/** Start-Animation aus index.html ausblenden, sobald die App bereit ist (Anmeldung, Startseite). */
export function useStartSplash(ready: boolean) {
  useEffect(() => (ready ? finishSplash() : undefined), [ready])
}
