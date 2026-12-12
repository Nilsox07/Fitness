// Freischalt-Enthüllung (Level 15 → Sonnenbrille). ?level=18 für eine Farbe.
import { show } from '../shell'
import { UnlockRevealHost, revealUnlocks } from '../../../src/components/buddy/UnlockReveal'
import { unlocksAtLevel } from '../../../src/lib/unlockReveal'

const level = Number(new URLSearchParams(location.search).get('level') ?? 15)
localStorage.setItem('unlocks_revealed', '[]')
show(<UnlockRevealHost />)
setTimeout(() => revealUnlocks(unlocksAtLevel(level)), 100)
