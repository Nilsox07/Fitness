// Datumsangaben aus Exporten robust lesen: ISO („2024-01-15 07:31:22“, mit Zeitzone), deutsch („15.01.2024“),
// US/EU mit Schrägstrich, Monatsnamen („15 Jan 2024, 18:30“, „Jan 15, 2024 6:30 PM“, „15. Januar 2024“).
// Ob „03/04/2024“ der 3. April oder der 4. März ist, entscheidet `detectDateOrder` über alle Werte einer Spalte.
// Reine Logik – getestet in dates.test.ts.

export type DateOrder = 'dmy' | 'mdy'

export interface DateTime {
  /** YYYY-MM-DD */
  date: string
  /** HH:MM:SS (lokal) oder null */
  time: string | null
}

const MONTHS: Record<string, number> = {
  jan: 1,
  januar: 1,
  january: 1,
  jän: 1,
  jaen: 1,
  feb: 2,
  februar: 2,
  february: 2,
  mar: 3,
  mär: 3,
  maer: 3,
  märz: 3,
  maerz: 3,
  march: 3,
  apr: 4,
  april: 4,
  may: 5,
  mai: 5,
  jun: 6,
  juni: 6,
  june: 6,
  jul: 7,
  juli: 7,
  july: 7,
  aug: 8,
  august: 8,
  sep: 9,
  sept: 9,
  september: 9,
  oct: 10,
  okt: 10,
  october: 10,
  oktober: 10,
  nov: 11,
  november: 11,
  dec: 12,
  dez: 12,
  december: 12,
  dezember: 12,
}

const pad = (n: number) => String(n).padStart(2, '0')

function valid(y: number, m: number, d: number): boolean {
  if (!(y >= 1970 && y <= 2100 && m >= 1 && m <= 12 && d >= 1 && d <= 31)) return false
  const dt = new Date(y, m - 1, d)
  return dt.getMonth() === m - 1 && dt.getDate() === d
}

function year(y: string): number {
  const n = Number(y)
  return y.length <= 2 ? (n < 70 ? 2000 + n : 1900 + n) : n
}

function time(h?: string, min?: string, sec?: string, ampm?: string): string | null {
  if (h == null || min == null) return null
  let hh = Number(h)
  const ap = ampm?.toLowerCase()
  if (ap === 'pm' && hh < 12) hh += 12
  if (ap === 'am' && hh === 12) hh = 0
  if (hh > 23 || Number(min) > 59) return null
  return `${pad(hh)}:${pad(Number(min))}:${pad(Number(sec ?? 0))}`
}

function make(y: number, m: number, d: number, t: string | null): DateTime | null {
  return valid(y, m, d) ? { date: `${y}-${pad(m)}-${pad(d)}`, time: t } : null
}

const TIME = String.raw`(?:[T,\s]+(\d{1,2})[:.h](\d{2})(?:[:.](\d{2}))?(?:[.,]\d+)?\s*(am|pm|a\.m\.|p\.m\.)?)?`
const ISO = new RegExp(
  String.raw`^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})` + TIME + String.raw`\s*(Z|[+-]\d{2}:?\d{2})?$`,
  'i',
)
const NUM = new RegExp(String.raw`^(\d{1,2})([./-])(\d{1,2})\2(\d{2}|\d{4})` + TIME + '$', 'i')

