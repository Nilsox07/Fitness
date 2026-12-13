import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { runInNewContext } from 'node:vm'
import { describe, expect, it, vi } from 'vitest'
import { ACCENTS } from './cosmetics'
import { SPLASH_EXIT_MS, SPLASH_MAX_INTRO_MS, dismissSplash, finishSplash } from './splash'

const root = resolve(__dirname, '../..')
const html = readFileSync(resolve(root, 'index.html'), 'utf8')
const css = readFileSync(resolve(root, 'src/index.css'), 'utf8')

/** Das Skript im <head>, das vor dem ersten Bild Thema und Akzent setzt. */
const bootScript = (() => {
  const m = html.match(/<script>([\s\S]*?fx_splash[\s\S]*?)<\/script>/)
  if (!m) throw new Error('Start-Skript nicht gefunden')
  return m[1]
})()

function runBoot(opts: { local?: Record<string, string>; session?: Record<string, string>; systemDark?: boolean }) {
  const classes = new Set<string>()
  const vars: Record<string, string> = {}
  const store = (init: Record<string, string> = {}) => {
    const data = { ...init }
    return {
      data,
      getItem: (k: string) => (k in data ? data[k] : null),
      setItem: (k: string, v: string) => {
        data[k] = v
      },
    }
  }
  const session = store(opts.session)
  runInNewContext(bootScript, {
    localStorage: store(opts.local),
    sessionStorage: session,
    window: { matchMedia: () => ({ matches: !!opts.systemDark }) },
    document: {
      documentElement: {
        classList: { add: (c: string) => classes.add(c) },
        style: { setProperty: (k: string, v: string) => (vars[k] = v) },
      },
    },
  })
  return { classes, vars, session: session.data }
}

describe('Start-Skript in index.html', () => {
  it('kennt jede Akzentfarbe mit denselben Werten wie die App', () => {
    for (const a of ACCENTS) {
      const r = runBoot({ local: { accent: a.id } })
      expect(r.vars, a.id).toEqual({ '--c-ruby': a.base, '--c-ruby-dark': a.dark, '--c-ruby-light': a.light })
    }
    expect(runBoot({ local: { accent: 'gibtsnicht' } }).vars['--c-ruby']).toBe(ACCENTS[0].base)
  })

  it('setzt Dunkel und Mitternacht vor dem ersten Bild', () => {
    expect(runBoot({ systemDark: true }).classes.has('dark')).toBe(true)
    expect(runBoot({ systemDark: true, local: { theme: 'light' } }).classes.has('dark')).toBe(false)
    expect(runBoot({ local: { theme: 'dark' } }).classes.has('dark')).toBe(true)
    expect(runBoot({ local: { dark_style: 'midnight' } }).classes.has('midnight')).toBe(true)
    expect(runBoot({ local: { theme_dark_style: 'midnight' } }).classes.has('midnight')).toBe(true)
  })

  it('zeigt die ganze Animation nur beim ersten Laden der Sitzung', () => {
    const first = runBoot({})
    expect(first.classes.has('fx-again')).toBe(false)
    expect(first.session.fx_splash).toBe('1')
    expect(runBoot({ session: { fx_splash: '1' } }).classes.has('fx-again')).toBe(true)
  })

  it('übersteht gesperrten Speicher', () => {
    expect(() =>
      runInNewContext(bootScript, {
        localStorage: {
          getItem: () => {
            throw new Error('blockiert')
          },
        },
        sessionStorage: {
          getItem: () => {
            throw new Error('blockiert')
          },
        },
        window: {},
        document: { documentElement: { classList: { add() {} }, style: { setProperty() {} } } },
      }),
    ).not.toThrow()
  })

  it('nutzt dieselben Grundfarben wie src/index.css', () => {
    const block = (src: string, sel: string) => {
      // letzter Block gewinnt (wie im Browser)
      const all = [...src.matchAll(new RegExp(`(?:^|\\n)\\s*${sel.replace(/\./g, '\\.')}\\s*\\{([^}]*)\\}`, 'g'))]
      const vars: Record<string, string> = {}
      for (const m of all)
        for (const v of m[1].matchAll(/--(c-bg|c-text|c-sand-dark):\s*([\d ]+)/g)) vars[v[1]] = v[2].trim()
      return vars
    }
    const inline = html.match(/<style>([\s\S]*?)<\/style>/)![1]
    for (const sel of [':root', '.dark', '.dark.midnight']) {
      const want = block(css, sel)
      const got = block(inline, sel)
      expect(Object.keys(got).sort(), sel).toEqual(['c-bg', 'c-sand-dark', 'c-text'])
      for (const k of Object.keys(got)) expect(got[k], `${sel} ${k}`).toBe(want[k])
    }
  })

  it('zeigt beim Start kein „Lädt…“', () => {
    expect(html).not.toMatch(/Lädt/)
    expect(readFileSync(resolve(root, 'src/App.tsx'), 'utf8')).not.toMatch(/Lädt/)
  })
})

