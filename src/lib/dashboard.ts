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
  /**
   * Größen, die der Nutzer wählen kann – immer mit „breit“ und, wenn „hoch“ geht, auch „groß“: so lässt sich
   * jede Lücke schließen, indem ein Widget daneben breiter wird.
   */
  sizes: WidgetSize[]
}

/** Größe im 2-Spalten-Raster (wie Android-Widgets): klein 1×1, breit 2×1, hoch 1×2, groß 2×2. */
export type WidgetSize = 'small' | 'wide' | 'tall' | 'large'

export const WIDGET_SIZES: readonly WidgetSize[] = ['small', 'wide', 'tall', 'large']

export const SIZE_SPAN: Record<WidgetSize, { cols: 1 | 2; rows: 1 | 2 }> = {
  small: { cols: 1, rows: 1 },
  wide: { cols: 2, rows: 1 },
  tall: { cols: 1, rows: 2 },
  large: { cols: 2, rows: 2 },
}

export const SIZE_LABEL: Record<WidgetSize, string> = { small: 'Klein', wide: 'Breit', tall: 'Hoch', large: 'Groß' }

export function sizeFor(cols: number, rows: number): WidgetSize {
  return cols >= 2 ? (rows >= 2 ? 'large' : 'wide') : rows >= 2 ? 'tall' : 'small'
}

