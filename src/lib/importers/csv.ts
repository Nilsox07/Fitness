// CSV lesen – robust für Exporte anderer Apps: Komma, Semikolon oder Tab als Trenner, Anführungszeichen
// mit Zeilenumbrüchen darin, Byte-Order-Mark, Kommentarzeilen (#) wie bei Libra.
// Dazu Zahlen mit Dezimalkomma/Tausenderpunkt, Dauer-Angaben und Einheiten aus Spaltennamen.
// Reine Logik – getestet in csv.test.ts.

export type Delimiter = ',' | ';' | '\t'

export interface CsvTable {
  headers: string[]
  rows: string[][]
  delimiter: Delimiter
  /** Kommentarzeilen vor der Kopfzeile (ohne #), z. B. „Units:kg“ */
  comments: string[]
}

export function stripBom(s: string): string {
  return s.charCodeAt(0) === 0xfeff ? s.slice(1) : s
}

/** Zeichen außerhalb von Anführungszeichen in den ersten Zeilen zählen und den häufigsten, gleichmäßigen Trenner wählen. */
export function detectDelimiter(text: string): Delimiter {
  const lines: string[] = []
  let cur = ''
  let quoted = false
  for (let i = 0; i < text.length && lines.length < 8; i++) {
    const c = text[i]
    if (c === '"') quoted = !quoted
    if (!quoted && (c === '\n' || c === '\r')) {
      if (cur.trim() && !cur.trimStart().startsWith('#')) lines.push(cur)
      cur = ''
      continue
    }
    cur += c
  }
  if (cur.trim() && lines.length < 8) lines.push(cur)
  const count = (line: string, d: string) => {
    let n = 0
    let q = false
    for (const c of line) {
      if (c === '"') q = !q
      else if (!q && c === d) n++
    }
    return n
  }
  let best: Delimiter = ','
  let bestScore = -1
  for (const d of [',', ';', '\t'] as Delimiter[]) {
    const counts = lines.map((l) => count(l, d))
    const head = counts[0] ?? 0
    if (head === 0) continue
    // gleiche Anzahl in vielen Zeilen = echter Trenner (Dezimalkommas schwanken)
    const same = counts.filter((c) => c === head).length
    const score = same * 100 + head
    if (score > bestScore) {
      best = d
      bestScore = score
    }
  }
  return best
}

/** CSV nach RFC 4180 (plus Varianten) in Zeilen und Zellen zerlegen. Leere Zeilen fallen weg. */
export function parseCsv(text: string, delimiter: Delimiter = detectDelimiter(text)): string[][] {
  const rows: string[][] = []
  let row: string[] = []
  let cell = ''
  let quoted = false
  let wasQuoted = false
  const src = stripBom(text)
  const pushCell = () => {
    row.push(wasQuoted ? cell : cell.trim())
    cell = ''
    wasQuoted = false
  }
  const pushRow = () => {
    pushCell()
    if (row.some((c) => c !== '')) rows.push(row)
    row = []
  }
  for (let i = 0; i < src.length; i++) {
    const c = src[i]
    if (quoted) {
      if (c === '"') {
        if (src[i + 1] === '"') {
          cell += '"'
          i++
        } else quoted = false
      } else cell += c
      continue
    }
    if (c === '"' && cell.trim() === '') {
      cell = ''
      quoted = true
      wasQuoted = true
    } else if (c === delimiter) pushCell()
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && src[i + 1] === '\n') i++
      pushRow()
    } else if (!(wasQuoted && (c === ' ' || c === '\t'))) cell += c
  }
  if (cell !== '' || row.length) pushRow()
  return rows
}

