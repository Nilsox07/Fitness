// Format erkennen und passend lesen. Eine Datei (CSV/TXT) oder eine ZIP mit mehreren CSV-Dateien
// (MyFitnessPal: Ernährung + Gewicht) → ein gemeinsames Import-Ergebnis.
// Unbekannte Dateien: Spalten raten und den Nutzer zuordnen lassen (generischer Rückfall).
// Reine Logik – getestet in importers.test.ts.

import { readTable, type CsvTable } from './csv'
import { decodeText } from './decode'
import { columnsComplete, guessColumns, looksLikeWeights, parseGeneric, type GenericColumns } from './generic'
import { isFitNotes, parseFitNotes } from './fitnotes'
import { isHevy, parseHevy } from './hevy'
import {
  isCronometerBiometrics,
  isCronometerServings,
  isMfpNutrition,
  parseCronometer,
  parseCronometerBiometrics,
  parseMfp,
} from './nutrition'
import { isStrong, parseStrong } from './strong'
import { mergeImports, type ParseOptions, type ParsedImport, type SourceId } from './types'
import { ZipError, isZip, readZip } from './zip'

export type FileResult =
  | { status: 'ok'; data: ParsedImport }
  /** Unbekanntes Format: Spalten zuordnen lassen */
  | { status: 'columns'; table: CsvTable; guess: GenericColumns }
  | { status: 'error'; message: string }

/** Welche App steckt hinter diesen Spalten? null = unbekannt. */
export function detectSource(headers: readonly string[]): SourceId | null {
  if (isStrong(headers)) return 'strong'
  if (isHevy(headers)) return 'hevy'
  if (isMfpNutrition(headers)) return 'mfp'
  if (isCronometerServings(headers)) return 'cronometer'
  if (isFitNotes(headers)) return 'fitnotes'
  if (isCronometerBiometrics(headers) || looksLikeWeights(headers)) return 'weight'
  return null
}

/** Tabelle lesen; `columns` erzwingt die generische Zuordnung (z. B. nach Auswahl durch den Nutzer). */
export function parseTable(t: CsvTable, o: ParseOptions = {}, columns?: GenericColumns): FileResult {
  if (!t.headers.length || !t.rows.length) return { status: 'error', message: 'Die Datei ist leer.' }
  if (columns) return finish(parseGeneric(t, columns, o))
  switch (detectSource(t.headers)) {
    case 'strong':
      return finish(parseStrong(t, o))
    case 'hevy':
      return finish(parseHevy(t, o))
    case 'mfp':
      return finish(parseMfp(t))
    case 'cronometer':
      return finish(parseCronometer(t))
    case 'fitnotes':
      return finish(parseFitNotes(t, o))
    case 'weight':
      return finish(
        isCronometerBiometrics(t.headers) ? parseCronometerBiometrics(t) : parseGeneric(t, guessColumns(t.headers), o),
      )
    default:
      return { status: 'columns', table: t, guess: guessColumns(t.headers) }
  }
}

function finish(data: ParsedImport): FileResult {
  if (data.workouts.length || data.weights.length || data.foods.length) return { status: 'ok', data }
  return { status: 'error', message: 'In der Datei stehen keine Einträge, die wir lesen können.' }
}

/** Generische Zuordnung prüfen und lesen. */
export function parseWithColumns(t: CsvTable, columns: GenericColumns, o: ParseOptions = {}): FileResult {
  if (!columnsComplete(columns)) return { status: 'error', message: 'Bitte wähle die Pflicht-Spalten aus.' }
  return parseTable(t, o, columns)
}

const MAX_BYTES = 80 * 1024 * 1024

/** Datei (Inhalt als Bytes) lesen – CSV/TXT oder ZIP mit CSV-Dateien darin. */
export async function readImportFile(name: string, bytes: Uint8Array, o: ParseOptions = {}): Promise<FileResult> {
  if (bytes.length === 0) return { status: 'error', message: 'Die Datei ist leer.' }
  if (bytes.length > MAX_BYTES) return { status: 'error', message: 'Die Datei ist zu groß (über 80 MB).' }
  if (/\.(xlsx|xls|numbers|pdf|json)$/i.test(name)) return NOT_CSV
  if (isZip(bytes)) {
    try {
      const entries = readZip(bytes).filter((e) => /\.(csv|txt)$/i.test(e.name) && !/(^|\/)(__MACOSX|\.)/.test(e.name))
      if (!entries.length) return { status: 'error', message: 'In der ZIP-Datei ist keine CSV-Datei.' }
      const results: FileResult[] = []
      for (const e of entries) results.push(parseTable(readTable(decodeText(await e.read())), o))
      const ok = results.flatMap((r) => (r.status === 'ok' ? [r.data] : []))
      if (ok.length) return { status: 'ok', data: mergeImports(ok) }
      const cols = results.find((r) => r.status === 'columns')
      return cols ?? results[0]
    } catch (e) {
      return {
        status: 'error',
        message: e instanceof ZipError ? e.message : 'ZIP bitte erst entpacken und die CSV-Datei wählen.',
      }
    }
  }
  if (looksBinary(bytes)) return NOT_CSV
  return parseTable(readTable(decodeText(bytes)), o)
}

const NOT_CSV: FileResult = {
  status: 'error',
  message: 'Bitte wähle eine CSV-Datei (in Excel: „Speichern unter“ → CSV).',
}

function looksBinary(bytes: Uint8Array): boolean {
  if (bytes[0] === 0xff || bytes[0] === 0xfe) return false // UTF-16-BOM
  const n = Math.min(bytes.length, 2000)
  let zeros = 0
  for (let i = 0; i < n; i++) if (bytes[i] === 0) zeros++
  return zeros > n / 20
}
