// Kleine ZIP-Lesefunktion ohne Zusatz-Bibliothek: Inhaltsverzeichnis am Ende lesen, Dateien „stored“ (0)
// oder „deflate“ (8) mit der eingebauten DecompressionStream entpacken (Android-WebView/Chrome, Node 18+).
// MyFitnessPal und Hevy liefern ihre Exporte teils als ZIP. Reine Logik – getestet in zip.test.ts.

export interface ZipEntry {
  name: string
  size: number
  read: () => Promise<Uint8Array>
}

export function isZip(bytes: Uint8Array): boolean {
  return bytes.length >= 4 && bytes[0] === 0x50 && bytes[1] === 0x4b && bytes[2] === 0x03 && bytes[3] === 0x04
}

/** Kann das Gerät ZIP-Dateien entpacken? */
export function canUnzip(): boolean {
  if (typeof DecompressionStream === 'undefined') return false
  try {
    new DecompressionStream('deflate-raw' as CompressionFormat)
    return true
  } catch {
    return false
  }
}

export class ZipError extends Error {}

/** Einträge einer ZIP-Datei (ohne Ordner). Wirft ZipError bei kaputten oder verschlüsselten Dateien. */
export function readZip(bytes: Uint8Array): ZipEntry[] {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  // Ende des Inhaltsverzeichnisses suchen (Signatur 0x06054b50, max. 64 KB Kommentar dahinter)
  let eocd = -1
  for (let i = bytes.length - 22; i >= Math.max(0, bytes.length - 22 - 0xffff); i--) {
    if (view.getUint32(i, true) === 0x06054b50) {
      eocd = i
      break
    }
  }
  if (eocd < 0) throw new ZipError('Die ZIP-Datei ist unvollständig.')
  const count = view.getUint16(eocd + 10, true)
  let p = view.getUint32(eocd + 16, true)
  if (count === 0xffff || p === 0xffffffff) throw new ZipError('Diese ZIP-Datei ist zu groß – bitte erst entpacken.')
  const out: ZipEntry[] = []
  const utf8 = new TextDecoder('utf-8')
  for (let n = 0; n < count; n++) {
    if (p + 46 > bytes.length || view.getUint32(p, true) !== 0x02014b50)
      throw new ZipError('Die ZIP-Datei ist beschädigt.')
    const flags = view.getUint16(p + 8, true)
    const method = view.getUint16(p + 10, true)
    const compSize = view.getUint32(p + 20, true)
    const size = view.getUint32(p + 24, true)
    const nameLen = view.getUint16(p + 28, true)
    const extraLen = view.getUint16(p + 30, true)
    const commentLen = view.getUint16(p + 32, true)
    const local = view.getUint32(p + 42, true)
    const name = utf8.decode(bytes.subarray(p + 46, p + 46 + nameLen))
    p += 46 + nameLen + extraLen + commentLen
    if (name.endsWith('/')) continue
    if (flags & 1) throw new ZipError('Die ZIP-Datei ist verschlüsselt – bitte erst entpacken.')
    if (method !== 0 && method !== 8) throw new ZipError('Dieses ZIP-Format kennen wir nicht – bitte erst entpacken.')
    out.push({
      name,
      size,
      read: async () => {
        if (view.getUint32(local, true) !== 0x04034b50) throw new ZipError('Die ZIP-Datei ist beschädigt.')
        const start = local + 30 + view.getUint16(local + 26, true) + view.getUint16(local + 28, true)
        const data = bytes.subarray(start, start + compSize)
        return method === 0 ? data : inflate(data)
      },
    })
  }
  return out
}

async function inflate(data: Uint8Array): Promise<Uint8Array> {
  if (!canUnzip()) throw new ZipError('ZIP bitte erst entpacken und die CSV-Datei wählen.')
  const stream = new Blob([data as BlobPart])
    .stream()
    .pipeThrough(new DecompressionStream('deflate-raw' as CompressionFormat))
  return new Uint8Array(await new Response(stream).arrayBuffer())
}
