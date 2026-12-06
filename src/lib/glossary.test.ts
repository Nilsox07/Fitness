import { describe, expect, it } from 'vitest'
import { GLOSSARY } from './glossary'

describe('Fachwörter', () => {
  it('erklärt jedes Wort in einem kurzen Satz', () => {
    for (const text of Object.values(GLOSSARY)) {
      expect(text.length).toBeGreaterThan(20)
      expect(text.length).toBeLessThan(130)
    }
  })
})
