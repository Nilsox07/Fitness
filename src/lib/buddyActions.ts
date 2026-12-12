// Buddy-Knopf: was auf der aktuellen Seite am häufigsten gebraucht wird – Aktionen ohne KI
// und passende Fragen an die KI. Reine Logik (getestet in buddyActions.test.ts).

export type BuddyActionIcon = 'camera' | 'scan' | 'search' | 'water' | 'play' | 'home' | 'scale' | 'activity' | 'chart'

export interface BuddyAction {
  id: string
  label: string
  icon: BuddyActionIcon
  /** Ziel-Route (inkl. Parameter, die den passenden Dialog öffnen) */
  to?: string
  /** Sonderaktion ohne Seitenwechsel */
  run?: 'water'
}

export type BuddyArea = 'today' | 'training' | 'nutrition' | 'progress' | 'social' | 'other'

const PROGRESS = [
  '/analytics',
  '/history',
  '/badges',
  '/cardio',
  '/insights',
  '/body',
  '/sleep',
  '/vitals',
  '/cycle',
  '/journal',
]

/** Bereich der Route – bestimmt Aktionen und Vorschläge. */
export function buddyArea(pathname: string, search = ''): BuddyArea {
  if (pathname === '/today') return search.includes('view=fortschritt') ? 'progress' : 'today'
  if (pathname === '/' && search.includes('view=verlauf')) return 'progress'
  if (PROGRESS.some((p) => pathname === p || pathname.startsWith(p + '/'))) return 'progress'
  if (pathname === '/' || ['/plans', '/exercises', '/quick'].some((p) => pathname.startsWith(p))) return 'training'
  if (['/nutrition', '/recipes', '/shopping'].some((p) => pathname.startsWith(p))) return 'nutrition'
  if (pathname.startsWith('/social') || pathname.startsWith('/feed')) return 'social'
  return 'other'
}

const A: Record<string, BuddyAction> = {
  photo: { id: 'photo', label: 'Essen-Foto', icon: 'camera', to: '/nutrition?add=photo' },
  scan: { id: 'scan', label: 'Scannen', icon: 'scan', to: '/nutrition?add=scan' },
  search: { id: 'search', label: 'Suchen', icon: 'search', to: '/nutrition?add=search' },
  water: { id: 'water', label: '+250 ml', icon: 'water', run: 'water' },
  start: { id: 'start', label: 'Training', icon: 'play', to: '/' },
  quick: { id: 'quick', label: 'Home-Workout', icon: 'home', to: '/quick' },
  weight: { id: 'weight', label: 'Gewicht', icon: 'scale', to: '/body' },
  activity: { id: 'activity', label: 'Aktivität', icon: 'activity', to: '/?do=activity' },
  stats: { id: 'stats', label: 'Fortschritt', icon: 'chart', to: '/today?view=fortschritt' },
}

/** Höchstens vier Aktionen, die zur Seite passen. Ohne Ernährungsmodul keine Essens-Aktionen. */
export function buddyActions(area: BuddyArea, showNutrition: boolean): BuddyAction[] {
  const food = (list: BuddyAction[]) => (showNutrition ? list : [])
  let list: BuddyAction[]
  switch (area) {
    case 'nutrition':
      list = food([A.photo, A.scan, A.search, A.water])
      break
    case 'training':
      list = [A.start, A.quick, A.activity, A.stats]
      break
    case 'progress':
      list = [A.weight, A.activity, A.stats, ...food([A.photo])]
      break
    default:
      list = [...food([A.photo, A.water]), A.start, A.weight]
  }
  if (list.length === 0) list = [A.start, A.quick, A.weight, A.stats]
  return list.slice(0, 4)
}

/** Begrüßung im leeren Buddy-Chat: kurz, mit Vornamen, falls bekannt. */
export function buddyGreeting(name?: string | null): { hi: string; ask: string } {
  const first = name?.trim().split(/\s+/)[0]
  return { hi: first ? `Hi ${first}!` : 'Hi!', ask: 'Was kann ich für dich tun?' }
}

/** Fragen an die KI, die auf der Seite naheliegen. */
export function buddySuggestions(area: BuddyArea, showNutrition: boolean): string[] {
  const food = (s: string[]) => (showNutrition ? s : [])
  switch (area) {
    case 'nutrition':
      return showNutrition
        ? [
            'Was soll ich heute Abend essen?',
            'Wie viel Eiweiß fehlt mir noch?',
            'Logg 200 g Magerquark und eine Banane',
          ]
        : ['Was steht heute an?']
    case 'training':
      return [
        'Ich hab nur 30 Minuten – was trainiere ich?',
        'Was kann ich statt Kniebeugen machen?',
        'Ich gehe heute um 18 Uhr ins Gym',
      ]
    case 'progress':
      return ['Wie lief meine Woche?', 'Wo werde ich stärker?', 'Bring mich zur Auswertung']
    case 'social':
      return ['Ich gehe heute um 18 Uhr ins Gym', 'Wie lief meine Woche?']
    default:
      return [
        'Was steht heute an?',
        ...food(['Wie viele Kalorien hab ich noch heute?']),
        'Ich hab nur 30 Minuten – was trainiere ich?',
      ]
  }
}
