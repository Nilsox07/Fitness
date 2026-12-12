// Fortschritts-Zeitraffer aus Körperfotos: reine Logik (Reihenfolge, Gewicht zum Foto,
// Zeitachse mit Überblendung, Bildausschnitt, Videoformat) – ohne DOM, testbar.

import { daysBetween } from '../components/social/format'
import type { BodyScan } from './bodyScan'

/** Ab so vielen Fotos lohnt sich ein Zeitraffer (mit zweien reicht Vorher/Nachher). */
export const MIN_TIMELAPSE_PHOTOS = 3

/** Gewicht höchstens so viele Tage neben dem Fotodatum – sonst lieber keins zeigen. */
export const WEIGHT_MAX_GAP_DAYS = 10

export interface TimelapseFrame {
  id: string
  date: string
  path: string
  /** Gewicht zum Foto (nächster Eintrag, sonst das beim Foto gespeicherte) */
  weightKg: number | null
  /** Veränderung zum ersten Foto mit Gewicht (kg, eine Nachkommastelle) */
  deltaKg: number | null
  /** Tage seit dem ersten Foto */
  day: number
}

interface WeightLike {
  date: string
  weight_kg: number | string
}

const round1 = (n: number) => Math.round(n * 10) / 10

/** Fotos in zeitlicher Reihenfolge (Datum, dann Aufnahmezeit); Messungen ohne Foto fallen weg. */
export function orderPhotos<T extends Pick<BodyScan, 'date' | 'created_at' | 'photo_path'>>(scans: readonly T[]): T[] {
  return scans
    .filter((s) => !!s.photo_path)
    .sort((a, b) => a.date.localeCompare(b.date) || a.created_at.localeCompare(b.created_at))
}

/**
 * Gewicht, das am nächsten am Datum liegt (höchstens `maxGap` Tage entfernt).
 * Bei Gleichstand zählt der frühere Eintrag (gewogen wird meist morgens vor dem Foto).
 */
export function nearestWeight(
  date: string,
  weights: readonly WeightLike[],
  maxGap = WEIGHT_MAX_GAP_DAYS,
): number | null {
  let best: { gap: number; date: string; kg: number } | null = null
  for (const w of weights) {
    const kg = Number(w.weight_kg)
    if (!Number.isFinite(kg) || kg <= 0) continue
    const gap = Math.abs(daysBetween(date, w.date))
    if (gap > maxGap) continue
    if (!best || gap < best.gap || (gap === best.gap && w.date < best.date)) best = { gap, date: w.date, kg }
  }
  return best ? round1(best.kg) : null
}

/** Bilder des Zeitraffers mit Gewicht und Veränderung seit dem Start. */
export function timelapseFrames(
  scans: readonly Pick<BodyScan, 'id' | 'date' | 'created_at' | 'photo_path' | 'weight_kg'>[],
  weights: readonly WeightLike[] = [],
): TimelapseFrame[] {
  const photos = orderPhotos(scans)
  if (!photos.length) return []
  const start = photos[0].date
  let firstKg: number | null = null
  return photos.map((s) => {
    const own = s.weight_kg != null && Number(s.weight_kg) > 0 ? round1(Number(s.weight_kg)) : null
    const weightKg = nearestWeight(s.date, weights) ?? own
    if (firstKg === null && weightKg !== null) firstKg = weightKg
    return {
      id: s.id,
      date: s.date,
      path: s.photo_path!,
      weightKg,
      deltaKg: weightKg !== null && firstKg !== null ? round1(weightKg - firstKg) : null,
      day: daysBetween(start, s.date),
    }
  })
}

/** „Start“, „nach 5 Tagen“, „nach 3 Wochen“, „nach 4 Monaten“. */
export function sinceLabel(days: number): string {
  if (days <= 0) return 'Start'
  if (days < 14) return days === 1 ? 'nach 1 Tag' : `nach ${days} Tagen`
  if (days < 70) return `nach ${Math.round(days / 7)} Wochen`
  const m = Math.round(days / 30.4)
  return m === 1 ? 'nach 1 Monat' : `nach ${m} Monaten`
}

/** Zeitspanne ohne „nach“: „5 Tage“, „3 Wochen“, „4 Monate“. */
export function spanLabel(days: number): string {
  if (days < 14) return days === 1 ? '1 Tag' : `${Math.max(0, days)} Tage`
  if (days < 70) return `${Math.round(days / 7)} Wochen`
  const m = Math.round(days / 30.4)
  return m === 1 ? '1 Monat' : `${m} Monate`
}

