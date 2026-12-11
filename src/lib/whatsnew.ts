// „Was ist neu?" — wird beim ersten Öffnen nach einem Versions-Update gezeigt.
// Für ein neues Release: APP_VERSION erhöhen und oben ein RELEASE-Objekt ergänzen.

export const APP_VERSION = '3.0'

export interface Release {
  version: string
  title: string
  groups: { title: string; items: string[] }[]
}

export const RELEASES: Release[] = [
  {
    version: '3.0',
    title: 'Neues Design ✨',
    groups: [
      {
        title: '🎨 Ein Look für alles',
        items: [
          'Eine Kartenform überall: weiße Karten auf ruhigem Grau, oben je Seite das Wichtigste groß.',
          'Neue App-Farbe Lime – unter Profil › Aussehen.',
        ],
      },
      {
        title: '🧭 Schneller ans Ziel',
        items: [
          'Die Menüleiste schwebt unten: Heute, Training, Ernährung, Community.',
          'Neuer Buddy-Knopf daneben – mit passenden Aktionen und Fragen für jede Seite.',
          'Fortschritt findest du unter Training › Verlauf.',
        ],
      },
      {
        title: '🍎 Schneller eintragen',
        items: ['Essen-Foto jetzt auch aus der Galerie.', 'Favoriten: dein Lieblingsessen mit einem Tipp eintragen.'],
      },
    ],
  },
  {
    version: '2.0',
    title: 'Großes Update 🎉',
    groups: [
      {
        title: '✨ KI-Assistent',
        items: [
          'Neuer Assistent (✨-Button): per Text oder Sprache Fragen stellen, Essen loggen, Übungen anlegen oder navigieren.',
          'Coach-Chat & Wochen-Review auf Basis deiner echten Daten.',
        ],
      },
      {
        title: '🍎 Ernährung mit KI',
        items: [
          'Foto → Nährwerte, freie Texteingabe und Essensplan-Generator.',
          'Rezept aus Kühlschrank-Foto oder Text — speichern & mit Freunden teilen.',
          'Mahlzeiten-Gruppen, Wasser-Tracking, Körpergewicht, mehr Kalorien an Trainingstagen.',
        ],
      },
      {
        title: '🏋️ Training',
        items: [
          'Übung per Sprache anlegen; ganze Geräteliste des Studios per Foto/Text importieren.',
          'Sekundärmuskeln je Übung + automatische Muskel-Erkennung.',
          'Alternative finden, wenn ein Gerät besetzt ist.',
          'Pausentimer, Geräte-/Sitz-Notiz, dynamischer Aufwärmsatz.',
        ],
      },
      {
        title: '📈 Auswertung',
        items: ['Sätze pro Muskel/Woche, Drücken/Ziehen-Balance, Regeneration, Monatskalender.'],
      },
      {
        title: '🎮 Gamification',
        items: [
          'Dein Buddy: ein Level für Training + Ernährung, Tages-/Wochen-Quests, Meilensteine.',
          'Streak-Freeze, Konfetti & Sounds.',
          'Freischaltbare Akzentfarben und Buddy-Skins.',
        ],
      },
      {
        title: '👥 Freunde',
        items: [
          'Freunde per Code, faires Leaderboard (Fortschritt statt nur Kilos), Wochen-Challenges.',
          'Aktivitäts-Feed mit 👏 und Kommentaren, „Wann Gym?" und Protein-Battle.',
          'Cheat-Meal-Alarm: bei richtig Ungesundem sehen es die Freunde (die KI entscheidet).',
        ],
      },
      {
        title: '⌚ Mehr',
        items: ['Offline-Speicher, Trainings-Erinnerungen, CSV-Export, frisches Design.'],
      },
    ],
  },
]

export function lastSeenVersion(): string | null {
  try {
    return localStorage.getItem('whatsnew_v')
  } catch {
    return null
  }
}

export function markSeen(version = APP_VERSION) {
  try {
    localStorage.setItem('whatsnew_v', version)
  } catch {
    /* ignore */
  }
}

/**
 * „Was ist neu?“ zeigen? Nur nach einem echten Update auf diesem Gerät (vorher gab es
 * eine ältere Version) und wenn die Version nicht schon auf einem anderen Gerät gesehen wurde.
 * Frische Installation (noch nie etwas gesehen) → nichts zeigen, nur still merken.
 */
export function shouldShowWhatsNew(o: {
  onboarded: boolean
  local: string | null
  remote: string | null
  version?: string
}): boolean {
  const v = o.version ?? APP_VERSION
  return o.onboarded && o.local !== null && o.local !== v && o.remote !== v
}
