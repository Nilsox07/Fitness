// Text einer Export-Datei richtig dekodieren: UTF-8 (mit/ohne BOM), UTF-16 (Excel „Unicode-Text“),
// sonst Windows-1252 (ältere Excel-Exporte mit Umlauten). Reine Logik – getestet in importers.test.ts.

export function decodeText(bytes: Uint8Array): string {
  if (bytes[0] === 0xff && bytes[1] === 0xfe) return new TextDecoder('utf-16le').decode(bytes.subarray(2))
  if (bytes[0] === 0xfe && bytes[1] === 0xff) return new TextDecoder('utf-16be').decode(bytes.subarray(2))
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes).replace(/^﻿/, '')
  } catch {
    return new TextDecoder('windows-1252').decode(bytes)
  }
}