export const WIDGETS: WidgetDef[] = [
  {
    id: 'recovery',
    label: 'Erholung',
    hint: 'Erschöpft oder ausgeruht – aus deinem Training',
    module: 'training',
    size: 'full',
    sizes: ['small', 'wide', 'tall', 'large'],
  },
  {
    id: 'readiness',
    label: 'Tagesform',
    hint: 'Schlaf, Erholung & Essen in einer Zahl',
    module: 'watch',
    size: 'full',
    needs: ['sleep', 'hrv', 'restingHr'],
    sizes: ['small', 'wide'],
  },
  {
    id: 'nextWorkout',
    label: 'Nächstes Training',
    hint: 'Was heute ansteht – direkt starten',
    module: 'training',
    size: 'full',
    sizes: ['small', 'wide'],
  },
  {
    id: 'cycle',
    label: 'Zyklus',
    hint: 'Phase, Tag & was das fürs Training heißt',
    module: 'cycle',
    size: 'full',
    sizes: ['small', 'wide'],
  },
  {
    id: 'cardioPlan',
    label: 'Ausdauer-Plan',
    hint: 'Heutige Einheit abhaken',
    module: 'hybrid',
    size: 'full',
    sizes: ['wide'],
  },
  {
    id: 'kcal',
    label: 'Kalorien & Eiweiß',
    hint: 'Was heute noch offen ist',
    module: 'nutrition',
    size: 'full',
    tall: true,
    sizes: ['small', 'wide', 'tall', 'large'],
  },
  {
    id: 'water',
    label: 'Wasser',
    hint: 'Mit +250 ml direkt eintragen',
    module: 'nutrition',
    size: 'half',
    sizes: ['small', 'wide', 'tall', 'large'],
  },
  {
    id: 'streak',
    label: 'Serie',
    hint: 'Wochen in Folge & Ziel dieser Woche',
    module: 'training',
    size: 'half',
    sizes: ['small', 'wide'],
  },
  {
    id: 'sleep',
    label: 'Schlaf',
    hint: 'Letzte Nacht von deiner Uhr',
    module: 'watch',
    size: 'half',
    needs: ['sleep'],
    sizes: ['small', 'wide', 'tall', 'large'],
  },
  {
    id: 'bedtime',
    label: 'Schlafenszeit',
    hint: 'Schlafbedarf heute & wann ins Bett',
    module: 'watch',
    size: 'half',
    needs: ['sleep'],
    sizes: ['small', 'wide'],
  },
  {
    id: 'activities',
    label: 'Aktivitäten',
    hint: 'Radfahren, Volleyball & Co. eintragen',
    module: 'training',
    size: 'full',
    sizes: ['wide'],
  },
  {
    id: 'journal',
    label: 'Journal',
    hint: 'Gewohnheiten antippen – was hilft dir?',
    module: 'training',
    size: 'full',
    sizes: ['wide'],
  },
  {
    id: 'steps',
    label: 'Schritte',
    hint: 'Heute von deiner Uhr',
    module: 'watch',
    size: 'half',
    needs: ['steps'],
    sizes: ['small', 'wide', 'tall', 'large'],
  },
  {
    id: 'heart',
    label: 'Herz',
    hint: 'Ruhepuls & Erholung (HRV) heute',
    module: 'watch',
    size: 'half',
    needs: ['restingHr', 'hrv'],
    sizes: ['small', 'wide'],
  },
  {
    id: 'lastActivity',
    label: 'Letzte Aktivität',
    hint: 'Lauf, Radtour & Co. von der Uhr',
    module: 'watch',
    size: 'full',
    sizes: ['small', 'wide'],
  },
  {
    id: 'cardioWeek',
    label: 'Ausdauer-Woche',
    hint: 'Kilometer & Minuten dieser Woche',
    module: 'watch',
    size: 'half',
    sizes: ['small', 'wide'],
  },
  { id: 'quests', label: 'Quests', hint: 'Tagesaufgaben für XP', module: 'training', size: 'full', sizes: ['wide'] },
  {
    id: 'lastWorkout',
    label: 'Letztes Training',
    hint: 'Dauer, Sätze, Volumen',
    module: 'training',
    size: 'half',
    sizes: ['small', 'wide'],
  },
  {
    id: 'supplements',
    label: 'Supplemente',
    hint: 'Heute abhaken',
    module: 'nutrition',
    size: 'full',
    sizes: ['wide'],
  },
  {
    id: 'weight',
    label: 'Gewicht',
    hint: 'Trend & schnell eintragen',
    module: 'training',
    size: 'full',
    sizes: ['wide'],
  },
  {
    id: 'friends',
    label: 'Freunde',
    hint: 'Wer heute schon aktiv war',
    module: 'social',
    size: 'full',
    sizes: ['small', 'wide'],
  },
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

// ---------- Größen: vom Nutzer gewählt, sonst automatisch (wie bentoLayout) ----------

/** Vom Nutzer gewählte Größen (profiles.prefs.dashboardSizes). Fehlt ein Widget, gilt die automatische Form. */
export type SizeMap = Partial<Record<WidgetId, WidgetSize>>

type SizeDef = Pick<WidgetDef, 'size' | 'tall'> & { sizes?: readonly WidgetSize[] }
type SizeDefOf = (id: WidgetId) => SizeDef

/** Erlaubte Größen eines Widgets (ältere Definitionen ohne `sizes`: aus der Grundform abgeleitet). */
export function sizesOf(d: SizeDef): readonly WidgetSize[] {
  if (d.sizes?.length) return d.sizes
  return d.size === 'half' ? ['small', 'wide'] : d.tall ? ['wide', 'tall'] : ['wide']
}

/** Lässt sich die Größe ändern? */
export function resizable(id: WidgetId): boolean {
  return sizesOf(widgetDef(id)).length > 1
}

/**
 * Gespeicherte Größen säubern (beliebiges JSON → nur bekannte Größen, höchstens 40 Einträge).
 * Unbekannte Widget-IDs bleiben (neuere App-Version) – ob die Größe passt, prüft erst `placeWidgets`.
 */
export function normalizeSizes(raw: unknown): SizeMap {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {}
  const out: Record<string, WidgetSize> = {}
  for (const [k, v] of Object.entries(raw as Record<string, unknown>).slice(0, 40))
    if (/^[a-zA-Z]{1,40}$/.test(k) && WIDGET_SIZES.includes(v as WidgetSize)) out[k] = v as WidgetSize
  return out as SizeMap
}

/** Größe ändern (null = wieder automatisch). Liefert eine neue Map. */
export function withSize(map: SizeMap, id: WidgetId, size: WidgetSize | null): SizeMap {
  const next = { ...map }
  if (size) next[id] = size
  else delete next[id]
  return next
}

/** Platz eines Widgets im Raster (Zeile/Spalte ab 0) und die Größe, mit der es gezeigt wird. */
export interface Cell {
  size: WidgetSize
  row: number
  col: 0 | 1
}

/**
 * Widgets ins 2-Spalten-Raster legen – ohne Lücken:
 * 1. Größe: gewählt (wenn erlaubt), sonst automatisch wie bisher (bentoLayout): halbe Kacheln paarweise,
 *    „hoch“, wenn zwei halbe folgen, sonst breit.
 * 2. Platz: jedes Widget in der Reihenfolge an die erste freie Stelle, an die es passt (wie CSS-Grid „dense“) –
 *    kleine Widgets rücken in Lücken nach, die ein großes darüber gelassen hat.
 * 3. Was dann noch frei ist, füllt ein Nachbar: klein → breit, hoch → groß, sonst streckt sich ein kleines
 *    darüber/darunter auf „hoch“. Notfalls wird ein hohes Widget daneben klein.
 * Ohne gewählte Größen kommt genau die bisherige Bento-Anordnung heraus.
 */
export function placeWidgets(
  ids: readonly WidgetId[],
  chosen: SizeMap | ((id: WidgetId) => WidgetSize | null | undefined) = {},
  defOf: SizeDefOf = widgetDef,
): Cell[] {
  const pickRaw = typeof chosen === 'function' ? chosen : (id: WidgetId) => chosen[id]
  const forced = new Map<number, WidgetSize>()
  for (let round = 0; round <= ids.length; round++) {
    const res = placeOnce(
      ids,
      (i) => {
        const f = forced.get(i)
        if (f) return f
        const s = pickRaw(ids[i])
        return s && sizesOf(defOf(ids[i])).includes(s) ? s : null
      },
      defOf,
    )
    if (res.stuck == null) return res.cells
    forced.set(res.stuck, 'small')
  }
  return placeOnce(ids, () => 'wide', defOf).cells
}

function placeOnce(
  ids: readonly WidgetId[],
  pick: (i: number) => WidgetSize | null,
  defOf: SizeDefOf,
): { cells: Cell[]; stuck: number | null } {
  const n = ids.length
  const grid: (number | undefined)[][] = []
  const at = (r: number, c: number) => (r < 0 ? undefined : grid[r]?.[c])
  const free = (r: number, c: number) => at(r, c) === undefined
  const mark = (i: number, r: number, c: number, cs: number, rs: number) => {
    for (let y = r; y < r + rs; y++) for (let x = c; x < c + cs; x++) (grid[y] ??= [])[x] = i
  }
  const fits = (r: number, c: number, cs: number, rs: number) => {
    if (c + cs > 2) return false
    for (let y = r; y < r + rs; y++) for (let x = c; x < c + cs; x++) if (!free(y, x)) return false
    return true
  }
  const firstFit = (cs: number, rs: number): [number, 0 | 1] => {
    for (let r = 0; ; r++) for (let c = 0; c + cs <= 2; c++) if (fits(r, c, cs, rs)) return [r, c as 0 | 1]
  }
  const smallish = (j: number) => j < n && (pick(j) ? pick(j) === 'small' : defOf(ids[j]).size === 'half')
  // Daneben passt eine ganze Spalte: ein hohes Widget oder zwei kleine
  const fillsSide = (j: number) => (j < n && pick(j) === 'tall') || (smallish(j) && smallish(j + 1))

  const cells: Cell[] = []
  for (let i = 0; i < n; i++) {
    let size = pick(i)
    if (!size) {
      const d = defOf(ids[i])
      const [r, c] = firstFit(1, 1)
      const open = free(r, 0) && free(r, 1)
      // Lücke neben einem anderen Widget: halbe Widgets füllen sie, ein „hoch“-fähiges eine zweizeilige Lücke
      if (!open) size = d.size === 'half' ? 'small' : d.tall && free(r + 1, c) ? 'tall' : 'wide'
      else if (d.size === 'full') size = d.tall && fillsSide(i + 1) ? 'tall' : 'wide'
      else size = smallish(i + 1) ? 'small' : 'wide'
    }
    const { cols, rows } = SIZE_SPAN[size]
    const [r, c] = firstFit(cols, rows)
    mark(i, r, c, cols, rows)
    cells.push({ size, row: r, col: c })
  }

  // Lücken schließen
  const ok = (i: number, s: WidgetSize) => sizesOf(defOf(ids[i])).includes(s)
  const single = (i: number | undefined): i is number => i !== undefined && cells[i].size === 'small'
  let stuck: number | null = null
  for (let r = 0; r < grid.length; r++)
    for (const c of [0, 1] as const) {
      if (!free(r, c)) continue
      const j = at(r, 1 - c)
      if (j === undefined) continue
      const cell = cells[j]
      const span = SIZE_SPAN[cell.size]
      if (span.rows === 1 && ok(j, 'wide')) {
        cells[j] = { size: 'wide', row: r, col: 0 }
        mark(j, r, 0, 2, 1)
        continue
      }
      if (span.rows === 2) {
        const other = cell.row === r ? r + 1 : r - 1
        if (free(other, c) && ok(j, 'large')) {
          cells[j] = { size: 'large', row: cell.row, col: 0 }
          mark(j, cell.row, 0, 2, 2)
          continue
        }
      }
      const up = at(r - 1, c)
      if (single(up) && ok(up, 'tall')) {
        cells[up] = { ...cells[up], size: 'tall' }
        mark(up, r, c, 1, 1)
        continue
      }
      const down = at(r + 1, c)
      if (single(down) && ok(down, 'tall')) {
        cells[down] = { ...cells[down], size: 'tall', row: r }
        mark(down, r, c, 1, 1)
        continue
      }
      if (stuck == null && span.rows === 2) stuck = j
    }
  return { cells, stuck }
}

/** Reihenfolge so, wie man sie sieht (Zeile für Zeile, links vor rechts). */
export function readingOrder<T>(items: readonly T[], cells: readonly Cell[]): T[] {
  return items
    .map((it, i) => ({ it, i, c: cells[i] }))
    .sort((a, b) => (a.c && b.c ? a.c.row - b.c.row || a.c.col - b.c.col : a.i - b.i))
    .map((x) => x.it)
}

/**
 * Gespeicherte Reihenfolge = was man sieht (dann verschieben auch die Pfeiltasten sichtbar) – aber nur, wenn
 * dabei genau dieselbe Anordnung herauskommt; sonst bleibt die Reihenfolge, wie sie ist.
 */
export function tidyOrder(
  ids: readonly WidgetId[],
  chosen: SizeMap | ((id: WidgetId) => WidgetSize | null | undefined) = {},
  defOf: SizeDefOf = widgetDef,
): WidgetId[] {
  const cells = placeWidgets(ids, chosen, defOf)
  const ordered = readingOrder(ids, cells)
  const again = placeWidgets(ordered, chosen, defOf)
  const same = ordered.every((id, i) => {
    const a = cells[ids.indexOf(id)]
    const b = again[i]
    return a.size === b.size && a.row === b.row && a.col === b.col
  })
  return same ? ordered : [...ids]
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
