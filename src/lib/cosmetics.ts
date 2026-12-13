import { normalizeLook, type BuddyLookPrefs } from './unlocks'

// Freischaltbare Kosmetik: Akzentfarben & Maskottchen-Skins (per Level).

export interface Accent {
  id: string
  label: string
  minLevel: number
  /** RGB-Tripel als "r g b" (für die CSS-Variablen --c-ruby*). */
  base: string
  dark: string
  light: string
  /** Vorschau-Farbe */
  swatch: string
  /** Textfarbe auf der Akzentfläche ("r g b"); Standard Weiß. */
  onAccent?: string
}

export const ACCENTS: Accent[] = [
  {
    id: 'ruby',
    label: 'Rubin',
    minLevel: 1,
    base: '225 29 72',
    dark: '190 18 60',
    light: '251 113 133',
    swatch: '#E11D48',
  },
  // Lime wie auf sartu.de (#a3e635) – dunkle Schrift auf der Fläche
  {
    id: 'lime',
    label: 'Lime',
    minLevel: 1,
    base: '163 230 53',
    dark: '101 163 13',
    light: '190 242 100',
    swatch: '#A3E635',
    onAccent: '18 22 20',
  },
  {
    id: 'ocean',
    label: 'Ozean',
    minLevel: 3,
    base: '14 165 233',
    dark: '2 132 199',
    light: '56 189 248',
    swatch: '#0EA5E9',
  },
  {
    id: 'forest',
    label: 'Wald',
    minLevel: 5,
    base: '16 185 129',
    dark: '5 150 105',
    light: '52 211 153',
    swatch: '#10B981',
  },
  {
    id: 'violet',
    label: 'Violett',
    minLevel: 8,
    base: '139 92 246',
    dark: '124 58 237',
    light: '167 139 250',
    swatch: '#8B5CF6',
  },
  {
    id: 'amber',
    label: 'Gold',
    minLevel: 12,
    base: '245 158 11',
    dark: '217 119 6',
    light: '251 191 36',
    swatch: '#F59E0B',
    onAccent: '11 15 25',
  },
  {
    id: 'slate',
    label: 'Stahl',
    minLevel: 16,
    base: '100 116 139',
    dark: '71 85 105',
    light: '148 163 184',
    swatch: '#64748B',
  },
  {
    id: 'teal',
    label: 'Türkis',
    minLevel: 18,
    base: '20 184 166',
    dark: '13 148 136',
    light: '45 212 191',
    swatch: '#14B8A6',
  },
  {
    id: 'sunset',
    label: 'Sunset',
    minLevel: 27,
    base: '249 115 22',
    dark: '234 88 12',
    light: '251 146 60',
    swatch: '#F97316',
  },
]

export interface Skin {
  id: string
  label: string
  minLevel: number
  /** 6 Emojis passend zu den Maskottchen-Stufen. */
  stages: string[]
}

export const SKINS: Skin[] = [
  { id: 'classic', label: 'Klassik', minLevel: 1, stages: ['🥚', '🐣', '🐤', '💪', '🏋️', '🦾'] },
  { id: 'beast', label: 'Bestie', minLevel: 4, stages: ['🥚', '🦎', '🐊', '🐉', '🐲', '🔥'] },
  { id: 'robot', label: 'Roboter', minLevel: 7, stages: ['🔩', '⚙️', '🤖', '🦾', '🛸', '🌌'] },
  { id: 'cat', label: 'Katze', minLevel: 10, stages: ['🥚', '🐱', '😼', '🐯', '🦁', '👑'] },
  { id: 'penguin', label: 'Pinguin', minLevel: 14, stages: ['🥚', '🐣', '🐧', '🐧', '🐧', '🐧'] },
  { id: 'panda', label: 'Panda', minLevel: 20, stages: ['🥚', '🐼', '🐼', '🐼', '🐼', '🐼'] },
  { id: 'fox', label: 'Fuchs', minLevel: 30, stages: ['🥚', '🦊', '🦊', '🦊', '🦊', '🦊'] },
]

