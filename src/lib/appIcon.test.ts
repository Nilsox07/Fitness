import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { DEFAULT_ICON, ICON_COLORS, iconColorFor, launcherAlias } from './appIcon'
import { ACCENTS } from './cosmetics'

const android = (p: string) => resolve(__dirname, '../../android/app/src/main', p)
const manifest = readFileSync(android('AndroidManifest.xml'), 'utf8')
const plugin = readFileSync(android('java/de/fitnessbuddy/app/AppIconPlugin.kt'), 'utf8')

/** Alle <activity-alias …>-Blöcke mit Name, enabled und Launcher-Filter */
const aliases = [...manifest.matchAll(/<activity-alias([\s\S]*?)<\/activity-alias>/g)].map((m) => ({
  name: /android:name="\.?([^"]+)"/.exec(m[1])?.[1] ?? '',
  enabled: /android:enabled="true"/.test(m[1]),
  target: /android:targetActivity="([^"]+)"/.exec(m[1])?.[1] ?? '',
  icon: /android:icon="@mipmap\/([^"]+)"/.exec(m[1])?.[1] ?? '',
  launcher: m[1].includes('android.intent.category.LAUNCHER'),
}))
const launchers = aliases.filter((a) => a.launcher)

describe('App-Icon in der App-Farbe', () => {
  it('folgt der App-Farbe, abgeschaltet oder unbekannt = Standard', () => {
    expect(iconColorFor('lime', true)).toBe('lime')
    expect(iconColorFor('lime', false)).toBe(DEFAULT_ICON)
    expect(iconColorFor('pink', true)).toBe(DEFAULT_ICON)
    expect(iconColorFor(undefined, true)).toBe(DEFAULT_ICON)
    expect(iconColorFor(42, true)).toBe(DEFAULT_ICON)
  })

  it('Alias-Namen wie im Manifest', () => {
    expect(launcherAlias('ruby')).toBe('LauncherRuby')
    expect(launcherAlias('sunset')).toBe('LauncherSunset')
    expect(launcherAlias('quatsch')).toBe('LauncherRuby')
  })

  it('jede wählbare Akzentfarbe hat ein Icon', () => {
    expect([...ICON_COLORS]).toEqual(ACCENTS.map((a) => a.id))
    expect(DEFAULT_ICON).toBe(ACCENTS[0].id)
  })

  it('Manifest: genau ein Launcher-Alias je Farbe, nur der Standard an, alle auf MainActivity', () => {
    expect(launchers.map((a) => a.name)).toEqual(ICON_COLORS.map(launcherAlias))
    expect(launchers.filter((a) => a.enabled).map((a) => a.name)).toEqual([launcherAlias(DEFAULT_ICON)])
    for (const a of launchers) {
      expect(a.target).toBe('.MainActivity')
      const icon = resolve(android('res/mipmap-anydpi-v26'), `${a.icon}.xml`)
      expect(existsSync(icon), a.icon).toBe(true)
    }
  })

  it('MainActivity selbst hat keinen Launcher-Filter (sonst zwei Icons)', () => {
    const main = /<activity[^>]*android:name="\.MainActivity"[\s\S]*?<\/activity>/.exec(manifest)?.[0] ?? ''
    expect(main).toContain('fitnessbuddy')
    expect(main).not.toContain('android.intent.category.LAUNCHER')
  })

  it('Kotlin kennt dieselben Farben in derselben Reihenfolge', () => {
    const list = /val COLORS = listOf\(([^)]*)\)/.exec(plugin)?.[1] ?? ''
    expect([...list.matchAll(/"(\w+)"/g)].map((m) => m[1])).toEqual([...ICON_COLORS])
  })
})