// ---------- finishSplash mit nachgebautem DOM ----------

function fakeDom(intro: 'none' | 'running' | 'finished' | 'never') {
  let resolveIntro: () => void = () => {}
  const finished = new Promise<void>((r) => (resolveIntro = r))
  const anim = {
    animationName: 'fx-clock',
    playState: intro === 'finished' ? 'finished' : 'running',
    finished,
  }
  const rootClasses = new Set<string>()
  const el = {
    dataset: {} as Record<string, string>,
    classes: new Set<string>(),
    removed: false,
    classList: { add: (c: string) => el.classes.add(c) },
    remove: () => {
      el.removed = true
      present = false
    },
    getAnimations: () => (intro === 'none' ? [] : [anim]),
  }
  let present = true
  const doc = {
    getElementById: (id: string) => (id === 'fx-splash' && present ? el : null),
    documentElement: {
      classList: { add: (c: string) => rootClasses.add(c), remove: (c: string) => rootClasses.delete(c) },
    },
  } as unknown as Document
  const timers = {
    setTimeout: (fn: () => void, ms: number) => setTimeout(fn, ms),
    clearTimeout: (id: unknown) => clearTimeout(id as ReturnType<typeof setTimeout>),
    requestAnimationFrame: (fn: () => void) => setTimeout(fn, 16),
  }
  return { el, doc, timers, rootClasses, endIntro: () => resolveIntro() }
}

describe('finishSplash', () => {
  it('blendet ohne laufendes Intro gleich aus und entfernt den Splash danach', async () => {
    vi.useFakeTimers()
    const d = fakeDom('none')
    finishSplash(d.doc, d.timers)
    await vi.advanceTimersByTimeAsync(16)
    expect(d.el.classes.has('fx-out')).toBe(true)
    expect(d.rootClasses.has('fx-reveal')).toBe(true)
    await vi.advanceTimersByTimeAsync(SPLASH_EXIT_MS)
    expect(d.el.removed).toBe(true)
    expect(d.rootClasses.has('fx-reveal')).toBe(false)
    vi.useRealTimers()
  })

  it('lässt ein laufendes Intro zu Ende spielen', async () => {
    vi.useFakeTimers()
    const d = fakeDom('running')
    finishSplash(d.doc, d.timers)
    await vi.advanceTimersByTimeAsync(500)
    expect(d.el.classes.has('fx-out')).toBe(false)
    d.endIntro()
    await vi.advanceTimersByTimeAsync(16)
    expect(d.el.classes.has('fx-out')).toBe(true)
    vi.useRealTimers()
  })

  it('wartet höchstens SPLASH_MAX_INTRO_MS auf das Intro', async () => {
    vi.useFakeTimers()
    const d = fakeDom('never')
    finishSplash(d.doc, d.timers)
    await vi.advanceTimersByTimeAsync(SPLASH_MAX_INTRO_MS - 1)
    expect(d.el.classes.has('fx-out')).toBe(false)
    await vi.advanceTimersByTimeAsync(20)
    expect(d.el.classes.has('fx-out')).toBe(true)
    vi.useRealTimers()
  })

  it('räumt auf, wenn die App vorher wieder „nicht bereit“ meldet', async () => {
    vi.useFakeTimers()
    const d = fakeDom('running')
    const stop = finishSplash(d.doc, d.timers)
    stop()
    d.endIntro()
    await vi.advanceTimersByTimeAsync(SPLASH_MAX_INTRO_MS + 100)
    expect(d.el.classes.has('fx-out')).toBe(false)
    // zweiter Anlauf (z. B. StrictMode) klappt
    finishSplash(d.doc, d.timers)
    await vi.advanceTimersByTimeAsync(16)
    expect(d.el.classes.has('fx-out')).toBe(true)
    vi.useRealTimers()
  })

  it('tut nichts ohne Splash und verträgt doppeltes Ausblenden', async () => {
    vi.useFakeTimers()
    const d = fakeDom('finished')
    finishSplash(d.doc, d.timers)
    finishSplash(d.doc, d.timers)
    await vi.advanceTimersByTimeAsync(SPLASH_EXIT_MS + 50)
    expect(d.el.removed).toBe(true)
    expect(() => finishSplash(d.doc, d.timers)()).not.toThrow()
    expect(() => dismissSplash(d.doc)).not.toThrow()
    vi.useRealTimers()
  })
})
