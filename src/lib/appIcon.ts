// App-Icon in der App-Farbe (Android): Je Akzentfarbe gibt es ein Startsymbol (Launcher-Alias im
// AndroidManifest.xml), das AppIconPlugin.kt einschaltet. Reine Logik hier, die Brücke liegt in native.ts.

/** Standard-Icon (im Manifest eingeschaltet). */
export const DEFAULT_ICON = 'ruby'

/**
 * Farben mit eigenem Icon – muss zu den Aliasen `.Launcher<Id>` im Manifest, `AppIcons.COLORS` (Kotlin) und
 * den Akzentfarben (cosmetics.ts) passen; der Test prüft das. Neue Farbe: scripts/build-app-icons.mjs.
 */
export const ICON_COLORS = ['ruby', 'lime', 'ocean', 'forest', 'violet', 'amber', 'slate', 'teal', 'sunset'] as const

export type IconColor = (typeof ICON_COLORS)[number]

const isIconColor = (v: unknown): v is IconColor =>
  typeof v === 'string' && (ICON_COLORS as readonly string[]).includes(v)

/** Welches Icon gehört zur App-Farbe? Abgeschaltet oder unbekannte Farbe = Standard. */
export function iconColorFor(accentId: unknown, follow: boolean): IconColor {
  return follow && isIconColor(accentId) ? accentId : DEFAULT_ICON
}

/** Name des Launcher-Alias im Manifest, z. B. „LauncherLime“. */
export function launcherAlias(id: unknown): string {
  const c = isIconColor(id) ? id : DEFAULT_ICON
  return 'Launcher' + c[0].toUpperCase() + c.slice(1)
}
