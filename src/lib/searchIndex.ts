// App-weite Suche (wie die Suche in den iPhone-Einstellungen): jede Funktion mit
// Stichwörtern, die Menschen wirklich tippen. Reine Logik – getestet in searchIndex.test.ts.

export type SearchSection = 'Heute' | 'Training' | 'Ernährung' | 'Fortschritt' | 'Community' | 'Einstellungen' | 'Buddy'

export interface SearchEntry {
  id: string
  label: string
  sub: string
  section: SearchSection
  /** Ziel-Route; 'buddy' öffnet den Buddy, 'intro' das Intro, 'plus' das Buddy-Plus-Sheet */
  to: string
  keywords: string
  /** nur sichtbar, wenn das Modul an ist bzw. KI/Push verfügbar sind */
  needs?: 'nutrition' | 'social' | 'watch' | 'ai' | 'push' | 'cycle' | 'hybrid' | 'native'
}

export const SEARCH_ENTRIES: SearchEntry[] = [
  // Zyklus (eigener Bereich)
  {
    id: 'cycle',
    label: 'Zyklus',
    sub: 'Periode eintragen, Phase & Tagesform',
    section: 'Fortschritt',
    to: '/cycle',
    keywords: 'periode menstruation zyklus regel tage pms eisprung',
    needs: 'cycle',
  },
  // Heute
  {
    id: 'today',
    label: 'Heute',
    sub: 'Dein Tag auf einen Blick',
    section: 'Heute',
    to: '/today',
    keywords: 'start übersicht dashboard tag',
  },
  {
    id: 'today-edit',
    label: 'Heute anpassen',
    sub: 'Widgets verschieben, Größe ändern, hinzufügen, entfernen',
    section: 'Heute',
    to: '/today?edit=1',
    keywords:
      'widgets anordnen reihenfolge karten dashboard bearbeiten verschieben position gedrückt halten ziehen sortieren entfernen hinzufügen größe größer kleiner breit hoch groß klein vergrößern verkleinern anpassen',
  },

  // Training
  {
    id: 'train',
    label: 'Training starten',
    sub: 'Nächstes Training oder frei',
    section: 'Training',
    to: '/',
    keywords: 'workout gym los start satz sätze',
  },
  {
    id: 'plans',
    label: 'Pläne',
    sub: 'Deine Trainings und Wochen',
    section: 'Training',
    to: '/plans',
    keywords: 'plan split push pull beine ganzkörper ki plan',
  },
  {
    id: 'intro',
    label: 'Plan neu erstellen',
    sub: 'Ziel, Tage & Ausdauer – Buddy fragt kurz nach',
    section: 'Training',
    to: 'intro',
    keywords:
      'einrichtung intro neu anfangen ziel trainingsplan cardio ausdauer plan erstellen zuhause draußen geräte kurzhanteln trainingsdauer schwerpunkt verletzung beschwerden alltag',
  },
  {
    id: 'program-switch',
    label: 'Plan wechseln',
    sub: 'Einen Plan aktivieren, die anderen pausieren',
    section: 'Training',
    to: '/plans',
    keywords: 'plan wechseln pausieren aktivieren aktiv inaktiv deaktivieren trainingsplan programm vorschlag',
  },
  {
    id: 'set-plan',
    label: 'Sätze im Plan festlegen',
    sub: 'Dropsätze, Supersatz, Aufwärmen je Übung',
    section: 'Training',
    to: '/plans',
    keywords: 'dropsatz dropsätze drop supersatz superset aufwärmsatz versagen satzanzahl sätze anzahl vorgabe',
  },
  {
    id: 'swap-exercise',
    label: 'Übung tauschen',
    sub: 'Training aufklappen, Übung antippen, Tauschen',
    section: 'Training',
    to: '/plans',
    keywords: 'ersetzen austauschen alternative andere übung mag ich nicht ausblenden entfernen gerät besetzt',
  },
  {
    id: 'program-new',
    label: 'Neuer Plan',
    sub: 'Schritt für Schritt: fertig oder selbst gebaut',
    section: 'Training',
    to: '/plans?program=new',
    keywords: 'trainingsplan erstellen anlegen neu programm eigener selbst eigene übungen reihenfolge trainingstage häufigkeit pro woche zweimal rhythmus',
  },
  {
    id: 'rhythm',
    label: 'Trainingsrhythmus',
    sub: 'Welche Tage du trainierst',
    section: 'Training',
    to: '/plans?rhythm=1',
    keywords: 'wochentage zeitplan ruhetag rotation rhythmus',
  },
  {
    id: 'exercises',
    label: 'Übungen',
    sub: 'Deine Übungen & Bestwerte',
    section: 'Training',
    to: '/exercises',
    keywords: 'übung bankdrücken kniebeuge rekord 1rm',
  },
  {
    id: 'library',
    label: 'Übungsbibliothek',
    sub: 'Hunderte Übungen mit Anleitung',
    section: 'Training',
    to: '/exercises?view=library',
    keywords: 'bibliothek anleitung technik neue übung',
  },
  {
    id: 'exercise-variants',
    label: 'Varianten',
    sub: 'Andere Ausführung: Gerät, Griff, Stufe',
    section: 'Training',
    to: '/exercises?view=library',
    keywords:
      'variante varianten ausführung griff eng breit untergriff kurzhantel langhantel multipresse kabel schrägbank negativbank sumo hackenschmidt leichter schwerer einstieg abwandlung',
  },
  {
    id: 'quick',
    label: 'Home-Workout',
    sub: 'Ohne Geräte, mit Timer',
    section: 'Training',
    to: '/quick',
    keywords: 'zuhause hiit timer ohne geräte schnell',
  },
  {
    id: 'share',
    label: 'Training teilen',
    sub: 'Bild als Story oder Quadrat, hell oder dunkel',
    section: 'Training',
    to: '/',
    keywords: 'teilen instagram story whatsapp status bild quadrat post posten speichern galerie durchsichtig transparent sticker foto',
  },
  {
    id: 'swap-exercise',
    label: 'Übung tauschen',
    sub: 'Gerät besetzt? „Tauschen“ an der Übung',
    section: 'Training',
    to: '/?do=swap',
    keywords: 'tauschen gerät besetzt maschine belegt alternative ersetzen statt übung wechseln',
  },
  {
    id: 'weight-steps',
    label: 'Stufen & Schrittweite',
    sub: 'Gewichtsstaffelung einer Übung – im Training über „…“',
    section: 'Training',
    to: '/?do=weights',
    keywords:
      'gewichtsstaffelung stufen staffelung schritte schrittweite maschine gewicht plus minus 2,5 kg ' +
      'zusatzgewicht',
  },
  {
    id: 'move-set',
    label: 'Satz verschieben',
    sub: 'Unter den Sätzen „Reihenfolge ändern“',
    section: 'Training',
    to: '/?do=sort',
    keywords: 'satz verschieben reihenfolge ziehen sortieren aufwärmsatz nach oben drop duplizieren rückgängig',
  },
  {
    id: 'set-scheme',
    label: 'Sätze pro Übung',
    sub: 'Arbeitssätze, Aufwärmen, Dropsatz',
    section: 'Training',
    to: '/profile?s=settings',
    keywords: 'sätze satzanzahl aufwärmsatz aufwärmen dropsatz drop schema vorlage standard',
  },
  {
    id: 'history',
    label: 'Verlauf',
    sub: 'Alle bisherigen Trainings',
    section: 'Fortschritt',
    to: '/history?view=training',
    keywords: 'historie vergangene trainings kalender',
  },

  // Ernährung
  {
    id: 'food-add',
    label: 'Essen eintragen',
    sub: 'Suchen, scannen oder per Foto',
    section: 'Ernährung',
    to: '/nutrition?add=menu',
    keywords: 'mahlzeit loggen kalorien hinzufügen tracken',
    needs: 'nutrition',
  },
  {
    id: 'food-photo',
    label: 'Essen fotografieren',
    sub: 'Kamera oder Galerie – KI schätzt die Nährwerte',
    section: 'Ernährung',
    to: '/nutrition?add=photo',
    keywords: 'foto kamera bild ki teller galerie hochladen upload',
    needs: 'nutrition',
  },
  {
    id: 'food-describe',
    label: 'Essen beschreiben',
    sub: 'Kurz tippen, KI schätzt',
    section: 'Ernährung',
    to: '/nutrition?add=aitext',
    keywords: 'beschreiben text eintippen ki schätzen sprechen diktieren',
    needs: 'nutrition',
  },
  {
    id: 'food-voice',
    label: 'Essen per Sprache eintragen',
    sub: 'Sag, was du gegessen hast – KI schätzt',
    section: 'Ernährung',
    to: '/nutrition?add=voice',
    keywords: 'sprache stimme mikrofon sagen einsprechen ki',
    needs: 'nutrition',
  },
  {
    id: 'food-suggest',
    label: 'Was soll ich essen?',
    sub: 'Vorschlag passend zu deinem Ziel',
    section: 'Ernährung',
    to: '/nutrition?add=plan',
    keywords: 'vorschlag idee hunger was essen tagesplan essensplan ki empfehlung',
    needs: 'nutrition',
  },
  {
    id: 'nutrient-pins',
    label: 'Zucker & Salz anzeigen',
    sub: 'Immer sichtbar statt unter „Mehr“',
    section: 'Einstellungen',
    to: '/profile?s=settings',
    keywords: 'zucker salz diabetes bluthochdruck natrium nährwerte anzeigen ballaststoffe',
    needs: 'nutrition',
  },
  {
    id: 'food-search',
    label: 'Lebensmittel suchen',
    sub: 'Datenbank & Barcode',
    section: 'Ernährung',
    to: '/nutrition?add=search',
    keywords: 'barcode scannen produkt suchen datenbank',
    needs: 'nutrition',
  },
  {
    id: 'restaurant',
    label: 'Restaurant & unterwegs',
    sub: 'Beste Wahl bei McDonald’s & Co.',
    section: 'Ernährung',
    to: '/nutrition?add=restaurant',
    keywords: 'restaurant fastfood mcdonalds burger king speisekarte unterwegs',
    needs: 'nutrition',
  },
  {
    id: 'nutrition',
    label: 'Ernährung heute',
    sub: 'Kalorien, Eiweiß, Mahlzeiten',
    section: 'Ernährung',
    to: '/nutrition',
    keywords: 'kalorien kcal makros tagebuch protein eiweiß',
    needs: 'nutrition',
  },
  {
    id: 'water',
    label: 'Wasser',
    sub: 'Trinken eintragen',
    section: 'Ernährung',
    to: '/nutrition',
    keywords: 'trinken wasser liter glas',
    needs: 'nutrition',
  },
  {
    id: 'supplements',
    label: 'Supplemente',
    sub: 'Kreatin & Co. mit Erinnerung',
    section: 'Ernährung',
    to: '/nutrition?supps=1',
    keywords: 'kreatin vitamin d omega magnesium tabletten pillen',
    needs: 'nutrition',
  },
  {
    id: 'recipes',
    label: 'Rezepte',
    sub: 'Entdecken, importieren, eigene',
    section: 'Ernährung',
    to: '/recipes',
    keywords: 'kochen rezept tiktok instagram import gericht',
    needs: 'nutrition',
  },
  {
    id: 'mealplan',
    label: 'Wochenplan',
    sub: 'Essen für die Woche planen',
    section: 'Ernährung',
    to: '/shopping?view=plan',
    keywords: 'essensplan mealprep woche planen',
    needs: 'nutrition',
  },
  {
    id: 'shopping',
    label: 'Einkaufsliste',
    sub: 'Aus deinem Wochenplan',
    section: 'Ernährung',
    to: '/shopping?view=shopping',
    keywords: 'einkaufen supermarkt liste',
    needs: 'nutrition',
  },
  {
    id: 'micros',
    label: 'Vitamine & Mineralstoffe',
    sub: 'Geschätzt aus deinem Essen',
    section: 'Ernährung',
    to: '/nutrition',
    keywords:
      'vitamine vitamin c d b12 folat eisen calcium kalzium magnesium zink kalium mineralstoffe mikronährstoffe mangel',
    needs: 'nutrition',
  },
  {
    id: 'recent-foods',
    label: 'Zuletzt gegessen',
    sub: 'Nochmal eintragen oder „Wie gestern“',
    section: 'Ernährung',
    to: '/nutrition?add=menu',
    keywords: 'zuletzt verlauf nochmal wiederholen gleiches essen wie gestern kopieren häufig favoriten',
    needs: 'nutrition',
  },
  {
    id: 'saved-meals',
    label: 'Mahlzeit speichern',
    sub: 'Lieblingsessen mit einem Tipp eintragen',
    section: 'Ernährung',
    to: '/nutrition',
    keywords: 'vorlage lieblingsfrühstück wiederholen gespeicherte mahlzeit favorit',
    needs: 'nutrition',
  },
  {
    id: 'favorite-recipes',
    label: 'Lieblingsrezepte',
    sub: 'Mit ♥ merken, auf Ernährung mit einem Tipp eintragen',
    section: 'Ernährung',
    to: '/recipes',
    keywords: 'favorit herz merken lieblingsrezept rezept schnell eintragen',
    needs: 'nutrition',
  },
  {
    id: 'cook-mode',
    label: 'Nachkochen',
    sub: 'Schritt für Schritt mit Timer',
    section: 'Ernährung',
    to: '/recipes',
    keywords: 'kochmodus kochen schritt für schritt timer zutaten portionen',
    needs: 'nutrition',
  },
  {
    id: 'supplement-stock',
    label: 'Supplement-Vorrat',
    sub: 'Wie lange reicht die Packung?',
    section: 'Ernährung',
    to: '/nutrition?supps=1',
    keywords: 'vorrat nachfüllen reicht noch packung nachkaufen dose',
    needs: 'nutrition',
  },
  {
    id: 'goal',
    label: 'Ziel & Körperdaten',
    sub: 'Abnehmen, Aufbauen, Kalorienziel',
    section: 'Ernährung',
    to: '/profile?s=goal',
    keywords:
      'ziel abnehmen zunehmen muskelaufbau kalorienziel diät defizit größe alter ernährungsweise fasten zielgewicht',
    needs: 'nutrition',
  },

  // Fortschritt
  {
    id: 'strength',
    label: 'Kraft-Fortschritt',
    sub: 'Volumen, Muskelbalance, Rekorde',
    section: 'Fortschritt',
    to: '/analytics?view=strength',
    keywords: 'statistik auswertung volumen kraft rekorde muskeln',
  },
  {
    id: 'progress',
    label: 'Fortschritt',
    sub: 'Heute › Fortschritt: alle Bereiche auf einen Blick',
    section: 'Fortschritt',
    to: '/today?view=fortschritt',
    keywords: 'übersicht entwicklung zusammenfassung woche statistik fortschritt verlauf',
  },
  {
    id: 'playful',
    label: 'Spiel-Elemente ein/aus',
    sub: 'Quests, XP und Level-Feiern abschalten',
    section: 'Einstellungen',
    to: '/profile?s=modules',
    keywords: 'quests xp level gamification spiel feiern ablenkung ruhig',
  },
  {
    id: 'food-week',
    label: 'Ernährung · Auswertung',
    sub: 'Schnitt, Gewohnheiten, Mahlzeiten & Vitamine',
    section: 'Ernährung',
    to: '/nutrition?view=woche',
    keywords:
      'woche monat jahr schnitt auswertung kalorien eiweiß statistik ernährung bilanz makros gewohnheiten konstanz ' +
      'erfasst trinken wasser mahlzeiten verteilung frühstück abendessen snacks häufigste lebensmittel vitamine ' +
      'mineralstoffe zucker salz wochenende',
    needs: 'nutrition',
  },
  {
    id: 'cardio',
    label: 'Ausdauer',
    sub: 'Läufe, Radtouren von der Uhr',
    section: 'Fortschritt',
    to: '/cardio',
    keywords: 'laufen joggen rad fahrrad km pace strecke',
    needs: 'watch',
  },
  {
    id: 'sleep',
    label: 'Schlaf & Erholung',
    sub: 'Schlafphasen, Tagesform',
    section: 'Fortschritt',
    to: '/sleep',
    keywords: 'schlaf tiefschlaf rem nacht tagesform erholung müde',
    needs: 'watch',
  },
  {
    id: 'plan-new',
    label: 'Neues Training',
    sub: 'Vorlage antippen, aus einem Training oder selbst',
    section: 'Training',
    to: '/plans?new=1',
    keywords: 'trainingstag plan anlegen erstellen vorlage push pull beine oberkörper unterkörper ganzkörper routine neu',
  },
  {
    id: 'plan-recipe',
    label: 'Rezept einplanen',
    sub: 'Rezept › Kalender-Knopf: Tag wählen, erscheint im Tagebuch als „Geplant“',
    section: 'Ernährung',
    to: '/recipes',
    keywords: 'einplanen wochenplan rezept planen tag essen vorplanen einkaufsliste zutaten',
    needs: 'nutrition',
  },
  {
    id: 'recovery',
    label: 'Erholung',
    sub: 'Heute › Regler von erschöpft bis ausgeruht',
    section: 'Heute',
    to: '/today',
    keywords: 'erholung erholt erschöpft ausgeruht müde belastung muskelkater regeneration pause',
  },
  {
    id: 'workout-order',
    label: 'Übungen umsortieren',
    sub: 'Im Training: Reihenfolge ändern, Übung dazunehmen',
    section: 'Training',
    to: '/',
    keywords: 'reihenfolge verschieben sortieren übung hinzufügen tauschen extra übung training',
  },
  {
    id: 'activities',
    label: 'Aktivität eintragen',
    sub: 'Radfahren, Volleyball, Schwimmen – auch ohne Uhr',
    section: 'Training',
    to: '/?do=activity',
    keywords:
      'aktivität sport eintragen manuell radfahren fahrrad volleyball fußball schwimmen tennis wandern yoga tanzen klettern',
  },
  {
    id: 'energy',
    label: 'Kalorienziel nach Aktivität',
    sub: 'Täglich aus Schritten & Training statt fest',
    section: 'Einstellungen',
    to: '/profile?s=settings',
    keywords: 'kalorienbedarf bedarf grundumsatz tdee umsatz schritte aktivität verbrauch ziel automatisch',
    needs: 'nutrition',
  },
  {
    id: 'training-kcal',
    label: 'Kalorien beim Training',
    sub: 'Schätzung je Training & Bonus fürs Tagesziel',
    section: 'Einstellungen',
    to: '/profile?s=settings',
    keywords: 'kalorien verbrauch verbrannt training kcal bonus trainingstag uhr schätzung',
  },
  {
    id: 'hybrid',
    label: 'Hybrid-Einheiten',
    sub: 'Laufen + Stationen mit Zwischenzeiten',
    section: 'Training',
    to: '/hybrid',
    keywords: 'hybrid hyrox wettkampf simulation stationen laufen wall balls schlitten skierg rudern zeit stoppuhr',
    needs: 'hybrid',
  },
  {
    id: 'hybrid-week',
    label: 'Kraft & Ausdauer abstimmen',
    sub: 'Ausdauer-Plan passend zu deinen Beintagen',
    section: 'Training',
    to: '/',
    keywords: 'hybrid ausdauer plan cardio beintag abstimmen intervalle laufen interferenz',
    needs: 'hybrid',
  },
  {
    id: 'weather-widget',
    label: 'Laufwetter-Widget',
    sub: 'Ort für Wetter auf dem Homescreen',
    section: 'Einstellungen',
    to: '/profile?s=settings',
    keywords: 'wetter laufwetter radwetter widget homescreen uhrzeit standort ort regen temperatur',
    needs: 'hybrid',
  },
  {
    id: 'journal',
    label: 'Journal',
    sub: 'Gewohnheiten & was deinen Schlaf beeinflusst',
    section: 'Fortschritt',
    to: '/journal',
    keywords: 'journal tagebuch gewohnheiten alkohol kaffee koffein stress handy gefühl ausgeruht müde einfluss',
  },
  {
    id: 'bedtime',
    label: 'Schlafenszeit',
    sub: 'Schlafbedarf heute & wann ins Bett',
    section: 'Fortschritt',
    to: '/sleep',
    keywords:
      'schlafenszeit bett ins bett schlafbedarf aufstehen wecker schlafschuld schlafziel wochenende feiertag urlaub rhythmus',
    needs: 'watch',
  },
  {
    id: 'vitals',
    label: 'Herz & Körper',
    sub: 'Puls, HRV, Sauerstoff, VO₂max',
    section: 'Fortschritt',
    to: '/vitals',
    keywords: 'puls ruhepuls hrv herz sauerstoff spo2 blutdruck vo2max schritte',
    needs: 'watch',
  },
  {
    id: 'body',
    label: 'Körperfoto & Körperfett',
    sub: 'KI-Schätzung, Vergleich',
    section: 'Fortschritt',
    to: '/body',
    keywords: 'körperfett foto vorher nachher figur',
  },
  {
    id: 'weight',
    label: 'Gewicht',
    sub: 'Gewicht eintragen & Verlauf',
    section: 'Fortschritt',
    to: '/body',
    keywords: 'waage wiegen kg gewicht trend',
  },
  {
    id: 'target-weight',
    label: 'Zielgewicht',
    sub: 'Ungefährer Weg zu deinem Wunschgewicht',
    section: 'Fortschritt',
    to: '/body',
    keywords: 'zielgewicht wunschgewicht ziel kg abnehmen zunehmen wochen weg',
  },
  {
    id: 'measurements',
    label: 'Körpermaße',
    sub: 'Taille, Brust, Oberarm, Hüfte, Oberschenkel',
    section: 'Fortschritt',
    to: '/body',
    keywords: 'körpermaße maße taille bauchumfang brust oberarm bizeps hüfte oberschenkel maßband umfang cm',
  },
  {
    id: 'timelapse',
    label: 'Fortschritts-Zeitraffer',
    sub: 'Deine Körperfotos als kurzer Film',
    section: 'Fortschritt',
    to: '/body?timelapse=1',
    keywords: 'zeitraffer timelapse video film fotos verlauf transformation abspielen teilen',
  },
  {
    id: 'insights',
    label: 'Erkenntnisse',
    sub: 'Muster in deinen Daten',
    section: 'Fortschritt',
    to: '/insights',
    keywords:
      'muster trends belastung fitnessalter vo2max verbrauch tdee who minuten schritte schlaf ruhepuls hrv sonst woche',
  },
  {
    id: 'badges',
    label: 'Erfolge',
    sub: 'Abzeichen & Meilensteine',
    section: 'Fortschritt',
    to: '/badges',
    keywords: 'abzeichen badges trophäen meilensteine level',
  },
  {
    id: 'recap',
    label: 'Wochenfazit',
    sub: 'Buddy wertet deine Woche aus',
    section: 'Fortschritt',
    to: '/profile?s=review',
    keywords: 'woche zusammenfassung fazit rückblick',
  },
  {
    id: 'month-recap',
    label: 'Monats-Rückblick',
    sub: 'Dein Monat als Story zum Teilen',
    section: 'Fortschritt',
    to: '/badges?recap=month',
    keywords: 'monat rückblick recap teilen bild story instagram whatsapp',
  },
  {
    id: 'year-recap',
    label: 'Jahres-Rückblick',
    sub: 'Dein Jahr als Story zum Teilen',
    section: 'Fortschritt',
    to: '/badges?recap=year',
    keywords: 'jahr jahresrückblick recap wrapped teilen story instagram whatsapp',
  },

  // Community
  {
    id: 'social',
    label: 'Freunde & Bestenliste',
    sub: 'Wer ist vorne?',
    section: 'Community',
    to: '/social',
    keywords: 'freunde rangliste bestenliste vergleich duell',
    needs: 'social',
  },
  {
    id: 'challenges',
    label: 'Challenges',
    sub: 'Wetten mit Einsatz unter Freunden',
    section: 'Community',
    to: '/social',
    keywords: 'challenge wette einsatz duell',
    needs: 'social',
  },
  {
    id: 'feed',
    label: 'Aktivitäten',
    sub: 'Was deine Freunde machen',
    section: 'Community',
    to: '/feed',
    keywords: 'feed neuigkeiten kudos',
    needs: 'social',
  },

  // Einstellungen
  {
    id: 'profile',
    label: 'Profil',
    sub: 'Name, Level, Konto',
    section: 'Einstellungen',
    to: '/profile',
    keywords: 'konto name email abmelden',
  },
  {
    id: 'modules',
    label: 'Bereiche',
    sub: 'Ernährung, Community, Smartwatch ein/aus',
    section: 'Einstellungen',
    to: '/profile?s=modules',
    keywords: 'ausblenden einblenden module tabs',
  },
  {
    id: 'watch',
    label: 'Smartwatch verbinden',
    sub: 'Health Connect, Garmin, Samsung & Co.',
    section: 'Einstellungen',
    to: '/profile?s=modules',
    keywords: 'uhr smartwatch health connect garmin samsung fitbit pixel verbinden',
  },
  {
    id: 'notify',
    label: 'Benachrichtigungen',
    sub: 'Erinnerungen einstellen',
    section: 'Einstellungen',
    to: '/profile?s=push',
    keywords: 'erinnerung push mitteilung benachrichtigung',
    needs: 'push',
  },
  {
    id: 'appearance',
    label: 'Aussehen',
    sub: 'Hell, Dunkel, Ton',
    section: 'Einstellungen',
    to: '/profile?s=appearance',
    keywords: 'dunkelmodus darkmode hell dunkel sound ton',
  },
  {
    id: 'color',
    label: 'App-Farbe & Buddy-Aussehen',
    sub: 'Farben, Outfits, Freischaltungen',
    section: 'Einstellungen',
    to: '/profile?s=appearance',
    keywords: 'farbe theme design outfit kleidung skin freischaltungen akzent',
  },
  {
    id: 'app-icon',
    label: 'App-Icon Farbe',
    sub: 'Icon passt sich der App-Farbe an',
    section: 'Einstellungen',
    to: '/profile?s=appearance',
    keywords: 'icon app icon symbol logo startbildschirm homescreen launcher farbe akzent',
    needs: 'native',
  },
  {
    id: 'settings',
    label: 'Meine Einstellungen',
    sub: 'Kalorien-Bonus, Mahlzeiten, Tageswechsel',
    section: 'Einstellungen',
    to: '/profile?s=settings',
    keywords: 'einstellungen bonus mahlzeiten aufteilung tageswechsel zucker salz',
  },
  {
    id: 'export',
    label: 'Daten exportieren',
    sub: 'CSV-Download',
    section: 'Einstellungen',
    to: '/profile?s=export',
    keywords: 'export csv backup daten herunterladen',
  },
  {
    id: 'import',
    label: 'Daten importieren',
    sub: 'Aus Strong, Hevy, MyFitnessPal & Co. übernehmen',
    section: 'Einstellungen',
    to: '/profile?s=import',
    keywords: 'strong hevy fitnotes myfitnesspal cronometer csv import übernehmen umziehen wechseln',
  },
  {
    id: 'delete-account',
    label: 'Konto & Daten löschen',
    sub: 'Alles endgültig entfernen',
    section: 'Einstellungen',
    to: '/profile',
    keywords: 'konto löschen account löschen daten löschen dsgvo abmelden',
  },
  {
    id: 'feedback',
    label: 'Feedback & Problem melden',
    sub: 'Idee, Wunsch oder Fehler',
    section: 'Einstellungen',
    to: '/profile?s=feedback',
    keywords: 'feedback fehler melden bug idee wunsch support kontakt',
  },
  {
    id: 'privacy',
    label: 'Datenschutz',
    sub: 'Datenschutzerklärung & Einwilligung',
    section: 'Einstellungen',
    to: '/datenschutz',
    keywords: 'datenschutz privacy gesundheitsdaten einwilligung widerruf zustimmung',
  },

  // Buddy
  {
    id: 'buddy',
    label: 'Buddy fragen',
    sub: 'Dein KI-Coach',
    section: 'Buddy',
    to: 'buddy',
    keywords: 'ki coach frage hilfe chat assistent',
    needs: 'ai',
  },
  {
    id: 'buddy-tips',
    label: 'Buddy-Hinweise',
    sub: 'Konkrete Tipps aus deinen Zahlen auf „Heute“',
    section: 'Buddy',
    to: '/today',
    keywords: 'tipp tipps hinweis vorschlag eiweiß trinken wasser beintraining lücke serie wochenziel tagesbriefing',
  },
  {
    id: 'buddy-tone',
    label: 'Buddy-Ton',
    sub: 'So spricht dein Buddy',
    section: 'Buddy',
    to: '/profile?s=coach',
    keywords: 'ton sprache coach locker streng',
    needs: 'ai',
  },
  {
    id: 'plus',
    label: 'Buddy Plus',
    sub: 'Alle KI-Funktionen freischalten',
    section: 'Buddy',
    to: 'plus',
    keywords: 'premium abo pro ki freischalten kaufen upgrade bezahlen foto analyse chat',
    needs: 'ai',
  },
]

