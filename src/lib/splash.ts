// Start-Animation: steht als statisches HTML/CSS in index.html (#fx-splash) und läuft
// ab dem ersten Bild ohne JS. Die App blendet sie hier aus, sobald sie bereit ist –
// frühestens, wenn das Intro durch ist (CSS-Animation „fx-clock“). Dauert das Laden
// länger, bleibt das Endbild stehen (Logo atmet ruhig, siehe index.html).

export const SPLASH_ID = 'fx-splash'
/** So lange dauert das Ausblenden (CSS-Übergänge in index.html), danach wird entfernt. */
export const SPLASH_EXIT_MS = 440
/** Sicherheitsnetz, falls das Ende des Intros nie gemeldet wird (z. B. App im Hintergrund). */
export const SPLASH_MAX_INTRO_MS = 1600

type Timers = {
  setTimeout: (fn: () => void, ms: number) => unknown
  clearTimeout: (id: unknown) => void
  requestAnimationFrame: (fn: () => void) => unknown
}

const defaultTimers = (): Timers => ({
  setTimeout: (fn, ms) => window.setTimeout(fn, ms),
  clearTimeout: (id) => window.clearTimeout(id as number),
  requestAnimationFrame: (fn) => window.requestAnimationFrame(fn),
})

/** Läuft das Intro noch? Liefert dessen Animation (oder null, wenn schon durch bzw. ohne Intro). */
function introAnimation(el: HTMLElement): Animation | null {
  const anims = typeof el.getAnimations === 'function' ? el.getAnimations({ subtree: true }) : []
  const clock = anims.find((a) => (a as CSSAnimation).animationName === 'fx-clock')
  return clock && clock.playState !== 'finished' ? clock : null
}

/** Endgültig entfernen (auch für Notfälle wie einen Absturz beim Start). */
export function dismissSplash(doc: Document = document) {
  doc.getElementById(SPLASH_ID)?.remove()
  doc.documentElement.classList.remove('fx-reveal')
}

/**
 * App ist bereit: Intro zu Ende spielen lassen, dann in die App überblenden.
 * Gibt eine Aufräumfunktion zurück (für useEffect); ohne Splash passiert nichts.
 */
export function finishSplash(doc: Document = document, timers: Timers = defaultTimers()): () => void {
  const el = doc.getElementById(SPLASH_ID)
  if (!el || el.dataset.state) return () => {}
  let done = false
  let safety: unknown = null

  const exit = () => {
    if (done) return
    done = true
    if (safety != null) timers.clearTimeout(safety)
    // Ein Bild abwarten, damit die Seite darunter sicher gezeichnet ist
    timers.requestAnimationFrame(() => {
      if (el.dataset.state) return
      el.dataset.state = 'out'
      el.classList.add('fx-out')
      doc.documentElement.classList.add('fx-reveal')
      timers.setTimeout(() => dismissSplash(doc), SPLASH_EXIT_MS)
    })
  }

  const intro = introAnimation(el)
  if (!intro) {
    exit()
  } else {
    safety = timers.setTimeout(exit, SPLASH_MAX_INTRO_MS)
    intro.finished.then(exit, exit)
  }
  return () => {
    if (!el.dataset.state) {
      done = true
      if (safety != null) timers.clearTimeout(safety)
    }
  }
}
