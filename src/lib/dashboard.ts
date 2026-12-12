// „Heute“-Dashboard: welche Widgets gibt es, welche sind sichtbar und in welcher
// Reihenfolge. Die Reihenfolge liegt in profiles.prefs.dashboard (geräteübergreifend).
// Widgets gehören zu einem Modul – ist das Modul aus (z. B. keine Uhr), verschwinden sie.

import type { Capabilities, Capability } from './health'

export type Module = 'training' | 'nutrition' | 'social' | 'watch' | 'cycle' | 'hybrid'

export type WidgetId =
  | 'readiness'
  | 'recovery'
  | 'nextWorkout'
  | 'cardioPlan'
  | 'cycle'
  | 'streak'
  | 'kcal'
  | 'water'
  | 'quests'
  | 'sleep'
  | 'steps'
  | 'lastActivity'
  | 'cardioWeek'
  | 'heart'
  | 'supplements'
  | 'weight'
  | 'friends'
  | 'lastWorkout'
  | 'bedtime'
  | 'journal'
  | 'activities'

export interface WidgetDef {
  id: WidgetId
  label: string
  hint: string
  module: Module
  /** 'half' = halbe Breite (zwei nebeneinander) */
  size: 'full' | 'half'
  /** Darf hoch werden: links über zwei Zeilen, rechts daneben zwei halbe Kacheln übereinander */
  tall?: boolean
  /** Uhr muss mindestens einen dieser Werte liefern (sonst wird das Widget ausgeblendet) */
  needs?: Capability[]
}

export const WIDGETS: WidgetDef[] = [
  {
    id: 'recovery',
    label: 'Erholung',
    hint: 'Erschöpft oder ausgeruht – aus deinem Training',
    module: 'training',
    size: 'full',
  },
  {
    id: 'readiness',
    label: 'Tagesform',
    hint: 'Schlaf, Erholung & Essen in einer Zahl',
    module: 'watch',
    size: 'full',
    needs: ['sleep', 'hrv', 'restingHr'],
  },
  {
    id: 'nextWorkout',
    label: 'Nächstes Training',
    hint: 'Was heute ansteht – direkt starten',
    module: 'training',
    size: 'full',
  },
  { id: 'cycle', label: 'Zyklus', hint: 'Phase, Tag & was das fürs Training heißt', module: 'cycle', size: 'full' },
  { id: 'cardioPlan', label: 'Ausdauer-Plan', hint: 'Heutige Einheit abhaken', module: 'hybrid', size: 'full' },
  {
    id: 'kcal',
    label: 'Kalorien & Eiweiß',
    hint: 'Was heute noch offen ist',
    module: 'nutrition',
    size: 'full',
    tall: true,
  },
  { id: 'water', label: 'Wasser', hint: 'Mit +250 ml direkt eintragen', module: 'nutrition', size: 'half' },
  { id: 'streak', label: 'Serie', hint: 'Wochen in Folge & Ziel dieser Woche', module: 'training', size: 'half' },
  {
    id: 'sleep',
    label: 'Schlaf',
    hint: 'Letzte Nacht von deiner Uhr',
    module: 'watch',
    size: 'half',
    needs: ['sleep'],
  },
  {
    id: 'bedtime',
    label: 'Schlafenszeit',
    hint: 'Schlafbedarf heute & wann ins Bett',
    module: 'watch',
    size: 'half',
    needs: ['sleep'],
  },
  {
    id: 'activities',
    label: 'Aktivitäten',
    hint: 'Radfahren, Volleyball & Co. eintragen',
    module: 'training',
    size: 'full',
  },
  { id: 'journal', label: 'Journal', hint: 'Gewohnheiten antippen – was hilft dir?', module: 'training', size: 'full' },
  { id: 'steps', label: 'Schritte', hint: 'Heute von deiner Uhr', module: 'watch', size: 'half', needs: ['steps'] },
  {
    id: 'heart',
    label: 'Herz',
    hint: 'Ruhepuls & Erholung (HRV) heute',
    module: 'watch',
    size: 'half',
    needs: ['restingHr', 'hrv'],
  },
  {
    id: 'lastActivity',
    label: 'Letzte Aktivität',
    hint: 'Lauf, Radtour & Co. von der Uhr',
    module: 'watch',
    size: 'full',
  },
  {
    id: 'cardioWeek',
    label: 'Ausdauer-Woche',
    hint: 'Kilometer & Minuten dieser Woche',
    module: 'watch',
    size: 'half',
  },
  { id: 'quests', label: 'Quests', hint: 'Tagesaufgaben für XP', module: 'training', size: 'full' },
  { id: 'lastWorkout', label: 'Letztes Training', hint: 'Dauer, Sätze, Volumen', module: 'training', size: 'half' },
  { id: 'supplements', label: 'Supplemente', hint: 'Heute abhaken', module: 'nutrition', size: 'full' },
  { id: 'weight', label: 'Gewicht', hint: 'Trend & schnell eintragen', module: 'training', size: 'full' },
  { id: 'friends', label: 'Freunde', hint: 'Wer heute schon aktiv war', module: 'social', size: 'full' },
]