export const normalize = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/ß/g, 'ss')
    .replace(/[^a-z0-9 ]/g, ' ')

export interface Modules {
  nutrition: boolean
  social: boolean
  watch: boolean
  /** KI verfügbar (unbekannt = sichtbar) */
  ai?: boolean
  /** Benachrichtigungen möglich: Web-Push oder App (unbekannt = sichtbar) */
  push?: boolean
  /** Zyklus-Bereich an (unbekannt = sichtbar) */
  cycle?: boolean
  /** Hybrid-Bereich an (unbekannt = sichtbar) */
  hybrid?: boolean
  /** In der Android-App (unbekannt = sichtbar) */
  native?: boolean
}

/** Darf der Eintrag bei diesen Modulen/Fähigkeiten gezeigt werden? */
export function entryVisible(e: SearchEntry, mods: Modules): boolean {
  return !e.needs || mods[e.needs] !== false
}

/** Treffer sortiert: Titel-Anfang > Titel enthält > Stichwort. Alle Wörter müssen vorkommen. */
export function searchEntries(
  query: string,
  mods: Modules,
  list: readonly SearchEntry[] = SEARCH_ENTRIES,
): SearchEntry[] {
  const visible = list.filter((e) => entryVisible(e, mods))
  const words = normalize(query).split(/\s+/).filter(Boolean)
  if (!words.length) return []
  const scored: { e: SearchEntry; score: number }[] = []
  for (const e of visible) {
    const label = normalize(e.label)
    const hay = `${label} ${normalize(e.sub)} ${normalize(e.keywords)} ${normalize(e.section)}`
    if (!words.every((w) => hay.includes(w))) continue
    let score = 0
    for (const w of words) {
      if (label.startsWith(w)) score += 30
      else if (label.split(' ').some((t) => t.startsWith(w))) score += 20
      else if (label.includes(w)) score += 10
      else score += 2
    }
    scored.push({ e, score })
  }
  return scored.sort((a, b) => b.score - a.score).map((x) => x.e)
}

/** Vorschläge ohne Eingabe (häufigste Ziele). */
export function suggestions(mods: Modules): SearchEntry[] {
  const ids = ['food-add', 'train', 'goal', 'sleep', 'recipes', 'watch', 'today-edit', 'color']
  return ids
    .map((id) => SEARCH_ENTRIES.find((e) => e.id === id)!)
    .filter((e) => e && entryVisible(e, mods))
    .slice(0, 6)
}
