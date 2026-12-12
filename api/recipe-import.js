// Holt zu einem geteilten Link (TikTok, Instagram, YouTube, Pinterest, Rezeptseiten)
// Bildunterschrift, Titel, Vorschaubild und – falls vorhanden – strukturierte
// Rezeptdaten (schema.org/Recipe). Die eigentliche Rezept-Erkennung macht danach
// die KI im Browser über /api/ai.
//
// POST /api/recipe-import { url } -> { source, url, title, caption, author, image, recipe }
import { safeFetch, safeUrl } from './_net.js'
import { userFromAuth } from './_fitbit.js'
import { cors } from './_cors.js'

const UA =
  'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/129.0 Mobile Safari/537.36'
const MAX_IMAGE_BYTES = 1_500_000

function sourceOf(host) {
  if (/tiktok\.com$/.test(host)) return 'TikTok'
  if (/instagram\.com$/.test(host)) return 'Instagram'
  if (/(youtube\.com|youtu\.be)$/.test(host)) return 'YouTube'
  if (/pinterest\.[a-z.]+$|pin\.it$/.test(host)) return 'Pinterest'
  if (/facebook\.com$|fb\.watch$/.test(host)) return 'Facebook'
  return host.replace(/^www\./, '')
}

/** Body lesen, höchstens `max` Bytes (Rest wird abgebrochen) – kein Speicher-Überlauf bei Riesen-Antworten. */
async function readCapped(r, max, ctrl) {
  const reader = r.body?.getReader()
  if (!reader) return { buf: Buffer.alloc(0), truncated: false }
  const chunks = []
  let total = 0
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    total += value.byteLength
    if (total > max) {
      chunks.push(Buffer.from(value).subarray(0, value.byteLength - (total - max)))
      ctrl.abort()
      return { buf: Buffer.concat(chunks), truncated: true }
    }
    chunks.push(Buffer.from(value))
  }
  return { buf: Buffer.concat(chunks), truncated: false }
}

/**
 * Link laden: Zeitlimit gilt bis der Inhalt gelesen ist, Größe begrenzt.
 * Gibt ein kleines Response-ähnliches Objekt zurück (ok, status, headers, text(), json(), arrayBuffer()).
 */
async function get(url, accept = 'text/html', ua = UA, max = 2_000_000) {
  const ctrl = new AbortController()
  const t = setTimeout(() => ctrl.abort(), 8000)
  try {
    // Jede Weiterleitung wird geprüft – kein Umweg auf interne Adressen (SSRF)
    const r = await safeFetch(url, {
      headers: { 'user-agent': ua, accept, 'accept-language': 'de-DE,de;q=0.9,en;q=0.8' },
      signal: ctrl.signal,
    })
    if (!r) throw new Error('Link nicht erlaubt')
    const { buf, truncated } = await readCapped(r, max, ctrl)
    return {
      ok: r.ok,
      status: r.status,
      headers: r.headers,
      truncated,
      text: async () => buf.toString('utf8'),
      json: async () => JSON.parse(buf.toString('utf8')),
      arrayBuffer: async () => buf,
    }
  } finally {
    clearTimeout(t)
  }
}

/**
 * Instagram: Die normale Seite verlangt eine Anmeldung, die offizielle
 * Einbettungsseite (für Webseiten gedacht) enthält aber Bildunterschrift,
 * Konto und Vorschaubild.
 */
async function instagramEmbed(u) {
  const code = /\/(?:p|reel|reels|tv)\/([A-Za-z0-9_-]+)/.exec(u.pathname)?.[1]
  if (!code) return null
  const r = await get(`https://www.instagram.com/p/${code}/embed/captioned/`, 'text/html', 'facebookexternalhit/1.1')
  if (!r.ok) return null
  const html = await r.text()
  const start = html.indexOf('class="Caption"')
  let caption = ''
  let author = ''
  if (start >= 0) {
    const end = html.indexOf('class="CaptionComments"', start)
    const chunk = html.slice(start, end > start ? end : start + 20000)
    author = decode(/class="CaptionUsername"[^>]*>([^<]*)</.exec(chunk)?.[1] ?? '')
    caption = decode(
      chunk
        .replace(/^class="Caption">/, '')
        .replace(/<a class="CaptionUsername"[^>]*>[^<]*<\/a>/, '')
        .replace(/<br\s*\/?>/gi, '\n')
        .replace(/<[^>]+>/g, ''),
    )
      .replace(/\n{3,}/g, '\n\n')
      .trim()
  }
  const img = /<img[^>]+class="EmbeddedMediaImage"[^>]*\ssrc="([^"]+)"/.exec(html)?.[1]
  return { caption, author, image: img ? decode(img) : '' }
}

function decode(s) {
  return String(s ?? '')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&#x27;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
}

