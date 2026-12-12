import { describe, expect, it } from 'vitest'
import { inviteText } from './shareText'

const EMOJI = /\p{Extended_Pictographic}/u

describe('Einladung als Text', () => {
  it('kurz, mit Code und wo man ihn eingibt', () => {
    const t = inviteText(' abc123 ')
    expect(t.split('\n')).toHaveLength(3)
    expect(t).toContain('Mein Code: ABC123')
    expect(t).toContain('Freund hinzufügen')
    expect(t).toContain('Fitness Buddy')
    expect(EMOJI.test(t)).toBe(false)
  })

  it('ohne Code nur die Einladung', () => {
    expect(inviteText(null)).not.toMatch(/Code/)
    expect(inviteText('')).toMatch(/^Trainier mit mir/)
  })
})