/** Ein Datum (mit Uhrzeit) lesen; null, wenn nichts Gültiges drinsteht. */
export function parseDateTime(raw: string | undefined | null, order: DateOrder = 'dmy'): DateTime | null {
  if (raw == null) return null
  const s = String(raw).trim().replace(/\s+/g, ' ')
  if (!s) return null

  const iso = s.match(ISO)
  if (iso) {
    const [, y, m, d, h, mi, se, ap, tz] = iso
    if (tz && h != null) {
      // Zeitpunkt mit Zeitzone → lokales Datum des Geräts
      const ms = Date.parse(
        `${y}-${pad(+m)}-${pad(+d)}T${pad(+h)}:${mi}:${se ?? '00'}${tz.length === 5 ? tz.slice(0, 3) + ':' + tz.slice(3) : tz}`,
      )
      if (Number.isFinite(ms)) {
        const dt = new Date(ms)
        return make(
          dt.getFullYear(),
          dt.getMonth() + 1,
          dt.getDate(),
          `${pad(dt.getHours())}:${pad(dt.getMinutes())}:${pad(dt.getSeconds())}`,
        )
      }
    }
    return make(+y, +m, +d, time(h, mi, se, ap?.replace(/\./g, '')))
  }

  const num = s.match(NUM)
  if (num) {
    const [, a, sep, b, y, h, mi, se, ap] = num
    const A = Number(a)
    const B = Number(b)
    let dmy = sep === '.' ? true : order === 'dmy'
    if (A > 12 && B <= 12) dmy = true
    else if (B > 12 && A <= 12) dmy = false
    const [d, m] = dmy ? [A, B] : [B, A]
    return make(year(y), m, d, time(h, mi, se, ap?.replace(/\./g, '')))
  }

  // Monatsnamen: „15 Jan 2024, 18:30“, „Jan 15, 2024 6:30 PM“, „Mo., 15. Januar 2024“
  const lower = s.toLowerCase()
  const tm = lower.match(/(\d{1,2})[:.h](\d{2})(?:[:.](\d{2}))?\s*(am|pm)?(?![\d])/)
  let rest = lower
  let t: string | null = null
  if (tm && /:/.test(tm[0])) {
    t = time(tm[1], tm[2], tm[3], tm[4])
    rest = lower.replace(tm[0], ' ')
  }
  let month = 0
  for (const w of rest.split(/[^a-zäöü]+/)) {
    if (w && MONTHS[w] != null) {
      month = MONTHS[w]
      break
    }
  }
  if (!month) return null
  const nums = rest.match(/\d+/g) ?? []
  const y = nums.find((n) => n.length === 4)
  const d = nums.find((n) => n.length <= 2)
  if (!y || !d) return null
  return make(Number(y), month, Number(d), t)
}

/**
 * Reihenfolge Tag/Monat für eine ganze Spalte bestimmen: Werte über 12 verraten sie.
 * Ohne Hinweis: Punkt/Bindestrich = Tag zuerst (deutsch), Schrägstrich = Monat zuerst (US-Apps).
 */
export function detectDateOrder(samples: readonly string[]): DateOrder {
  let slash = false
  for (const raw of samples) {
    const m = String(raw ?? '')
      .trim()
      .match(/^(\d{1,2})([./-])(\d{1,2})\2\d{2,4}/)
    if (!m) continue
    if (Number(m[1]) > 12) return 'dmy'
    if (Number(m[3]) > 12) return 'mdy'
    if (m[2] === '/') slash = true
  }
  return slash ? 'mdy' : 'dmy'
}

/**
 * Trainings-Tag wie in der App: Ein Training, das nach Mitternacht, aber vor dem Tageswechsel (z. B. 4 Uhr)
 * startet, gehört noch zum Vortag.
 */
export function trainingDate(dt: DateTime, cutoffH = 4): string {
  if (!dt.time || cutoffH <= 0) return dt.date
  const h = Number(dt.time.slice(0, 2))
  if (h >= cutoffH) return dt.date
  const [y, m, d] = dt.date.split('-').map(Number)
  const prev = new Date(y, m - 1, d - 1)
  return `${prev.getFullYear()}-${pad(prev.getMonth() + 1)}-${pad(prev.getDate())}`
}

const MONTH_SHORT = ['Jan', 'Feb', 'Mär', 'Apr', 'Mai', 'Jun', 'Jul', 'Aug', 'Sep', 'Okt', 'Nov', 'Dez']

/** „Jan 2024 – Dez 2026“ bzw. „Mär 2024“ (gleicher Monat). */
export function monthRange(first: string | null, last: string | null): string {
  if (!first || !last) return ''
  const fmt = (d: string) => `${MONTH_SHORT[Number(d.slice(5, 7)) - 1]} ${d.slice(0, 4)}`
  const a = fmt(first)
  const b = fmt(last)
  return a === b ? a : `${a} – ${b}`
}

/** Lokale Zeit „YYYY-MM-DD“ + „HH:MM:SS“ → ISO-Zeitpunkt (UTC). */
export function localIso(date: string, t: string | null): string {
  const [y, m, d] = date.split('-').map(Number)
  const [hh, mm, ss] = (t ?? '12:00:00').split(':').map(Number)
  return new Date(y, m - 1, d, hh, mm, ss || 0).toISOString()
}
