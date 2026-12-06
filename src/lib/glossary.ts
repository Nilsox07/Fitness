// Fachwörter in einem Satz – erscheinen per InfoTip dort, wo sie zum ersten Mal wichtig sind.
export const GLOSSARY = {
  drop: 'Dropsatz: direkt nach einem Satz mit weniger Gewicht weitermachen – ohne Pause, bis nichts mehr geht.',
  warmup: 'Aufwärmsatz: leichter Satz vorab, zählt nicht für Rekorde und Volumen.',
  superset: 'Supersatz: zwei Übungen im Wechsel, die Pause kommt erst nach beiden.',
  volume: 'Volumen: Gewicht × Wiederholungen aller Sätze zusammengezählt – ein Maß dafür, wie viel du bewegt hast.',
  oneRm: '1RM: das geschätzte Gewicht, das du genau einmal schaffen würdest.',
} as const

export type GlossaryKey = keyof typeof GLOSSARY
