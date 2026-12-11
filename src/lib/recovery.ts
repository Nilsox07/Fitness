// Erholungs-Regler: wie belastet ist der Körper noch von den letzten Tagen?
// 0 = erschöpft … 100 = ausgeruht. Funktioniert auch ohne Uhr (aus den Sätzen der App);
// mit Uhr zählen Ausdauer-Belastung und Schlaf mit. Reine Logik – getestet in recovery.test.ts.

export interface RecoveryInput {
  /** harte Sätze (ohne Aufwärmen) gestern / vorgestern */
  setsYesterday: number
  setsDayBefore: number
  /** übliche harte Sätze pro Training (Schnitt der letzten Wochen); 0 = unbekannt */
  typicalSets: number
  /** Ausdauer-Belastung (activityLoad) gestern / vorgestern; null = keine Uhr */
  cardioYesterday?: number | null
  cardioDayBefore?: number | null
  /** geschlafen / Schlafbedarf letzte Nacht (z. B. 0.85); null = unbekannt */
  sleepRatio?: number | null
}

export interface RecoveryBalance {
  /** 0 = erschöpft … 100 = ausgeruht */
  value: number
  label: 'Erschöpft' | 'Noch belastet' | 'Fast erholt' | 'Ausgeruht'
  /** kurze Begründung in einer Zeile */
  text: string
}

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v))

export function recoveryBalance(i: RecoveryInput): RecoveryBalance {
  const typical = Math.max(8, i.typicalSets || 0)
  // Belastung in „Trainings-Einheiten“: ein übliches Training gestern = 1, vorgestern zählt halb
  const strength = (i.setsYesterday + i.setsDayBefore * 0.5) / typical
  // Ausdauer: ~60 Belastungspunkte entsprechen etwa einer harten Stunde
  const cardio = ((i.cardioYesterday ?? 0) + (i.cardioDayBefore ?? 0) * 0.5) / 60
  const strain = strength + cardio * 0.8
  let value = 100 - strain * 55
  // Zu wenig Schlaf bremst die Erholung
  if (i.sleepRatio != null && i.sleepRatio < 0.9) value -= clamp((0.9 - i.sleepRatio) * 120, 0, 25)
  value = Math.round(clamp(value, 5, 100))

  const label: RecoveryBalance['label'] =
    value < 30 ? 'Erschöpft' : value < 55 ? 'Noch belastet' : value < 80 ? 'Fast erholt' : 'Ausgeruht'

  const why: string[] = []
  if (i.setsYesterday > 0) why.push(`gestern ${i.setsYesterday} harte Sätze`)
  else if (i.setsDayBefore > 0) why.push(`vorgestern ${i.setsDayBefore} harte Sätze`)
  if ((i.cardioYesterday ?? 0) >= 20) why.push('gestern Ausdauer')
  if (i.sleepRatio != null && i.sleepRatio < 0.85) why.push('wenig Schlaf')
  const advice =
    value < 30
      ? 'heute lieber locker oder Pause'
      : value < 55
        ? 'leichtes Training oder andere Muskeln'
        : value < 80
          ? 'normales Training passt'
          : 'bereit für ein hartes Training'
  const text = why.length ? `${why.join(', ')} – ${advice}` : advice.charAt(0).toUpperCase() + advice.slice(1)
  return { value, label, text }
}

/** Übliche harte Sätze pro Trainingstag (Schnitt der Trainingstage im Zeitraum). */
export function typicalSetsPerSession(
  sets: readonly { date: string; set_type: string; reps: number | null }[],
): number {
  const byDay = new Map<string, number>()
  for (const s of sets) {
    if (s.set_type === 'warmup' || !(s.reps && s.reps > 0)) continue
    byDay.set(s.date, (byDay.get(s.date) ?? 0) + 1)
  }
  if (byDay.size === 0) return 0
  return Math.round([...byDay.values()].reduce((a, b) => a + b, 0) / byDay.size)
}