const BY_ID = new Map(WIDGETS.map((w) => [w.id, w]))

export function widgetDef(id: WidgetId): WidgetDef {
  return BY_ID.get(id)!
}

/**
 * Bewusst schlank: Was gerade ansteht, zeigt „Jetzt dran“ (Training, Essen, Trinken, Supplemente, Schlafenszeit).
 * Hier nur noch die Zahlen – das Häufigste (Essen, Trinken, Schritte) vor dem Zyklus. Mehr über „Heute anpassen“.
 */
export const DEFAULT_LAYOUT: WidgetId[] = ['recovery', 'kcal', 'water', 'steps', 'cycle', 'sleep', 'streak']

/** Version des Standard-Layouts – bei Änderung wird eine alte, volle Reihenfolge einmal zurückgesetzt */
export const LAYOUT_VERSION = 3

/** Manche Widgets ergeben nur zu bestimmten Zeiten Sinn (Schlafenszeit erst ab dem Nachmittag). */
export function timeOk(id: WidgetId, hour: number): boolean {
  if (id === 'bedtime') return hour >= 16
  return true
}

/**
 * Halbe Kacheln paarweise: steht eine halbe allein in ihrer Zeile, wird sie breit – keine Lücken.
 * Gibt je Widget zurück, ob es die ganze Breite nimmt.
 */
export function packLayout(ids: readonly WidgetId[], sizeOf: (id: WidgetId) => 'full' | 'half'): boolean[] {
  const full = ids.map((id) => sizeOf(id) === 'full')
  let i = 0
  while (i < ids.length) {
    if (full[i]) {
      i++
      continue
    }
    if (i + 1 < ids.length && !full[i + 1]) i += 2
    else {
      full[i] = true
      i++
    }
  }
  return full
}

export type Shape = 'full' | 'half' | 'tall'

/**
 * Bento-Anordnung: eine „hohe“ Kachel, auf die zwei halbe folgen, steht links über zwei Zeilen –
 * die beiden halben rechts daneben übereinander. Sonst wie packLayout (keine Lücken).
 */
export function bentoLayout(
  ids: readonly WidgetId[],
  defOf: (id: WidgetId) => Pick<WidgetDef, 'size' | 'tall'>,
): Shape[] {
  const out: Shape[] = []
  let i = 0
  while (i < ids.length) {
    const d = defOf(ids[i])
    const n1 = ids[i + 1] && defOf(ids[i + 1])
    const n2 = ids[i + 2] && defOf(ids[i + 2])
    if (d.tall && n1 && n2 && n1.size === 'half' && n2.size === 'half') {
      out.push('tall', 'half', 'half')
      i += 3
      continue
    }
    if (d.size === 'full') {
      out.push('full')
      i++
      continue
    }
    if (n1 && n1.size === 'half') {
      out.push('half', 'half')
      i += 2
    } else {
      out.push('full')
      i++
    }
  }
  return out
}

export type Modules = Record<Exclude<Module, 'cycle' | 'hybrid'>, boolean> & { cycle?: boolean; hybrid?: boolean }

const isOn = (id: WidgetId, mods: Modules) => !!mods[widgetDef(id).module]

/** Liefert die Uhr die nötigen Werte? Solange noch nichts synchronisiert ist: ja (abwarten). */
export function supported(w: WidgetDef, caps?: Capabilities | null): boolean {
  if (!w.needs || !caps?.known) return true
  return w.needs.some((n) => caps.has[n])
}

/** Was widgetEmpty über den heutigen Tag wissen muss (Ausschnitt aus useToday). */
export interface WidgetValues {
  readiness: unknown
  sleep: unknown
  steps: number | null
  restingHr: number | null
  hrv: number | null
}

