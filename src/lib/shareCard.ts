// Inhalte der Teilen-Bilder: eine einheitliche Karte im F2-Look (Hauptkarte mit großer Zahl und
// Form der Daten, darunter Kennzahlen) für Training, Monats-Rückblick und Level-up.
// Dazu Formate (Story 9:16 / Quadrat), Farben (hell/dunkel) und die Aufteilung des Bildes.
// Reine Logik – gezeichnet wird in shareRender.ts. Getestet in shareCard.test.ts.

import { shiftDate } from './day'
import { count } from './plural'

export interface ShareStat {
  value: string
  label: string
}

/** Zahlen zum Training (für die Form der Daten auf der Karte). */
export interface WorkoutFacts {
  /** YYYY-MM-DD */
  day: string
  volumeKg: number
  sets: number
  exercises: number
  minutes: number | null
  weekStreak: number
}

export interface ShareContent {
  /** z. B. „Pull“ oder „Training“ */
  title: string
  /** z. B. „Mo, 2. November“ */
  dateLabel: string
  /** kurze, freche Zeile (eine oder zwei Zeilen im Bild) */
  headline: string
  /** genau drei Kennzahlen (fehlende werden weggelassen) */
  stats: ShareStat[]
  /** große Zahl (Serie oder Volumen) */
  bigNumber: string
  /** Auszeichnung, z. B. { value: '8', label: 'Wochen' } */
  seal: { value: string; label: string } | null
  /** Rekord-Übung (nur Anzeige) */
  record: string | null
  /** Rohwerte für die Karte (Volumen als große Zahl, Wochen-Säulen) */
  facts?: WorkoutFacts
}

export interface WorkoutShareInput {
  title: string | null
  date: Date
  volumeKg: number
  sets: number
  exercises: number
  minutes: number | null
  weekStreak: number
  record: string | null
}

/** Volumen: ab 1 t in Tonnen mit einer Nachkommastelle, sonst kg. */
export function volumeStat(kg: number): ShareStat {
  const v = Math.max(0, Math.round(kg))
  if (v >= 1000) {
    const t = Math.round(v / 100) / 10
    return { value: t.toLocaleString('de-DE', { maximumFractionDigits: 1 }), label: 'Tonnen' }
  }
  return { value: v.toLocaleString('de-DE'), label: 'kg bewegt' }
}

/** Volumen als große Zahl mit Einheit: „6,5“ t bzw. „850“ kg. */
export function volumeParts(kg: number): { value: string; unit: string } {
  const s = volumeStat(kg)
  return { value: s.value, unit: s.label === 'Tonnen' ? 't' : 'kg' }
}

/** Gleiche Eingabe → gleiche Zeile (kein Flackern in der Vorschau). */
function pick<T>(list: T[], seed: string): T {
  let h = 0
  for (let i = 0; i < seed.length; i++) h = (h * 31 + seed.charCodeAt(i)) | 0
  return list[Math.abs(h) % list.length]
}

const HEADLINES = {
  record: ['Neuer Rekord.', 'Stärker als je zuvor.', 'Rekord geknackt.'],
  streak: ['Läuft bei dir.', 'Dranbleiben zahlt sich aus.', 'Nicht zu stoppen.'],
  big: ['Ordentlich was bewegt.', 'Heute richtig geliefert.'],
  normal: ['Erledigt.', 'Haken dran.', 'Durchgezogen.', 'Wieder einen Schritt weiter.'],
}

export function workoutHeadline(i: WorkoutShareInput): string {
  const seed = `${i.date.toDateString()}|${i.sets}|${i.title ?? ''}`
  if (i.record) return pick(HEADLINES.record, seed)
  if (i.weekStreak >= 4) return pick(HEADLINES.streak, seed)
  if (i.volumeKg >= 8000) return pick(HEADLINES.big, seed)
  return pick(HEADLINES.normal, seed)
}

