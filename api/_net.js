// Sicheres Laden fremder Links (Rezept-Import): nur öffentliche http(s)-Ziele,
// jede Weiterleitung wird neu geprüft, Hostnamen dürfen nicht auf interne Adressen zeigen.
import { lookup } from 'node:dns/promises'

/** Private, lokale oder reservierte IP? (IPv4 + gängige IPv6-Fälle) */
export function isPrivateIp(ip) {
  const s = String(ip || '').toLowerCase()
  if (s.includes(':')) {
    if (s === '::1' || s === '::') return true
    if (s.startsWith('fc') || s.startsWith('fd') || s.startsWith('fe80')) return true
    const m = /::ffff:(\d+\.\d+\.\d+\.\d+)$/.exec(s)
    return m ? isPrivateIp(m[1]) : false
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
 * fetch mit Prüfung je Sprung: höchstens `maxRedirects` Weiterleitungen, jedes Ziel öffentlich.
 * Liefert die Response oder null (unsicher/nicht erreichbar).
 */
export async function safeFetch(raw, init = {}, maxRedirects = 4) {
  let u = safeUrl(raw)
  for (let hop = 0; u && hop <= maxRedirects; hop++) {
    if (!(await resolvesPublic(u.hostname))) return null
    const res = await fetch(u.href, { ...init, redirect: 'manual' })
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
