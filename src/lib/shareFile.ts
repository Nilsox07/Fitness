// Dateien teilen bzw. speichern – im Browser per Web-Share oder Download, in der
// Android-App über den Cache + das System-Teilen-Menü (Downloads per <a download>
// funktionieren im WebView nicht).

import { isNative, saveImageToGallery } from './native'

export type ShareOutcome = 'shared' | 'downloaded' | 'cancelled' | 'failed'
/** Text teilen: ohne Teilen-Menü wird kopiert. */
export type TextShareOutcome = 'shared' | 'copied' | 'cancelled' | 'failed'

/** Kurzer Hinweis zum Ergebnis (null = nichts anzeigen). */
export function shareOutcomeText(r: ShareOutcome, what = 'Bild'): string | null {
  if (r === 'downloaded') return `${what} gespeichert – du findest es in deinen Downloads.`
  if (r === 'failed') return `${what} konnte nicht geteilt werden. Versuch es bitte nochmal.`
  return null
}

/** Kurzer Hinweis nach dem Teilen eines Textes (null = nichts anzeigen). */
export function textShareOutcomeText(r: TextShareOutcome, what = 'Text'): string | null {
  if (r === 'copied') return `${what} kopiert – einfach einfügen.`
  if (r === 'failed') return `${what} konnte nicht geteilt werden. Versuch es bitte nochmal.`
  return null
}

/** Abbruch im Teilen-Menü (Web: AbortError, Capacitor: „Share canceled“)? */
export function isShareCancel(e: unknown): boolean {
  const name = (e as { name?: string } | null)?.name ?? ''
  const msg = String((e as { message?: string } | null)?.message ?? e ?? '')
  return name === 'AbortError' || /cancel/i.test(msg)
}

export async function blobToBase64(blob: Blob): Promise<string> {
  const buf = new Uint8Array(await blob.arrayBuffer())
  let bin = ''
  for (let i = 0; i < buf.length; i += 0x8000) bin += String.fromCharCode(...buf.subarray(i, i + 0x8000))
  return btoa(bin)
}

/** Datei teilen (Bild, CSV …). Im Browser: Web-Share mit Datei, sonst Download. */
export async function shareFile(
  blob: Blob,
  filename: string,
  opts: { title?: string; text?: string } = {},
): Promise<ShareOutcome> {
  if (isNative()) {
    try {
      const [{ Filesystem, Directory }, { Share }] = await Promise.all([
        import('@capacitor/filesystem'),
        import('@capacitor/share'),
      ])
      const { uri } = await Filesystem.writeFile({
        path: filename,
        data: await blobToBase64(blob),
        directory: Directory.Cache,
      })
      await Share.share({ title: opts.title, text: opts.text, files: [uri], dialogTitle: opts.title })
      return 'shared'
    } catch (e) {
      return isShareCancel(e) ? 'cancelled' : 'failed'
    }
  }

  const file = new File([blob], filename, { type: blob.type })
  const nav = navigator as Navigator & {
    canShare?: (data: { files: File[] }) => boolean
    share?: (data: { files: File[]; title?: string; text?: string }) => Promise<void>
  }
  if (nav.canShare?.({ files: [file] }) && nav.share) {
    try {
      await nav.share({ files: [file], title: opts.title, text: opts.text })
      return 'shared'
    } catch (e) {
      return isShareCancel(e) ? 'cancelled' : 'failed'
    }
  }
  return download(blob, filename)
}

function download(blob: Blob, filename: string): 'downloaded' | 'failed' {
  try {
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = filename
    a.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
    return 'downloaded'
  } catch {
    return 'failed'
  }
}

/** Bild speichern: in der App in die Galerie, im Browser als Download. */
export async function saveImage(blob: Blob, filename: string): Promise<'saved' | 'downloaded' | 'failed'> {
  if (isNative()) return (await saveImageToGallery(await blobToBase64(blob), filename)) ? 'saved' : 'failed'
  return download(blob, filename)
}

/** Hinweis nach „Bild speichern“. */
export function saveOutcomeText(r: 'saved' | 'downloaded' | 'failed'): string {
  if (r === 'saved') return 'In der Galerie gespeichert (Bilder › Fitness).'
  if (r === 'downloaded') return 'Bild gespeichert – du findest es in deinen Downloads.'
  return 'Speichern ging nicht – nutz „Teilen“.'
}

/** Text teilen (Einkaufsliste, Einladungscode): App-Teilen-Menü bzw. Web-Share, sonst kopieren. */
export async function shareText(text: string, opts: { title?: string } = {}): Promise<TextShareOutcome> {
  if (isNative()) {
    try {
      const { Share } = await import('@capacitor/share')
      await Share.share({ title: opts.title, text, dialogTitle: opts.title })
      return 'shared'
    } catch (e) {
      if (isShareCancel(e)) return 'cancelled'
    }
  } else if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
    try {
      await navigator.share({ title: opts.title, text })
      return 'shared'
    } catch (e) {
      if (isShareCancel(e)) return 'cancelled'
    }
  }
  try {
    await navigator.clipboard.writeText(text)
    return 'copied'
  } catch {
    return 'failed'
  }
}