const ymd = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`

export function workoutShare(i: WorkoutShareInput): ShareContent {
  const stats: ShareStat[] = [volumeStat(i.volumeKg)]
  if (i.minutes != null && i.minutes > 0 && i.minutes < 300) stats.push({ value: `${i.minutes}`, label: 'Minuten' })
  stats.push({ value: `${i.sets}`, label: i.sets === 1 ? 'Satz' : 'Sätze' })
  if (stats.length < 3) stats.push({ value: `${i.exercises}`, label: i.exercises === 1 ? 'Übung' : 'Übungen' })

  const seal =
    i.record != null
      ? { value: '★', label: 'Rekord' }
      : i.weekStreak >= 2
        ? { value: `${i.weekStreak}`, label: 'Wochen' }
        : null

  return {
    title: (i.title ?? '').trim() || 'Training',
    dateLabel: i.date.toLocaleDateString('de-DE', { weekday: 'short', day: 'numeric', month: 'long' }),
    headline: workoutHeadline(i),
    stats: stats.slice(0, 3),
    bigNumber: i.weekStreak >= 2 ? `${i.weekStreak}` : stats[0].value,
    seal,
    record: i.record,
    facts: {
      day: ymd(i.date),
      volumeKg: i.volumeKg,
      sets: i.sets,
      exercises: i.exercises,
      minutes: i.minutes,
      weekStreak: i.weekStreak,
    },
  }
}

/** Text auf höchstens zwei Zeilen umbrechen (measure = Breite in px). */
export function wrapTwoLines(text: string, maxWidth: number, measure: (s: string) => number): string[] {
  const words = text.split(/\s+/).filter(Boolean)
  const lines: string[] = []
  let cur = ''
  for (const w of words) {
    const next = cur ? `${cur} ${w}` : w
    if (measure(next) <= maxWidth || !cur) cur = next
    else {
      lines.push(cur)
      cur = w
    }
  }
  if (cur) lines.push(cur)
  if (lines.length <= 2) return lines
  return [lines[0], lines.slice(1).join(' ')]
}

// ================================================================ Einheitliche Karte

export type ShareFormat = 'story' | 'square'
export type ShareTheme = 'dark' | 'light'
/** Stil im Teilen-Sheet: Karte dunkel/hell oder durchsichtig zum Drüberlegen auf ein eigenes Foto. */
export type ShareLook = ShareTheme | 'clear'

export interface ShareWeekDay {
  label: string
  done: boolean
  /** der geteilte Tag (Beschriftung hervorgehoben) */
  today: boolean
}

/** Tag im Monat: trainiert, nicht trainiert, noch nicht da (laufender Monat). */
export type ShareDayState = 'done' | 'open' | 'later'

/** Form der Daten in der Hauptkarte – wie in der App (WeekBars, Segmente, CapsuleBars). */
export type ShareShape =
  | { kind: 'week'; days: ShareWeekDay[] }
  | { kind: 'days'; days: ShareDayState[]; labels: { index: number; text: string }[] }
  | { kind: 'bars'; values: number[]; labels?: string[] }

export interface ShareCard {
  /** kleine Zeile oben (wird groß geschrieben), z. B. „Training · Sa., 12. Dezember“ */
  kicker: string
  /** Titel, z. B. „Pull“ */
  title: string
  /** kurze zweite Zeile (nur Story) */
  subtitle?: string | null
  /** große Zahl in der Hauptkarte */
  big: { label: string; value: string; unit?: string }
  shape?: ShareShape | null
  /** eine kurze Zeile über der Form der Daten, z. B. „8 Wochen in Folge“ */
  shapeNote?: string | null
  /** Kennzahlen-Kacheln (Quadrat: höchstens 3, Story: bis 6) */
  stats: ShareStat[]
  /** Zeilen „Beschriftung – Wert“ in einer Karte (nur Story, soweit Platz ist) */
  notes?: ShareStat[]
  /** Buddy klein in der Hauptkarte */
  buddy?: boolean
}

const WD = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So']

/** Montag der Woche eines Datums (YYYY-MM-DD). */
export function mondayOf(day: string): string {
  const [y, m, d] = day.split('-').map(Number)
  const wd = (new Date(Date.UTC(y, m - 1, d)).getUTCDay() + 6) % 7
  return shiftDate(day, -wd)
}

/** Woche Mo–So rund um `day`: trainiert ja/nein, `day` selbst hervorgehoben. */
export function weekShape(day: string, trained: Iterable<string>): ShareWeekDay[] {
  const set = new Set(trained)
  const mon = mondayOf(day)
  return WD.map((label, i) => {
    const d = shiftDate(mon, i)
    return { label, done: set.has(d), today: d === day }
  })
}

/** Training (Abschluss, Verlauf): Volumen groß, Woche als Säulen, Minuten/Sätze/Übungen. */
export function workoutCard(c: ShareContent, week: ShareWeekDay[] | null): ShareCard {
  const f = c.facts
  const big = f
    ? { label: 'Bewegt', ...volumeParts(f.volumeKg) }
    : { label: c.stats[0]?.label ?? 'Training', value: c.stats[0]?.value ?? c.bigNumber }
  const stats: ShareStat[] = f
    ? [
        ...(f.minutes != null && f.minutes > 0 && f.minutes < 300 ? [{ value: `${f.minutes}`, label: 'Minuten' }] : []),
        { value: `${f.sets}`, label: f.sets === 1 ? 'Satz' : 'Sätze' },
        { value: `${f.exercises}`, label: f.exercises === 1 ? 'Übung' : 'Übungen' },
      ]
    : c.stats.slice(1)
  const done = week ? week.filter((d) => d.done).length : 0
  const streak = f?.weekStreak ?? 0
  const shapeNote =
    streak >= 2
      ? `${streak} Wochen in Folge`
      : done > 0
        ? `${count(done, 'Training', 'Trainings')} in dieser Woche`
        : null
  return {
    kicker: c.title === 'Training' ? c.dateLabel : `Training · ${c.dateLabel}`,
    title: c.title,
    subtitle: c.headline,
    big,
    shape: week ? { kind: 'week', days: week } : null,
    shapeNote,
    stats: stats.slice(0, 3),
    notes: c.record ? [{ label: 'Rekord', value: c.record }] : [],
    buddy: true,
  }
}

/** Das Nötige aus dem Monats-Rückblick (siehe monthRecap.ts). */
export interface MonthCardInput {
  monthName: string
  sessions: number
  volume: number
  prs: number
  weekStreak: number
  topExercise: string | null
  loggedDays: number
  proteinDays: number
  weightChange: number | null
  /** jeder Tag des Monats (siehe monthDays) */
  days: ShareDayState[]
}

/** Monats-Rückblick: Trainings groß, jeder Tag des Monats als Segment (trainiert = Akzent). */
export function monthCard(r: MonthCardInput, nutrition: boolean): ShareCard {
  const [month, year] = r.monthName.split(' ')
  const vol = volumeParts(r.volume)
  const stats: ShareStat[] = [
    { value: `${vol.value} ${vol.unit}`, label: 'bewegt' },
    { value: `${r.prs}`, label: r.prs === 1 ? 'Rekord' : 'Rekorde' },
    { value: `${r.weekStreak}`, label: 'Wochen-Serie' },
  ]
  if (nutrition) {
    stats.push({ value: `${r.loggedDays}`, label: r.loggedDays === 1 ? 'Tag getrackt' : 'Tage getrackt' })
    stats.push({ value: `${r.proteinDays}×`, label: 'Eiweißziel' })
  }
  const notes: ShareStat[] = []
  if (r.topExercise) notes.push({ label: 'Lieblingsübung', value: r.topExercise })
  if (r.weightChange !== null && r.weightChange !== 0)
    notes.push({
      label: 'Gewicht',
      value: `${r.weightChange > 0 ? '+' : '−'}${Math.abs(r.weightChange).toLocaleString('de-DE')} kg`,
    })
  const n = r.days.length
  return {
    kicker: year ? `Mein Monat · ${year}` : 'Mein Monat',
    title: month ?? r.monthName,
    subtitle: r.sessions > 0 ? null : 'Neuer Monat, neues Glück.',
    big: { label: r.sessions === 1 ? 'Training' : 'Trainings', value: `${r.sessions}` },
    shape: n
      ? {
          kind: 'days',
          days: r.days,
          labels: [
            { index: 0, text: '1.' },
            { index: 14, text: '15.' },
            { index: n - 1, text: `${n}.` },
          ],
        }
      : null,
    shapeNote: null,
    stats,
    notes,
    buddy: true,
  }
}

/** Jeder Tag eines Monats: trainiert, nicht trainiert oder (nach `today`) noch nicht da. */
export function monthDays(month: string, sessionDays: Iterable<string>, today?: string): ShareDayState[] {
  const [y, m] = month.split('-').map(Number)
  const n = new Date(y, m, 0).getDate()
  const set = new Set(sessionDays)
  return Array.from({ length: n }, (_, i) => {
    const d = `${month}-${String(i + 1).padStart(2, '0')}`
    return set.has(d) ? 'done' : today && d > today ? 'later' : 'open'
  })
}

/** Level-up: Level groß, die letzten Stufen als ansteigende Säulen. */
export function levelCard(i: {
  level: number
  sessions: number
  xp: number
  rank?: string | null
  label?: string
  date?: Date
}): ShareCard {
  const from = Math.max(1, i.level - 7)
  const steps = Array.from({ length: i.level - from + 1 }, (_, k) => from + k)
  const stats: ShareStat[] = [
    { value: i.sessions.toLocaleString('de-DE'), label: i.sessions === 1 ? 'Training' : 'Trainings' },
    { value: i.xp.toLocaleString('de-DE'), label: 'XP' },
  ]
  if (i.rank) stats.push({ value: i.rank, label: 'Rang' })
  return {
    kicker: (i.date ?? new Date()).toLocaleDateString('de-DE', { weekday: 'short', day: 'numeric', month: 'long' }),
    title: 'Neues Level',
    subtitle: 'Weiter geht’s.',
    big: { label: i.label ?? 'Buddy-Level', value: `${i.level}` },
    // Treppe: jede Stufe eine Säule, die neue im Akzent
    shape:
      steps.length >= 2 ? { kind: 'bars', values: steps.map((_, k) => k + 1), labels: steps.map((l) => `${l}`) } : null,
    shapeNote: null,
    stats,
    notes: [],
    buddy: true,
  }
}

// ================================================================ Format & Farben

/** Name der App auf Bildern und in geteilten Texten. */
export const SHARE_BRAND = 'Fitness Buddy'

export const SHARE_W = 1080

export function shareSize(format: ShareFormat): { w: number; h: number } {
  return format === 'story' ? { w: SHARE_W, h: 1920 } : { w: SHARE_W, h: SHARE_W }
}

/** Dateiname ohne Sonderzeichen, z. B. „training-2026-12-12-story.png“. */
export function shareFilename(base: string, format: ShareFormat | 'durchsichtig'): string {
  const clean =
    base
      .toLowerCase()
      .replace(/ä/g, 'ae')
      .replace(/ö/g, 'oe')
      .replace(/ü/g, 'ue')
      .replace(/ß/g, 'ss')
      .replace(/[^a-z0-9-]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'fitness'
  return `${clean}-${format}.png`
}

export interface SharePalette {
  ground: string
  card: string
  text: string
  muted: string
  label: string
  line: string
  hero: string
  onHero: string
  onHeroMuted: string
  /** leere Säulen/Spur in der Hauptkarte */
  track: string
  /** Ringlinien der Hauptkarte */
  rings: string
  accent: string
  onAccent: string
}

const rgb = (triple: string, a = 1) => {
  const p = triple
    .trim()
    .split(/[\s,]+/)
    .map(Number)
  return a < 1 ? `rgba(${p[0]}, ${p[1]}, ${p[2]}, ${a})` : `rgb(${p[0]}, ${p[1]}, ${p[2]})`
}

/**
 * Farben wie in der App: hell = grauer Grund, weiße Karten, schwarze Hauptkarte;
 * dunkel = schwarzer Grund, Karten #161618, Hauptkarte Graphit (drei Stufen).
 * `accent`/`onAccent` als „r g b“.
 */
export function sharePalette(theme: ShareTheme, accent: string, onAccent = '255 255 255'): SharePalette {
  const base = { accent: rgb(accent), onAccent: rgb(onAccent) }
  if (theme === 'light')
    return {
      ...base,
      ground: rgb('242 242 244'),
      card: rgb('255 255 255'),
      text: rgb('17 17 19'),
      muted: rgb('107 107 116'),
      label: rgb('140 140 150'),
      line: rgb('17 17 19', 0.08),
      hero: rgb('17 17 19'),
      onHero: rgb('255 255 255'),
      onHeroMuted: rgb('255 255 255', 0.6),
      track: rgb('255 255 255', 0.14),
      rings: rgb('255 255 255', 0.075),
    }
  return {
    ...base,
    ground: rgb('0 0 0'),
    card: rgb('22 22 24'),
    text: rgb('244 244 245'),
    muted: rgb('156 156 165'),
    label: rgb('118 118 128'),
    line: rgb('255 255 255', 0.08),
    hero: rgb('50 50 56'),
    onHero: rgb('244 244 245'),
    onHeroMuted: rgb('244 244 245', 0.6),
    track: rgb('255 255 255', 0.12),
    rings: rgb('255 255 255', 0.06),
  }
}

// ================================================================ Aufteilung

export interface Box {
  x: number
  y: number
  w: number
  h: number
}

export interface ShareLayout {
  w: number
  h: number
  pad: number
  /** Kopf: Beschriftung, Titel, ggf. Unterzeile */
  head: Box
  subtitle: boolean
  /** Hauptkarte */
  hero: Box
  heroPad: number
  /** Kennzahlen-Kacheln, Zeile für Zeile */
  stats: Box[][]
  /** Karte mit „Beschriftung – Wert“-Zeilen (leer = keine) */
  notes: Box | null
  noteCount: number
  /** App-Name klein */
  brand: Box
  radius: { hero: number; card: number }
  font: { kicker: number; title: number; subtitle: number; label: number; big: number; note: number; stat: number }
  buddy: number
  shapeH: number
}

/** Story: Inhalte im sicheren Bereich (oben/unten liegen Profil- und Antwortleiste der Apps). */
export const STORY_SAFE = { top: 200, bottom: 1730 }

const GAP = 24
/** Platz für den App-Namen unter den Inhalten (Story). */
const BRAND_BLOCK = 96
/** Kleinste Höhe der Hauptkarte in der Story – sonst entfallen Notizen. */
export const HERO_MIN = 560

/** Wo was im Bild liegt. Story zeigt bis zu 6 Kennzahlen und Notizen, soweit Platz ist; Quadrat 3 ohne Notizen. */
export function shareLayout(format: ShareFormat, card: Pick<ShareCard, 'stats' | 'notes' | 'subtitle'>): ShareLayout {
  const { w, h } = shareSize(format)
  if (format === 'square') {
    const pad = 60
    const statH = 196
    const head: Box = { x: pad, y: pad, w: w - 2 * pad, h: 150 }
    const statsY = h - pad - statH
    const heroY = head.y + head.h + GAP
    const n = Math.min(3, card.stats.length)
    const hero: Box = { x: pad, y: heroY, w: w - 2 * pad, h: (n ? statsY - GAP : h - pad) - heroY }
    return {
      w,
      h,
      pad,
      head,
      subtitle: false,
      hero,
      heroPad: 48,
      stats: n ? [row(pad, statsY, w - 2 * pad, statH, n)] : [],
      notes: null,
      noteCount: 0,
      brand: { x: pad, y: pad, w: w - 2 * pad, h: 44 },
      radius: { hero: 72, card: 56 },
      font: { kicker: 28, title: 78, subtitle: 0, label: 28, big: 200, note: 0, stat: 64 },
      buddy: 170,
      shapeH: 150,
    }
  }

  const pad = 72
  const statH = 210
  const noteH = 104
  const subtitle = !!card.subtitle
  const headH = subtitle ? 260 : 196
  const stats = card.stats.slice(0, 6)
  const rows = stats.length > 3 ? 2 : stats.length ? 1 : 0
  const avail = STORY_SAFE.bottom - STORY_SAFE.top - BRAND_BLOCK
  const statsH = rows ? GAP + rows * statH + (rows - 1) * GAP : 0
  const fixed = headH + GAP + statsH
  // Die Hauptkarte bekommt den Platz; Notizen nur, solange sie mindestens HERO_MIN hoch bleibt
  let noteCount = Math.min(3, card.notes?.length ?? 0)
  while (noteCount > 0 && avail - fixed - (GAP + noteCount * noteH) < HERO_MIN) noteCount--
  const notesH = noteCount ? GAP + noteCount * noteH : 0
  const heroH = Math.min(860, avail - fixed - notesH)
  // Alles zusammen senkrecht mittig im sicheren Bereich
  const total = fixed + heroH + notesH
  let y = STORY_SAFE.top + Math.max(0, Math.round((avail - total) / 2))
  const head: Box = { x: pad, y, w: w - 2 * pad, h: headH }
  y += headH + GAP
  const hero: Box = { x: pad, y, w: w - 2 * pad, h: heroH }
  y += heroH
  const half = Math.ceil(stats.length / 2)
  const parts = rows === 2 ? [stats.slice(0, half), stats.slice(half)] : rows ? [stats] : []
  const statRows = parts.map((part) => {
    y += GAP
    const r = row(pad, y, w - 2 * pad, statH, part.length)
    y += statH
    return r
  })
  let notes: Box | null = null
  if (noteCount) {
    y += GAP
    notes = { x: pad, y, w: w - 2 * pad, h: noteCount * noteH }
    y += noteCount * noteH
  }
  return {
    w,
    h,
    pad,
    head,
    subtitle,
    hero,
    heroPad: 60,
    stats: statRows,
    notes,
    noteCount,
    brand: { x: pad, y: y + 48, w: w - 2 * pad, h: 48 },
    radius: { hero: 80, card: 60 },
    font: { kicker: 32, title: 112, subtitle: 44, label: 30, big: 280, note: 40, stat: 72 },
    buddy: 210,
    shapeH: 210,
  }
}

function row(x: number, y: number, w: number, h: number, n: number): Box[] {
  const tw = (w - (n - 1) * GAP) / n
  return Array.from({ length: n }, (_, i) => ({ x: x + i * (tw + GAP), y, w: tw, h }))
}

// ================================================================ Durchsichtig (Sticker)

/**
 * Kennzahlen fürs durchsichtige Bild: die große Zahl zuerst (mit Einheit), dann die übrigen – höchstens 4
 * Spalten nebeneinander, leere Werte fallen weg.
 */
export function stickerStats(card: Pick<ShareCard, 'big' | 'stats'>): ShareStat[] {
  const big = { label: card.big.label, value: card.big.unit ? `${card.big.value} ${card.big.unit}` : card.big.value }
  return [big, ...card.stats].filter((s) => s.value.trim() !== '').slice(0, 4)
}

/** Eine dezente Zeile unter den Zahlen (z. B. „Rekord · Bankdrücken 100 kg“), sonst die Zeile zur Form. */
export function stickerNote(card: Pick<ShareCard, 'notes' | 'shapeNote'>): string | null {
  const n = card.notes?.[0]
  if (n) return `${n.label} · ${n.value}`
  return card.shapeNote?.trim() || null
}
