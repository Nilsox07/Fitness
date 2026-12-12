import { describe, expect, it } from 'vitest'
import {
  detectDecimal,
  detectDelimiter,
  findCol,
  metersPer,
  parseCsv,
  parseDuration,
  parseNum,
  readTable,
  toKg,
  unitOf,
  weightUnitOf,
} from './csv'

describe('CSV lesen', () => {
  it('erkennt Komma, Semikolon und Tab als Trenner', () => {
    expect(detectDelimiter('a,b,c\n1,2,3')).toBe(',')
    expect(detectDelimiter('Datum;Gewicht\n01.02.2024;80,5\n02.02.2024;80,1')).toBe(';')
    expect(detectDelimiter('a\tb\n1\t2')).toBe('\t')
    // Dezimalkommas in Anführungszeichen verwirren nicht
    expect(detectDelimiter('Date,Weight\n2024-01-01,"80,5"\n2024-01-02,"80,1"')).toBe(',')
  })

  it('liest Anführungszeichen mit Zeilenumbrüchen, doppelte Anführungszeichen und CRLF', () => {
    const rows = parseCsv('a,b,c\r\n"x, y","Zeile 1\nZeile 2","sagt ""hi"""\r\n\r\n1,,3\r\n')
    expect(rows).toEqual([
      ['a', 'b', 'c'],
      ['x, y', 'Zeile 1\nZeile 2', 'sagt "hi"'],
      ['1', '', '3'],
    ])
  })

  it('entfernt BOM und nutzt eine Kommentar-Kopfzeile (Libra)', () => {
    const t = readTable('﻿#Version:6\n#Units:kg\n#date;weight;weight trend\n2024-01-01T07:30:00.000Z;80.5;80.5\n')
    expect(t.headers).toEqual(['date', 'weight', 'weight trend'])
    expect(t.rows).toHaveLength(1)
    expect(t.comments).toContain('Units:kg')
    expect(t.delimiter).toBe(';')
  })

  it('findet Spalten exakt, mit Einheit in Klammern oder als Endung', () => {
    const h = ['Date', 'Weight (kg)', 'Reps', 'Wdh_rechts', 'weight_lbs']
    expect(findCol(h, ['weight'])).toBe(1)
    expect(findCol(h, ['wdh', 'reps'])).toBe(2)
    expect(findCol(['Datum', 'Gewicht kg'], ['gewicht'])).toBe(1)
    expect(findCol(h, ['nope'])).toBe(-1)
    expect(unitOf('Weight (lbs)')).toBe('lbs')
    expect(unitOf('weight_kg')).toBe('kg')
    expect(weightUnitOf(unitOf('Weight (kgs)'))).toBe('kg')
    expect(weightUnitOf(null)).toBeNull()
  })
})

describe('Zahlen, Einheiten, Dauer', () => {
  it('versteht Dezimalkomma, Tausenderpunkte und Einheiten', () => {
    expect(parseNum('80,5')).toBe(80.5)
    expect(parseNum('80.5')).toBe(80.5)
    expect(parseNum('1.234,5')).toBe(1234.5)
    expect(parseNum('1,234.5')).toBe(1234.5)
    expect(parseNum('82,4 kg')).toBe(82.4)
    expect(parseNum('1,234')).toBe(1234)
    expect(parseNum('1,234', ',')).toBe(1.234)
    expect(parseNum('2.500', ',')).toBe(2500)
    expect(parseNum('')).toBeNull()
    expect(parseNum('-')).toBeNull()
    expect(parseNum(undefined)).toBeNull()
  })

  it('schätzt das Dezimalzeichen einer Datei', () => {
    expect(detectDecimal(['60,5', '62,5', '10'])).toBe(',')
    expect(detectDecimal(['60.5', '62.5'])).toBe('.')
    expect(detectDecimal(['60', '62'], ',')).toBe(',')
  })

  it('rechnet lbs in kg und Strecken in Meter um', () => {
    expect(toKg(135, 'lbs')).toBe(61.23)
    expect(toKg(60, 'kg')).toBe(60)
    expect(metersPer('mi')).toBeCloseTo(1609.344)
    expect(metersPer('meters')).toBe(1)
    expect(metersPer(null, 1000)).toBe(1000)
  })

  it('liest Dauer-Angaben', () => {
    expect(parseDuration('1h 2m')).toBe(3720)
    expect(parseDuration('45m')).toBe(2700)
    expect(parseDuration('1 h 5 min')).toBe(3900)
    expect(parseDuration('30s')).toBe(30)
    expect(parseDuration('0:30:00')).toBe(1800)
    expect(parseDuration('45:30')).toBe(2730)
    expect(parseDuration('1800')).toBe(1800)
    expect(parseDuration('30', 'min')).toBe(1800)
    expect(parseDuration('')).toBeNull()
  })
})
