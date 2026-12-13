// Großer Buddy-Moment (Feier). ?v=finish | level | evolve | goal
import { show } from '../shell'
import { BuddyMoment, type BuddyMomentOptions } from '../../../src/components/buddy/BuddyMoment'

const v = new URLSearchParams(location.search).get('v') ?? 'finish'
const MOMENTS: Record<string, BuddyMomentOptions> = {
  finish: {
    mood: 'proud',
    title: 'Training geschafft!',
    subtitle: 'Neuer Rekord – ich bin so stolz auf dich!',
    chips: [
      { value: '52', label: 'Min' },
      { value: '9', label: 'Sätze' },
      { value: '4.860', label: 'kg' },
      { value: '1', label: 'Rekord', accent: true },
    ],
    autoDismissMs: 0,
  },
  level: {
    title: 'Level 12 erreicht!',
    subtitle: 'Weiter so – beim nächsten Level wartet vielleicht ein neues Outfit.',
    chips: [
      { value: '12', label: 'Level' },
      { value: '41', label: 'Trainings' },
      { value: '5.240', label: 'XP' },
    ],
    action: { label: 'Teilen', onClick: () => {} },
    autoDismissMs: 0,
  },
  evolve: {
    title: 'Dein Buddy ist gewachsen!',
    subtitle: 'Stufe 3 – sieh dir das an.',
    stage: 3,
    fromStage: 2,
    chips: ['30 Trainings'],
    autoDismissMs: 0,
  },
  goal: {
    mood: 'proud',
    title: 'Wochenziel geschafft!',
    subtitle: '3 von 3 Trainings – ich bin so stolz auf dich!',
    chips: [
      { value: '3', label: 'Trainings' },
      { value: '27', label: 'Gesamt' },
    ],
    confetti: false,
  },
}
show(<BuddyMoment moment={MOMENTS[v] ?? MOMENTS.finish} onClose={() => {}} />)
