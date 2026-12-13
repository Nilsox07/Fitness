#!/usr/bin/env node
/**
 * Baut alle App-Icons aus einer Quelle: schräge Hantel aus Kapseln (Design F2) in der App-Farbe auf dunklem Grund.
 *
 *  - Android: Adaptive Icon je Akzentfarbe (res/mipmap-anydpi-v26/ic_launcher[_<id>].xml) mit
 *    Vordergrund-Vektor (res/drawable/ic_launcher_fg_<id>.xml), gemeinsamem Grund (@color/ic_launcher_background)
 *    und Monochrom-Ebene für Themed Icons (res/drawable/ic_launcher_monochrome.xml);
 *    PNG-Fallbacks in Standardfarbe (res/mipmap-*dpi/ic_launcher.png, ic_launcher_round.png)
 *  - Play Store: android/store/icon-512.png
 *  - Web: public/favicon.svg, icon.svg, icon-192.png, icon-512.png, apple-touch-icon.png
 *
 * Aufruf (PNGs über Playwright, global installiert):
 *   NODE_PATH=$(npm root -g) node scripts/build-app-icons.mjs
 *   node scripts/build-app-icons.mjs --no-png        # nur Vektoren/XML/SVG
 *
 * Neue Akzentfarbe: hier in ACCENTS ergänzen, Alias `.Launcher<Id>` im AndroidManifest.xml, `AppIcons.COLORS`
 * (AppIconPlugin.kt) und `ICON_COLORS` (src/lib/appIcon.ts) – der Test in src/lib/appIcon.test.ts prüft das.
 */