/** Buddy sieht von Anfang an gleich aus (kein Ei, kein Küken) – Fortschritt zeigen Outfits & Freischaltungen. */
export const BUDDY_STAGE = 3

export function mascotStageIndex(_sessions?: number): number {
  void _sessions
  return BUDDY_STAGE
}

function get(key: string, fallback: string): string {
  try {
    return localStorage.getItem(key) || fallback
  } catch {
    return fallback
  }
}
function set(key: string, val: string) {
  try {
    localStorage.setItem(key, val)
  } catch {
    /* ignore */
  }
}

/** Wird ausgelöst, wenn die App-Farbe gewechselt wurde (z. B. für das App-Icon). */
export const ACCENT_EVENT = 'accent-change'

export const getAccentId = () => get('accent', 'ruby')
export function setAccentId(id: string) {
  set('accent', id)
  try {
    window.dispatchEvent(new Event(ACCENT_EVENT))
  } catch {
    /* kein window (Tests) */
  }
}
export const getSkinId = () => get('skin', 'classic')
export const setSkinId = (id: string) => set('skin', id)

/** Komplettes Buddy-Aussehen (Skin weiter unter 'skin' für ältere Stellen). */
export function getLook(): BuddyLookPrefs {
  let raw: unknown = {}
  try {
    raw = JSON.parse(get('buddy_look', '{}'))
  } catch {
    raw = {}
  }
  return { ...normalizeLook(raw), skin: getSkinId() }
}
export function setLook(look: BuddyLookPrefs) {
  set('buddy_look', JSON.stringify(look))
  setSkinId(look.skin)
}

/** Dunkles Theme „Midnight“ (freischaltbar) – wirkt nur im Dunkelmodus. */
export const getDarkStyle = () => {
  // Früher gab es einen zweiten Schalter im Profil (eigener Schlüssel) – einmal übernehmen
  const old = get('theme_dark_style', '')
  if (old) {
    set('dark_style', old === 'midnight' ? 'midnight' : 'default')
    try {
      localStorage.removeItem('theme_dark_style')
    } catch {
      /* ignore */
    }
  }
  return get('dark_style', 'default')
}
export function setDarkStyle(v: 'default' | 'midnight') {
  set('dark_style', v)
  document.documentElement.classList.toggle('midnight', v === 'midnight')
}

export function applyAccent(id: string) {
  const a = ACCENTS.find((x) => x.id === id) ?? ACCENTS[0]
  const root = document.documentElement
  root.style.setProperty('--c-ruby', a.base)
  root.style.setProperty('--c-ruby-dark', a.dark)
  root.style.setProperty('--c-ruby-light', a.light)
  // Lesbarer Text auf Akzentflächen (Gold braucht dunkle Schrift).
  root.style.setProperty('--c-on-brand', a.onAccent ?? '255 255 255')
  // Für Feinheiten im CSS (z. B. lesbare Lime-Schrift auf hellem Grund)
  root.dataset.accent = a.id
}

/** Aktuelle Akzentfarbe als CSS-Farbe (für Diagramme/Canvas, die keine CSS-Variablen können). */
export function accentColor(variant: 'base' | 'dark' | 'light' = 'base', alpha = 1): string {
  const name = variant === 'base' ? '--c-ruby' : variant === 'dark' ? '--c-ruby-dark' : '--c-ruby-light'
  let rgb = ''
  try {
    rgb = getComputedStyle(document.documentElement).getPropertyValue(name).trim()
  } catch {
    /* ignore */
  }
  if (!rgb) {
    const a = ACCENTS.find((x) => x.id === getAccentId()) ?? ACCENTS[0]
    rgb = variant === 'base' ? a.base : variant === 'dark' ? a.dark : a.light
  }
  return `rgb(${rgb.split(/\s+/).join(', ')}${alpha < 1 ? `, ${alpha}` : ''})`.replace(
    'rgb(',
    alpha < 1 ? 'rgba(' : 'rgb(',
  )
}

export function mascotEmoji(sessions: number, skinId = getSkinId()): string {
  const skin = SKINS.find((s) => s.id === skinId) ?? SKINS[0]
  return skin.stages[mascotStageIndex(sessions)]
}
