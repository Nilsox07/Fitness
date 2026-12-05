// Technische Fehler verständlich auf Deutsch („Failed to fetch“ → „Keine Verbindung …“).
// Reine Logik – getestet in errorText.test.ts.

const NETWORK =
  /failed to fetch|networkerror|network request failed|load failed|fetch failed|err_internet|timeout|timed out|abort/i

/** Lesbare Meldung zu einem Fehler; `fallback`, wenn nichts Brauchbares drinsteht. */
export function errText(e: unknown, fallback = 'Etwas ist schiefgelaufen.'): string {
  const msg = e instanceof Error ? e.message : typeof e === 'string' ? e : ''
  if (!msg) return fallback
  if (NETWORK.test(msg)) return 'Keine Verbindung – bitte gleich nochmal versuchen.'
  if (/jwt|not authenticated|unauthorized|401/i.test(msg)) return 'Bitte melde dich neu an.'
  if (/rate limit|too many requests|429/i.test(msg)) return 'Gerade zu viele Anfragen – bitte kurz warten.'
  // Englische Rohtexte aus Bibliotheken nicht zeigen
  if (/^[\x20-\x7E]+$/.test(msg) && !/[äöüß]/i.test(msg) && /\b(the|is|of|failed|error|cannot|unexpected)\b/i.test(msg))
    return fallback
  return msg
}