/**
 * Uhr-Widgets ohne heutigen Wert ausblenden statt „keine Daten“ zu zeigen – nicht jede Uhr liefert alles,
 * und nicht jede Nacht wird aufgezeichnet. Erholung steht mit Uhr in der Tagesform.
 */
export function widgetEmpty(id: WidgetId, t: WidgetValues, hasSleepPlan: boolean): boolean {
  switch (id) {
    case 'readiness':
      return !t.readiness
    case 'recovery':
      return !!t.readiness
    case 'sleep':
      return !t.sleep
    case 'steps':
      return t.steps == null
    case 'heart':
      return t.restingHr == null && t.hrv == null
    case 'bedtime':
      return !hasSleepPlan
    default:
      return false
  }
}

/** Gespeicherte Reihenfolge → gültige, sichtbare Widgets (Unbekanntes und Doppeltes fliegt raus). */
export function visibleLayout(
  saved: readonly string[] | null | undefined,
  mods: Modules,
  caps?: Capabilities | null,
): WidgetId[] {
  const src = saved ?? DEFAULT_LAYOUT
  const seen = new Set<string>()
  const out: WidgetId[] = []
  for (const id of src) {
    if (seen.has(id) || !BY_ID.has(id as WidgetId)) continue
    seen.add(id)
    if (isOn(id as WidgetId, mods) && supported(widgetDef(id as WidgetId), caps)) out.push(id as WidgetId)
  }
  return out
}

/** Widgets, die man noch hinzufügen kann (Modul an, aber nicht auf „Heute“). */
export function addableWidgets(
  saved: readonly string[] | null | undefined,
  mods: Modules,
  caps?: Capabilities | null,
): WidgetDef[] {
  const shown = new Set(visibleLayout(saved, mods, caps))
  return WIDGETS.filter((w) => mods[w.module] && supported(w, caps) && !shown.has(w.id))
}

/**
 * Neue Reihenfolge speichern, ohne ausgeblendete Widgets (Modul aus) zu verlieren:
 * sie bleiben hinten in der Liste und tauchen wieder auf, wenn das Modul angeht.
 */
export function mergeLayout(
  saved: readonly string[] | null | undefined,
  visible: readonly WidgetId[],
  mods: Modules,
  caps?: Capabilities | null,
): WidgetId[] {
  // Behalten: was nur ausgeblendet ist (Modul aus oder Uhr liefert den Wert nicht) – nicht, was entfernt wurde
  const hidden = (saved ?? DEFAULT_LAYOUT).filter(
    (id): id is WidgetId =>
      BY_ID.has(id as WidgetId) &&
      !visible.includes(id as WidgetId) &&
      (!isOn(id as WidgetId, mods) || !supported(widgetDef(id as WidgetId), caps)),
  )
  return [...visible, ...hidden]
}

/** Element von Position `from` nach `to` verschieben. */
export function moveItem<T>(list: readonly T[], from: number, to: number): T[] {
  if (from === to || from < 0 || from >= list.length) return [...list]
  const next = [...list]
  const [x] = next.splice(from, 1)
  next.splice(Math.max(0, Math.min(next.length, to)), 0, x)
  return next
}

/** Beim Einschalten der Uhr: ihre wichtigsten Widgets ergänzen, falls sie fehlen. */
export function withWatchWidgets(saved: readonly string[] | null | undefined): string[] | null {
  if (!saved) return null
  const add = (['steps', 'sleep'] as const).filter((id) => !saved.includes(id))
  return add.length ? [add[0], ...saved, ...add.slice(1)] : [...saved]
}

/** Widget nach einem anderen einfügen (nur bei eigener Reihenfolge; Standard enthält es schon). */
export function withWidget(saved: string[] | null, id: WidgetId, after: WidgetId): string[] | null {
  if (!saved || saved.includes(id)) return saved
  const i = saved.indexOf(after)
  return i < 0 ? [id, ...saved] : [...saved.slice(0, i + 1), id, ...saved.slice(i + 1)]
}

/**
 * Gespeicherte Reihenfolge auf die aktuelle Version bringen, ohne die eigene Anordnung zu verlieren.
 * v<2: alte, volle Reihenfolge → Standard (null). v2→3: „Erholung“ vorne ergänzen.
 */
export function upgradeLayout(saved: readonly string[] | null | undefined, version: number): string[] | null {
  if (!saved) return null
  if (version < 2) return null
  if (version < 3 && !saved.includes('recovery')) return ['recovery', ...saved]
  return [...saved]
}