/** Tabelle mit Kopfzeile lesen. Kommentarzeilen (#) davor werden gesammelt; enthält die letzte den Trenner, ist sie die Kopfzeile. */
export function readTable(text: string): CsvTable {
  const src = stripBom(text)
  const delimiter = detectDelimiter(src)
  const comments: string[] = []
  const lines = src.split(/\r\n|\n|\r/)
  let start = 0
  while (start < lines.length && (lines[start].trim() === '' || lines[start].trimStart().startsWith('#'))) {
    const l = lines[start].trim()
    if (l) comments.push(l.replace(/^#+\s*/, ''))
    start++
  }
  let rows = parseCsv(lines.slice(start).join('\n'), delimiter)
  let headers: string[]
  const last = comments[comments.length - 1]
  if (last && last.includes(delimiter) && !looksLikeData(last.split(delimiter))) {
    headers = parseCsv(last, delimiter)[0] ?? []
    comments.pop()
  } else {
    headers = rows[0] ?? []
    rows = rows.slice(1)
  }
  return { headers: headers.map((h) => stripBom(h).trim()), rows, delimiter, comments }
}

function looksLikeData(cells: string[]): boolean {
  return cells.filter((c) => /^\s*-?\d/.test(c)).length > cells.length / 2
}

// ---------------------------------------------------------------------------
// Spalten finden
// ---------------------------------------------------------------------------

/** Spaltenname vereinheitlichen: klein, Umlaute bleiben, Unterstrich/Satzzeichen → Leerzeichen. */
export function normHeader(h: string): string {
  return h
    .toLowerCase()
    .replace(/[_\-./]+/g, ' ')
    .replace(/\s*\(\s*/g, ' (')
    .replace(/\s*\)\s*/g, ') ')
    .replace(/[^a-z0-9äöüß%()# ]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

/**
 * Index der ersten passenden Spalte: erst exakte Namen (in der Reihenfolge der Kandidaten),
 * dann Spalten, die mit einem Kandidaten beginnen und danach eine Einheit tragen („weight (kg)“).
 * -1 = nicht gefunden.
 */
export function findCol(headers: readonly string[], candidates: readonly string[]): number {
  const hs = headers.map(normHeader)
  for (const c of candidates) {
    const i = hs.indexOf(normHeader(c))
    if (i >= 0) return i
  }
  for (const c of candidates) {
    const n = normHeader(c)
    const i = hs.findIndex(
      (h) => h.startsWith(n + ' (') || (h.startsWith(n + ' ') && UNIT_WORD.test(h.slice(n.length + 1))),
    )
    if (i >= 0) return i
  }
  return -1
}

const UNIT_WORD = /^(kg|kgs|lb|lbs|km|mi|miles|m|meters|metres|g|mg|kcal|s|sec|secs|seconds|min)$/

/** Einheit aus dem Spaltennamen: „Weight (lbs)“ → „lbs“, „weight_kg“ → „kg“. */
export function unitOf(header: string | undefined): string | null {
  if (!header) return null
  const h = header.toLowerCase()
  const paren = h.match(/\(([^)]+)\)/)
  if (paren) return paren[1].trim()
  const suffix = h.match(/[_\s](kg|kgs|lb|lbs|km|mi|miles|m|meters|metres|g|mg|kcal)$/)
  return suffix ? suffix[1] : null
}

export type WeightUnit = 'kg' | 'lbs'

/** Gewichts-Einheit aus einer Einheit (null = unbekannt). */
export function weightUnitOf(unit: string | null): WeightUnit | null {
  if (!unit) return null
  if (/^(lb|lbs|pounds?|pfund)$/.test(unit)) return 'lbs'
  if (/^(kg|kgs|kilo|kilogramm?)$/.test(unit)) return 'kg'
  return null
}

const LB = 0.45359237

/** In kg umrechnen und auf zwei Nachkommastellen runden. */
export function toKg(v: number, unit: WeightUnit): number {
  return Math.round((unit === 'lbs' ? v * LB : v) * 100) / 100
}

/** Faktor für Strecken in Metern: „km“ → 1000, „mi“ → 1609,34 … (unbekannt = `fallback`). */
export function metersPer(unit: string | null, fallback = 1000): number {
  if (!unit) return fallback
  if (/^(m|meter|meters|metres|metre)$/.test(unit)) return 1
  if (/^(km|kms|kilometer|kilometers|kilometres)$/.test(unit)) return 1000
  if (/^(mi|mile|miles|meilen?)$/.test(unit)) return 1609.344
  if (/^(yd|yds|yards?)$/.test(unit)) return 0.9144
  if (/^(ft|feet)$/.test(unit)) return 0.3048
  return fallback
}

// ---------------------------------------------------------------------------
// Zahlen & Dauer
// ---------------------------------------------------------------------------

export type DecimalMark = ',' | '.'

/** Dezimalzeichen einer Datei schätzen: eindeutige Komma-Dezimalen („60,5“, „1.234,5“) → Komma. */
export function detectDecimal(cells: readonly string[], fallback: DecimalMark = '.'): DecimalMark {
  let comma = 0
  let dot = 0
  for (const raw of cells) {
    const c = raw.trim()
    if (/^-?\d+,\d{1,2}(?!\d)/.test(c) || /^-?\d{1,3}(\.\d{3})+,\d+$/.test(c)) comma++
    else if (/^-?\d+\.\d{1,2}(?!\d)/.test(c) || /^-?\d{1,3}(,\d{3})+\.\d+$/.test(c)) dot++
  }
  return comma > dot ? ',' : dot > comma ? '.' : fallback
}

/**
 * Zahl lesen: „60,5“, „1.234,5“, „1,234.5“, „80 kg“, „  “ → null.
 * Mehrdeutiges („1,234“ / „1.234“) entscheidet das Dezimalzeichen der Datei.
 */
export function parseNum(raw: string | undefined | null, mark: DecimalMark = '.'): number | null {
  if (raw == null) return null
  const m = String(raw)
    .replace(/[\s  ']/g, '')
    .match(/^[+-]?[\d.,]*\d[\d.,]*/)
  if (!m) return null
  let s = m[0]
  const lastComma = s.lastIndexOf(',')
  const lastDot = s.lastIndexOf('.')
  if (lastComma >= 0 && lastDot >= 0) {
    // beides: das letzte Zeichen ist das Dezimalzeichen
    s = lastComma > lastDot ? s.replace(/\./g, '').replace(',', '.') : s.replace(/,/g, '')
  } else if (lastComma >= 0) {
    const parts = s.split(',')
    if (parts.length > 2) s = parts.join('')
    else if (parts[1].length === 3 && mark === '.') s = parts.join('')
    else s = parts.join('.')
  } else if (lastDot >= 0) {
    const parts = s.split('.')
    if (parts.length > 2) s = parts.join('')
    else if (parts[1].length === 3 && mark === ',') s = parts.join('')
  }
  const n = Number(s)
  return Number.isFinite(n) ? n : null
}

/**
 * Dauer in Sekunden: „1h 2m“, „45m“, „1 h 5 min“, „30s“, „1:02:03“, „45:30“ (mm:ss), „1800“ (Sekunden).
 * `plainUnit` sagt, was eine reine Zahl bedeutet.
 */
export function parseDuration(raw: string | undefined | null, plainUnit: 's' | 'min' = 's'): number | null {
  if (raw == null) return null
  const s = String(raw).trim().toLowerCase()
  if (!s) return null
  const clock = s.match(/^(\d+):(\d{1,2})(?::(\d{1,2}))?(?:[.,]\d+)?$/)
  if (clock) {
    const [a, b, c] = [Number(clock[1]), Number(clock[2]), clock[3] != null ? Number(clock[3]) : null]
    return c != null ? a * 3600 + b * 60 + c : a * 60 + b
  }
  if (/[a-z]/.test(s)) {
    let total = 0
    let found = false
    const re =
      /(\d+(?:[.,]\d+)?)\s*(h|std|stunden?|hours?|hrs?|m|min|mins|minuten?|minutes?|s|sek|sec|secs|sekunden?|seconds?)\b/g
    for (const m of s.matchAll(re)) {
      found = true
      const v = Number(m[1].replace(',', '.'))
      const u = m[2]
      total += /^(h|std|stunde|stunden|hour|hours|hr|hrs)$/.test(u) ? v * 3600 : /^m/.test(u) ? v * 60 : v
    }
    return found ? Math.round(total) : null
  }
  const n = parseNum(s)
  if (n == null) return null
  return Math.round(plainUnit === 'min' ? n * 60 : n)
}
