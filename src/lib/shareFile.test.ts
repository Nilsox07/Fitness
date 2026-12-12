import { describe, expect, it } from 'vitest'
import { isShareCancel, saveOutcomeText, shareOutcomeText, textShareOutcomeText } from './shareFile'

describe('shareFile', () => {
  it('erkennt Abbruch im Teilen-Menü', () => {
    expect(isShareCancel(Object.assign(new Error('x'), { name: 'AbortError' }))).toBe(true)
    expect(isShareCancel(new Error('Share canceled'))).toBe(true)
    expect(isShareCancel(new Error('Permission denied'))).toBe(false)
  })

  it('Hinweis passt zum echten Ergebnis', () => {
    expect(shareOutcomeText('shared')).toBeNull()
    expect(shareOutcomeText('cancelled')).toBeNull()
    expect(shareOutcomeText('downloaded')).toMatch(/gespeichert/)
    expect(shareOutcomeText('failed')).toMatch(/nicht/)
  })

  it('Hinweise nach Text-Teilen und Speichern', () => {
    expect(textShareOutcomeText('shared')).toBeNull()
    expect(textShareOutcomeText('cancelled')).toBeNull()
    expect(textShareOutcomeText('copied', 'Einkaufsliste')).toMatch(/^Einkaufsliste kopiert/)
    expect(textShareOutcomeText('failed')).toMatch(/nicht/)
    expect(saveOutcomeText('saved')).toMatch(/Galerie/)
    expect(saveOutcomeText('downloaded')).toMatch(/Downloads/)
    expect(saveOutcomeText('failed')).toMatch(/Teilen/)
  })
})
