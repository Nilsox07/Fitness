import { describe, expect, it } from 'vitest'
import { detectDateOrder, localIso, monthRange, parseDateTime, trainingDate } from './dates'

describe('Datum lesen', () => {
  it('ISO mit und ohne Uhrzeit', () => {
    expect(parseDateTime('2024-01-15')).toEqual({ date: '2024-01-15', time: null })
    expect(parseDateTime('2024-01-15 07:31:22')).toEqual({ date: '2024-01-15', time: '07:31:22' })
    expect(parseDateTime('2024/1/5 7:05')).toEqual({ date: '2024-01-05', time: '07:05:00' })
    expect(parseDateTime('2024.01.15')).toEqual({ date: '2024-01-15', time: null })
  })

  it('ISO mit Zeitzone → lokales Datum', () => {
    const d = new Date(Date.UTC(2024, 0, 15, 12, 0, 0))
    const local = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
    expect(parseDateTime('2024-01-15T12:00:00.000Z')?.date).toBe(local)
  })

  it('deutsch und mit Schrägstrich', () => {
    expect(parseDateTime('15.01.2024')).toEqual({ date: '2024-01-15', time: null })
    expect(parseDateTime('5.1.24 18:30')).toEqual({ date: '2024-01-05', time: '18:30:00' })
    expect(parseDateTime('01/15/2024', 'mdy')?.date).toBe('2024-01-15')
    expect(parseDateTime('15/01/2024', 'mdy')?.date).toBe('2024-01-15') // 15 kann kein Monat sein
    expect(parseDateTime('03/04/2024', 'dmy')?.date).toBe('2024-04-03')
    expect(parseDateTime('03/04/2024', 'mdy')?.date).toBe('2024-03-04')
    expect(parseDateTime('1/15/2024 6:30 PM')).toEqual({ date: '2024-01-15', time: '18:30:00' })
  })

  it('Monatsnamen englisch und deutsch (Hevy & Co.)', () => {
    expect(parseDateTime('15 Jan 2024, 18:30')).toEqual({ date: '2024-01-15', time: '18:30:00' })
    expect(parseDateTime('Jan 15, 2024 6:30 PM')).toEqual({ date: '2024-01-15', time: '18:30:00' })
    expect(parseDateTime('15. März 2024')).toEqual({ date: '2024-03-15', time: null })
    expect(parseDateTime('Mo., 2. Dez. 2024')?.date).toBe('2024-12-02')
  })

  it('lehnt Unsinn ab', () => {
    expect(parseDateTime('')).toBeNull()
    expect(parseDateTime('hallo')).toBeNull()
    expect(parseDateTime('2024-02-30')).toBeNull()
    expect(parseDateTime('31.13.2024')).toBeNull()
  })

  it('bestimmt Tag/Monat-Reihenfolge über die Spalte', () => {
    expect(detectDateOrder(['01/02/2024', '13/02/2024'])).toBe('dmy')
    expect(detectDateOrder(['01/02/2024', '02/13/2024'])).toBe('mdy')
    expect(detectDateOrder(['01/02/2024'])).toBe('mdy')
    expect(detectDateOrder(['01.02.2024'])).toBe('dmy')
    expect(detectDateOrder(['2024-01-02'])).toBe('dmy')
  })

  it('Training nach Mitternacht zählt zum Vortag', () => {
    expect(trainingDate({ date: '2024-03-01', time: '01:30:00' }, 4)).toBe('2024-02-29')
    expect(trainingDate({ date: '2024-03-01', time: '18:00:00' }, 4)).toBe('2024-03-01')
    expect(trainingDate({ date: '2024-03-01', time: null }, 4)).toBe('2024-03-01')
  })

  it('Zeitraum-Text', () => {
    expect(monthRange('2024-01-03', '2026-12-01')).toBe('Jan 2024 – Dez 2026')
    expect(monthRange('2024-03-03', '2024-03-20')).toBe('Mär 2024')
    expect(monthRange(null, null)).toBe('')
    expect(localIso('2024-01-15', '18:30:00')).toBe(new Date(2024, 0, 15, 18, 30).toISOString())
  })
})