function meta(html, prop) {
  const re = new RegExp(`<meta[^>]+(?:property|name)=["']${prop}["'][^>]*>`, 'i')
  const tag = re.exec(html)?.[0]
  if (!tag) return ''
  return decode(/content=["']([^"']*)["']/i.exec(tag)?.[1] ?? '')
}

/** schema.org/Recipe aus JSON-LD (Rezeptseiten wie Chefkoch, Lecker, Blogs). */
function jsonLdRecipe(html) {
  const blocks = html.match(/<script[^>]+application\/ld\+json[^>]*>[\s\S]*?<\/script>/gi) || []
  for (const b of blocks) {
    try {
      const data = JSON.parse(b.replace(/^<script[^>]*>/i, '').replace(/<\/script>$/i, ''))
      const items = [data, ...(Array.isArray(data) ? data : []), ...(data['@graph'] || [])].flat()
      const r = items.find((x) => x && [].concat(x['@type']).includes('Recipe'))
      if (!r) continue
      const steps = []
      for (const s of [].concat(r.recipeInstructions || [])) {
        if (typeof s === 'string') steps.push(s)
        else if (s?.itemListElement) for (const x of s.itemListElement) steps.push(x.text || x.name || '')
        else if (s?.text) steps.push(s.text)
      }
      return {
        name: decode(r.name || ''),
        yield: decode([].concat(r.recipeYield || [])[0] || ''),
        ingredients: []
          .concat(r.recipeIngredient || [])
          .map(decode)
          .slice(0, 40),
        steps: steps.map(decode).filter(Boolean).slice(0, 20),
        nutrition: r.nutrition || null,
      }
    } catch {
      /* kaputtes JSON-LD ignorieren */
    }
  }
  return null
}

async function imageAsDataUrl(src) {
  const u = safeUrl(src)
  if (!u) return null
  try {
    const r = await get(u.href, 'image/*', UA, MAX_IMAGE_BYTES)
    if (!r.ok || r.truncated) return null
    const type = r.headers.get('content-type') || 'image/jpeg'
    if (!type.startsWith('image/')) return null
    const buf = Buffer.from(await r.arrayBuffer())
    if (buf.length > MAX_IMAGE_BYTES) return null
    return `data:${type.split(';')[0]};base64,${buf.toString('base64')}`
  } catch {
    return null
  }
}

export default async function handler(req, res) {
  if (cors(req, res)) return
  try {
    await importHandler(req, res)
  } catch (e) {
    console.error('recipe-import', e?.message)
    res.status(500).json({ error: 'Link konnte nicht geladen werden.' })
  }
}

async function importHandler(req, res) {
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'method' })
    return
  }
  const user = await userFromAuth(req)
  if (!user) {
    res.status(401).json({ error: 'Bitte anmelden.' })
    return
  }
  const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body || {}
  const u = safeUrl(body.url)
  if (!u) {
    res.status(400).json({ error: 'Das ist kein gültiger Link.' })
    return
  }

  const out = {
    source: sourceOf(u.hostname),
    url: u.href,
    title: '',
    caption: '',
    author: '',
    image: null,
    recipe: null,
  }
  let thumb = ''

  try {
    // TikTok und YouTube haben offene oEmbed-Schnittstellen mit der Bildunterschrift bzw. dem Titel.
    if (out.source === 'TikTok' || out.source === 'YouTube') {
      const api =
        out.source === 'TikTok'
          ? `https://www.tiktok.com/oembed?url=${encodeURIComponent(u.href)}`
          : `https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(u.href)}`
      const r = await get(api, 'application/json')
      if (r.ok) {
        const o = await r.json()
        out.caption = decode(o.title || '')
        out.author = decode(o.author_name || '')
        thumb = o.thumbnail_url || ''
      }
    }

    if (out.source === 'Instagram') {
      const ig = await instagramEmbed(u)
      if (ig) {
        out.caption = ig.caption
        out.author = ig.author
        thumb = ig.image
      }
    }

    // Seite selbst: Open-Graph-Texte, Vorschaubild, ggf. strukturiertes Rezept.
    // (Instagram verlangt dort eine Anmeldung – überspringen.)
    const page = out.source === 'Instagram' ? null : await get(u.href)
    if (page?.ok && (page.headers.get('content-type') || '').includes('html')) {
      const html = (await page.text()).slice(0, 2_000_000)
      out.title = meta(html, 'og:title') || decode(/<title>([^<]*)<\/title>/i.exec(html)?.[1] ?? '')
      const desc = meta(html, 'og:description') || meta(html, 'description')
      if (desc && desc.length > out.caption.length) out.caption = desc
      thumb = thumb || meta(html, 'og:image')
      out.recipe = jsonLdRecipe(html)
    }
  } catch {
    /* Netzwerkfehler → mit dem weitermachen, was da ist */
  }

  // Vorschaubild für die Ansicht (und für die KI, wenn im Text kaum etwas steht).
  if (thumb) out.image = await imageAsDataUrl(thumb)

  res.status(200).json(out)
}