/** „−3,4 kg“ / „+0,6 kg“ / „±0 kg“ (echtes Minuszeichen). */
export function deltaLabel(kg: number): string {
  if (kg === 0) return '±0 kg'
  return `${kg > 0 ? '+' : '−'}${Math.abs(kg).toLocaleString('de-DE', { maximumFractionDigits: 1 })} kg`
}

// ---------- Zeitachse ----------

export type TimelapseSpeed = 'slow' | 'normal' | 'fast'

/** Anzeigedauer je Foto in ms (inklusive Überblendung). */
export const SPEED_MS: Record<TimelapseSpeed, number> = { slow: 1900, normal: 1300, fast: 800 }
export const SPEED_LABEL: Record<TimelapseSpeed, string> = { slow: 'Langsam', normal: 'Normal', fast: 'Schnell' }

export interface Timing {
  /** Anzeigedauer je Foto (ms) */
  per: number
  /** Überblendung am Ende eines Fotos (ms, 0 = harter Schnitt) */
  fade: number
  /** Zusätzliche Pause auf dem letzten Foto (ms) */
  hold: number
  /** Endlos: das letzte Foto blendet wieder ins erste über */
  loop: boolean
}

export function timing(speed: TimelapseSpeed, loop: boolean, reduceMotion = false): Timing {
  const per = SPEED_MS[speed]
  return { per, fade: reduceMotion ? 0 : Math.min(700, Math.round(per * 0.45)), hold: Math.round(per * 0.8), loop }
}

/** Gesamtlänge eines Durchlaufs (ms). */
export function totalDuration(n: number, t: Timing): number {
  if (n <= 0) return 0
  return n * t.per + t.hold
}

export interface FrameState {
  /** unten liegendes Foto */
  index: number
  /** darübergeblendetes Foto */
  next: number
  /** Deckkraft von `next` (0…1, weich) */
  mix: number
  /** Foto, dessen Datum/Gewicht gerade gezeigt wird */
  shown: number
}

const smooth = (x: number) => x * x * (3 - 2 * x)

/**
 * Welche Fotos zum Zeitpunkt `ms` zu sehen sind. Jedes Foto steht `per` ms und blendet in den letzten
 * `fade` ms ins nächste über; das letzte steht `per + hold` ms – und blendet nur im Endlos-Modus ins erste.
 */
export function frameAt(ms: number, n: number, t: Timing): FrameState {
  if (n <= 1) return { index: 0, next: 0, mix: 0, shown: 0 }
  const total = totalDuration(n, t)
  const x = t.loop ? ((ms % total) + total) % total : Math.max(0, Math.min(ms, total))
  const index = Math.min(n - 1, Math.floor(x / t.per))
  const len = index === n - 1 ? t.per + t.hold : t.per
  const into = x - index * t.per
  const last = index === n - 1
  const next = last ? (t.loop ? 0 : index) : index + 1
  let mix = 0
  if (t.fade > 0 && next !== index && into > len - t.fade) mix = smooth(Math.min(1, (into - (len - t.fade)) / t.fade))
  return { index, next, mix, shown: mix >= 0.5 ? next : index }
}

/** Startzeitpunkt eines Fotos auf der Zeitachse (zum Springen per Antippen). */
export function startOf(index: number, t: Timing): number {
  return Math.max(0, index) * t.per
}

// ---------- Bild & Video ----------

/** Ausschnitt wie `object-fit: cover`: mittig, Seitenverhältnis des Ziels. */
export function coverRect(
  sw: number,
  sh: number,
  tw: number,
  th: number,
): { sx: number; sy: number; sw: number; sh: number } {
  if (sw <= 0 || sh <= 0 || tw <= 0 || th <= 0) return { sx: 0, sy: 0, sw: Math.max(0, sw), sh: Math.max(0, sh) }
  const target = tw / th
  if (sw / sh > target) {
    const w = sh * target
    return { sx: (sw - w) / 2, sy: 0, sw: w, sh }
  }
  const h = sw / target
  return { sx: 0, sy: (sh - h) / 2, sw, sh: h }
}

/** Videoformat: MP4 wenn möglich (läuft überall), sonst WebM; null = Aufnehmen geht nicht. */
export const VIDEO_TYPES = [
  'video/mp4;codecs=avc1.42E01E',
  'video/mp4;codecs=avc1',
  'video/mp4',
  'video/webm;codecs=vp9',
  'video/webm;codecs=vp8',
  'video/webm',
] as const

export function pickVideoType(isSupported: (type: string) => boolean): { type: string; ext: 'mp4' | 'webm' } | null {
  for (const type of VIDEO_TYPES) {
    let ok = false
    try {
      ok = isSupported(type)
    } catch {
      ok = false
    }
    if (ok) return { type, ext: type.startsWith('video/mp4') ? 'mp4' : 'webm' }
  }
  return null
}