import { mkdir, rm, writeFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const RES = resolve(ROOT, 'android/app/src/main/res')
const NO_PNG = process.argv.includes('--no-png')

/** Akzentfarben wie in src/lib/cosmetics.ts (swatch). Die erste ist der Standard. */
export const ACCENTS = [
  ['ruby', 'Rubin', '#E11D48'],
  ['lime', 'Lime', '#A3E635'],
  ['ocean', 'Ozean', '#0EA5E9'],
  ['forest', 'Wald', '#10B981'],
  ['violet', 'Violett', '#8B5CF6'],
  ['amber', 'Gold', '#F59E0B'],
  ['slate', 'Stahl', '#64748B'],
  ['teal', 'Türkis', '#14B8A6'],
  ['sunset', 'Sunset', '#F97316'],
]
/** Grund wie die dunkle Hauptkarte (hero) */
export const GROUND = '#111113'

// ---------- Form (Raster 108 × 108 wie Adaptive Icons, Safe-Zone = Kreis r 33 um 54/54) ----------

const r2 = (n) => Math.round(n * 100) / 100

/** Kapsel (Radius = halbe kurze Seite), im Uhrzeigersinn – alle Teile vereinigen sich (nonzero). */
function capsule(x, y, w, h) {
  const r = Math.min(w, h) / 2
  const f = r2
  return (
    `M${f(x + r)},${f(y)}h${f(w - 2 * r)}a${f(r)},${f(r)} 0 0 1 ${f(r)},${f(r)}v${f(h - 2 * r)}` +
    `a${f(r)},${f(r)} 0 0 1 ${f(-r)},${f(r)}h${f(-(w - 2 * r))}a${f(r)},${f(r)} 0 0 1 ${f(-r)},${f(-r)}` +
    `v${f(-(h - 2 * r))}a${f(r)},${f(r)} 0 0 1 ${f(r)},${f(-r)}z`
  )
}

/** Hantel waagerecht um 54/54: zwei Scheiben je Seite (hoch innen, kurz außen) + Griff. Gedreht wird per Gruppe. */
export function dumbbellPath() {
  const c = 54
  const outer = { w: 7.5, h: 21 }
  const inner = { w: 10.5, h: 37 }
  const gap = 2.5
  const grip = { w: 19, h: 7.5 }
  const xi = grip.w / 2
  const xo = xi + inner.w + gap
  return [
    capsule(c - xo - outer.w, c - outer.h / 2, outer.w, outer.h),
    capsule(c - xi - inner.w, c - inner.h / 2, inner.w, inner.h),
    capsule(c - xi - 1, c - grip.h / 2, grip.w + 2, grip.h),
    capsule(c + xi, c - inner.h / 2, inner.w, inner.h),
    capsule(c + xo, c - outer.h / 2, outer.w, outer.h),
  ].join('')
}

export const ROTATION = -45
/** Monochrom-Ebene etwas kleiner (Themed Icons wirken sonst wuchtiger als die anderen). */
export const MONO_SCALE = 0.76

// ---------- SVG ----------

/** Icon als SVG. `view` = sichtbarer Ausschnitt im 108er-Raster, `radius` = Eckenrundung (im Raster). */
export function iconSvg({ color = ACCENTS[0][2], size = 512, view = 72, radius = 0, ground = GROUND, mark } = {}) {
  const o = (108 - view) / 2
  const shape =
    radius > 0
      ? `<rect x="${o}" y="${o}" width="${view}" height="${view}" rx="${radius}" fill="${ground}"/>`
      : `<rect width="108" height="108" fill="${ground}"/>`
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="${o} ${o} ${view} ${view}">` +
    shape +
    `<path transform="rotate(${ROTATION} 54 54)" d="${dumbbellPath()}" fill="${mark ?? color}"/></svg>`
  )
}

// ---------- Android ----------

const HEAD = (what) =>
  `<?xml version="1.0" encoding="utf-8"?>\n<!-- ${what} – erzeugt von scripts/build-app-icons.mjs, nicht von Hand ändern -->\n`

function vectorXml(color, label, scale = 1) {
  const sc = scale === 1 ? '' : `\n        android:scaleX="${scale}"\n        android:scaleY="${scale}"`
  return (
    HEAD(label) +
    `<vector xmlns:android="http://schemas.android.com/apk/res/android"
    android:width="108dp"
    android:height="108dp"
    android:viewportWidth="108"
    android:viewportHeight="108">
    <group
        android:pivotX="54"
        android:pivotY="54"
        android:rotation="${ROTATION}"${sc}>
        <path
            android:fillColor="${color}"
            android:pathData="${dumbbellPath()}" />
    </group>
</vector>
`
  )
}

function adaptiveXml(id, label) {
  return (
    HEAD(`App-Icon ${label}`) +
    `<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">
    <background android:drawable="@color/ic_launcher_background" />
    <foreground android:drawable="@drawable/ic_launcher_fg_${id}" />
    <monochrome android:drawable="@drawable/ic_launcher_monochrome" />
</adaptive-icon>
`
  )
}

const DENSITIES = [
  ['mdpi', 48],
  ['hdpi', 72],
  ['xhdpi', 96],
  ['xxhdpi', 144],
  ['xxxhdpi', 192],
]

async function writeAndroid() {
  for (const [id, label, color] of ACCENTS) {
    await writeFile(
      resolve(RES, `drawable/ic_launcher_fg_${id}.xml`),
      vectorXml(color, `App-Icon Vordergrund ${label}`),
    )
  }
  await writeFile(
    resolve(RES, 'drawable/ic_launcher_monochrome.xml'),
    vectorXml('#FFFFFFFF', 'App-Icon einfarbig (Themed Icons ab Android 13)', MONO_SCALE),
  )
  const [defId, defLabel] = ACCENTS[0]
  // Standard (Application + Alias Rubin) behält die bekannten Namen
  await writeFile(resolve(RES, 'mipmap-anydpi-v26/ic_launcher.xml'), adaptiveXml(defId, defLabel))
  await writeFile(resolve(RES, 'mipmap-anydpi-v26/ic_launcher_round.xml'), adaptiveXml(defId, defLabel))
  for (const [id, label] of ACCENTS.slice(1)) {
    await writeFile(resolve(RES, `mipmap-anydpi-v26/ic_launcher_${id}.xml`), adaptiveXml(id, label))
  }
  await writeFile(
    resolve(RES, 'values/ic_launcher_background.xml'),
    HEAD('Grund des App-Icons (wie die dunkle Hauptkarte)') +
      `<resources>\n    <color name="ic_launcher_background">${GROUND}</color>\n</resources>\n`,
  )
  // Alte Vorlagen-Reste (Capacitor-Standard) und PNG-Vordergrund werden nicht mehr gebraucht
  for (const f of ['drawable/ic_launcher_background.xml', 'drawable-v24/ic_launcher_foreground.xml'])
    await rm(resolve(RES, f), { force: true })
  for (const [d] of DENSITIES) await rm(resolve(RES, `mipmap-${d}/ic_launcher_foreground.png`), { force: true })
}

async function writeWebSvg() {
  // Favicon: enger Ausschnitt (wirkt klein größer), abgerundet
  await writeFile(resolve(ROOT, 'public/favicon.svg'), iconSvg({ size: 64, view: 66, radius: 14 }) + '\n')
  // PWA „any“ + „maskable“: voller Grund, Form innerhalb der Maskable-Safe-Zone (80 %)
  await writeFile(resolve(ROOT, 'public/icon.svg'), iconSvg({ size: 512, view: 84 }) + '\n')
}

async function writePng() {
  const require = createRequire(import.meta.url)
  let chromium
  try {
    ;({ chromium } = require('playwright'))
  } catch {
    console.warn('Playwright fehlt – PNGs übersprungen (NODE_PATH=$(npm root -g) setzen)')
    return
  }
  const browser = await chromium.launch()
  const page = await browser.newPage()
  async function png(svg, size, file, transparent) {
    await page.setViewportSize({ width: size, height: size })
    await page.setContent(
      `<html><body style="margin:0;background:transparent">${svg.replace(/width="\d+" height="\d+"/, `width="${size}" height="${size}"`)}</body></html>`,
    )
    await mkdir(dirname(file), { recursive: true })
    await page.screenshot({ path: file, omitBackground: transparent, clip: { x: 0, y: 0, width: size, height: size } })
  }
  const color = ACCENTS[0][2]
  for (const [d, px] of DENSITIES) {
    // Vor Android 8 (nur Fallback): abgerundetes Quadrat bzw. Kreis
    await png(iconSvg({ color, view: 72, radius: 16 }), px, resolve(RES, `mipmap-${d}/ic_launcher.png`), true)
    await png(iconSvg({ color, view: 72, radius: 36 }), px, resolve(RES, `mipmap-${d}/ic_launcher_round.png`), true)
  }
  await png(iconSvg({ color, view: 84 }), 192, resolve(ROOT, 'public/icon-192.png'), false)
  await png(iconSvg({ color, view: 84 }), 512, resolve(ROOT, 'public/icon-512.png'), false)
  await png(iconSvg({ color, view: 76 }), 180, resolve(ROOT, 'public/apple-touch-icon.png'), false)
  // Play Store: 512 × 512, volles Quadrat (Google rundet selbst ab)
  await png(iconSvg({ color, view: 72 }), 512, resolve(ROOT, 'android/store/icon-512.png'), false)
  await browser.close()
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  await writeAndroid()
  await writeWebSvg()
  if (!NO_PNG) await writePng()
  console.log('App-Icons geschrieben')
}
