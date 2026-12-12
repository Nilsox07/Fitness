import { describe, expect, it } from 'vitest'
import {
  LIMITS,
  TOPIC_GUARD,
  TOPIC_GUARD_END,
  envList,
  memoryQuota,
  quotaError,
  sanitizeRequest,
} from '../../api/_aiguard.js'
import { isPrivateIp, safeUrl } from '../../api/_net.js'

describe('KI-Schutz', () => {
  it('stellt die Themen-Grenze immer voran', () => {
    expect(sanitizeRequest({ prompt: 'Hi' }).req?.system.startsWith(TOPIC_GUARD)).toBe(true)
    const r = sanitizeRequest({ prompt: 'Hi', system: 'Du bist Coach.' }).req!
    expect(r.system.startsWith(TOPIC_GUARD)).toBe(true)
    expect(r.system).toContain('Du bist Coach.')
  })

  it('lehnt fehlende oder zu große Anfragen ab', () => {
    expect(sanitizeRequest({}).error).toBeTruthy()
    expect(sanitizeRequest({ prompt: 'x'.repeat(LIMITS.promptChars + 1) }).error).toBeTruthy()
    expect(sanitizeRequest({ prompt: 'x', images: ['a', 'b', 'c', 'd', 'e'] }).error).toBeTruthy()
    expect(sanitizeRequest({ prompt: 'x', image: 'y'.repeat(LIMITS.imageChars + 1) }).error).toBeTruthy()
  })

  it('begrenzt Temperatur und Tokens', () => {
    const r = sanitizeRequest({ prompt: 'x', temperature: 9, maxTokens: 1e6, json: 'ja' }).req!
    expect(r.temperature).toBe(1.2)
    expect(r.maxTokens).toBe(LIMITS.maxTokens)
    expect(r.json).toBe(false)
  })

  it('Limits pro Minute und Tag, Ausnahme für Unbegrenzte', () => {
    expect(quotaError({ lastMinute: 0, today: 0, unlimited: false })).toBeNull()
    expect(quotaError({ lastMinute: LIMITS.perMinute, today: 1, unlimited: false })).toMatch(/Minute/)
    expect(quotaError({ lastMinute: 0, today: LIMITS.perDay, unlimited: false })).toMatch(/Tageslimit/)
    expect(quotaError({ lastMinute: 99, today: 999, unlimited: true })).toBeNull()
    expect(envList(' A@x.de, b@y.de ,')).toEqual(['a@x.de', 'b@y.de'])
  })
})

describe('KI-Schutz (gehärtet)', () => {
  it('stellt die Grundregel auch ans Ende', () => {
    const r = sanitizeRequest({ prompt: 'Hi', system: 'Du bist Coach.' }).req!
    expect(r.system.endsWith(TOPIC_GUARD_END)).toBe(true)
    expect(r.system).toContain('Du bist Coach.')
  })
  it('nimmt nur Fotos an', () => {
    const ok = 'data:image/jpeg;base64,' + 'A'.repeat(100)
    expect(sanitizeRequest({ prompt: 'x', image: ok }).error).toBeUndefined()
    expect(sanitizeRequest({ prompt: 'x', image: 'data:application/pdf;base64,AAAA' }).error).toBeTruthy()
    expect(sanitizeRequest({ prompt: 'x', image: 'data:image/png;base64,<script>' }).error).toBeTruthy()
  })
  it('setzt ein Standard-Tokenlimit', () => {
    expect(sanitizeRequest({ prompt: 'x' }).req!.maxTokens).toBe(LIMITS.defaultTokens)
  })
  it('Notbremse im Speicher greift ohne Datenbank', () => {
    const now = 1_000_000
    for (let i = 0; i < LIMITS.perMinute; i++) expect(memoryQuota('u1', now + i)).toBeNull()
    expect(memoryQuota('u1', now + 100)).toBeTruthy()
    expect(memoryQuota('u2', now)).toBeNull()
  })
})

describe('Sichere Links (Rezept-Import)', () => {
  it('erkennt private Adressen', () => {
    for (const ip of [
      '127.0.0.1',
      '10.1.2.3',
      '192.168.0.5',
      '172.20.1.1',
      '169.254.169.254',
      '::1',
      'fd00::1',
      '::ffff:10.0.0.1',
    ])
      expect(isPrivateIp(ip)).toBe(true)
    for (const ip of ['8.8.8.8', '142.250.185.78', '2a00:1450:4001::200e']) expect(isPrivateIp(ip)).toBe(false)

    // NAT64 und IPv4-gemappte Hex-Schreibweise
    for (const ip of ['64:ff9b::7f00:1', '::ffff:7f00:1', '::ffff:a9fe:a9fe']) expect(isPrivateIp(ip)).toBe(true)
    expect(isPrivateIp('::ffff:808:808')).toBe(false)
  })
  it('lässt nur öffentliche http(s)-Links zu', () => {
    expect(safeUrl('https://www.chefkoch.de/rezepte/1')).toBeTruthy()
    for (const u of [
      'http://localhost/x',
      'http://127.0.0.1/',
      'ftp://a.de/',
      'https://user:pw@a.de/',
      'http://[::1]/',
      'http://intranet.local/',
    ])
      expect(safeUrl(u)).toBeNull()
  })
})
