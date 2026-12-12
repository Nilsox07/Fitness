// Sicheres Laden fremder Links (Rezept-Import): nur öffentliche http(s)-Ziele,
// jede Weiterleitung wird neu geprüft, Hostnamen dürfen nicht auf interne Adressen zeigen.
import { lookup } from 'node:dns/promises'
import dns from 'node:dns'
import http from 'node:http'
import https from 'node:https'
import { Readable } from 'node:stream'

/** Private, lokale oder reservierte IP? (IPv4 + gängige IPv6-Fälle) */
export function isPrivateIp(ip) {
  const s = String(ip || '').toLowerCase()
  if (s.includes(':')) {
    if (s === '::1' || s === '::') return true
    if (s.startsWith('fc') || s.startsWith('fd') || s.startsWith('fe80')) return true
    // NAT64 (64:ff9b::/96) zeigt auf IPv4 – lieber sperren
    if (s.startsWith('64:ff9b:')) return true
    const m = /::ffff:(\d+\.\d+\.\d+\.\d+)$/.exec(s)
    if (m) return isPrivateIp(m[1])
    // ::ffff:7f00:1 (IPv4-gemappt in Hex-Schreibweise)
    const h = /::ffff:([0-9a-f]{1,4}):([0-9a-f]{1,4})$/.exec(s)
    if (h) {
      const hi = parseInt(h[1], 16)
      const lo = parseInt(h[2], 16)
      return isPrivateIp(`${hi >> 8}.${hi & 255}.${lo >> 8}.${lo & 255}`)
    }
    return false
  }
  const p = s.split('.').map(Number)
  if (p.length !== 4 || p.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) return true
  const [a, b] = p
  return (
    a === 0 ||
    a === 10 ||
    a === 127 ||
    (a === 100 && b >= 64 && b <= 127) ||
    (a === 169 && b === 254) ||
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 168) ||
    (a === 198 && (b === 18 || b === 19)) ||
    a >= 224
  )
}

/** Nur öffentliche http(s)-Adressen – keine internen Hosts oder IP-Literale. */
export function safeUrl(raw) {
  let u
  try {
    u = new URL(String(raw).trim())
  } catch {
    return null
  }
  if (u.protocol !== 'https:' && u.protocol !== 'http:') return null
  if (u.username || u.password) return null
  const h = u.hostname
  if (!h.includes('.') || /^[\d.]+$/.test(h) || h.includes(':') || h.startsWith('[')) return null
  if (/(^|\.)(localhost|local|internal|lan|home|intranet)$/.test(h)) return null
  return u
}

async function resolvesPublic(host) {
  try {
    const addrs = await lookup(host, { all: true })
    return addrs.length > 0 && addrs.every((a) => !isPrivateIp(a.address))
  } catch {
    return false
  }
}

/**
 * DNS-Auflösung für die eigentliche Verbindung: nur öffentliche Adressen. So kann ein Name nicht
 * zwischen Prüfung und Verbindung auf eine interne Adresse umspringen (DNS-Rebinding).
 */
function publicLookup(hostname, options, cb) {
  dns.lookup(hostname, { all: true }, (err, addrs) => {
    if (err) return cb(err)
    if (!addrs.length || addrs.some((a) => isPrivateIp(a.address))) return cb(new Error('Ziel nicht erlaubt'))
    if (options && options.all) return cb(null, addrs)
    cb(null, addrs[0].address, addrs[0].family)
  })
}

/** Ein GET ohne automatische Weiterleitung, Verbindung nur zu geprüften Adressen. */
function pinnedGet(u, init) {
  return new Promise((resolve, reject) => {
    const mod = u.protocol === 'https:' ? https : http
    const req = mod.request(
      u,
      { method: 'GET', headers: init.headers, lookup: publicLookup, signal: init.signal },
      (res) => {
        const headers = new Headers()
        for (const [k, v] of Object.entries(res.headers)) {
          if (Array.isArray(v)) v.forEach((x) => headers.append(k, x))
          else if (v != null) headers.set(k, String(v))
        }
        const status = Math.min(599, Math.max(200, res.statusCode || 500))
        const body = status === 204 || status === 304 ? null : Readable.toWeb(res)
        resolve(new Response(body, { status, headers }))
      },
    )
    req.on('error', reject)
    req.end()
  })
}

/**
 * fetch mit Prüfung je Sprung: höchstens `maxRedirects` Weiterleitungen, jedes Ziel öffentlich.
 * Liefert die Response oder null (unsicher/nicht erreichbar).
 */
export async function safeFetch(raw, init = {}, maxRedirects = 4) {
  let u = safeUrl(raw)
  for (let hop = 0; u && hop <= maxRedirects; hop++) {
    if (!(await resolvesPublic(u.hostname))) return null
    const res = await pinnedGet(u, init)
    if (res.status >= 300 && res.status < 400) {
      const loc = res.headers.get('location')
      if (!loc) return null
      u = safeUrl(new URL(loc, u).href)
      continue
    }
    return res
  }
  return null
}
