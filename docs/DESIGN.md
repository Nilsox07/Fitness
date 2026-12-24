# Design-System „F2“

Ein System für die ganze App: **eine Kartenform, eine Akzentfarbe, Abwechslung durch die Form der Daten.**
Bausteine liegen in `src/components/ui/f2.tsx` (Gauge, WeekBars, Segments, CapsuleBars, VFill, Label, SectionHead,
BigNum) und `src/components/buddy/BuddyNotice.tsx` (Buddys Mitteilung von oben).

## Farben

- Grund `bg` (hell: #F2F2F4 grau, dunkel: Schwarz). Karten `bg-cream` (hell: Weiß, dunkel: #161618).
- Text `text-cocoa`, Nebentext `text-cocoa-light`, Beschriftungen `text-cocoa-muted`.
- **Eine Akzentfarbe** `brand` (vom Nutzer wählbar, z. B. Rubin oder Lime). `food`/`rest` sind nur noch Aliase
  auf `brand` – keine zusätzlichen Bereichsfarben. Kein Rosa-Tönen (`bg-brand/10`), keine bunten Verläufe.
- `good` (grün) nur für echte Bewertungen, `gold` für Warnungen/Überschreitung.
- Kein hartes Rot: Fehlermeldungen in `gold`, Löschen/Entfernen in `brand` (Rückfrage per `askConfirm`).
- Feiern (Buddy-Moment, Trainingsabschluss): eine dunkle Hauptkarte mit großen Zahlen statt grauer Kacheln,
  Konfetti nur in Akzent + neutralen Tönen.
- Auf Akzentflächen immer `text-on-brand` (bei Lime/Gold dunkel).
- **Dunkelmodus in drei Stufen** (für Spannung wie Schwarz-auf-Grau im hellen Modus): Grund Schwarz → Karten
  `#161618` → hervorgehobene Flächen `--c-raised` (Graphit, deutlich heller). `.hero` und `.ink` bekommen im
  Dunkelmodus automatisch Graphit – nichts extra setzen.

## Rhythmus pro Seite (hell und dunkel)

- Genau **eine** große Hauptkarte (`hero`) oben – auch auf Unterseiten (Detailseiten, Listen, Einstellungen mit
  Kennzahl). Dazu gern **1–2 kleine dunkle Kacheln** (`ink`, z. B. eine Kennzahl, eine Aktion, ein Tipp) weiter
  unten, damit lange Seiten nicht nur aus weißen Karten bestehen. Nie zwei große dunkle Blöcke direkt
  übereinander; dunkle Kacheln sind Highlights, keine Regel.
- `ink`-Kachel: `ink rounded-[24px] bg-cocoa p-4 text-bg dark:text-cocoa` (Nebentext `opacity-60`), im Dunkelmodus
  automatisch Graphit mit heller Schrift.

## Reihenfolge auf jeder Seite

1. Das, wofür man die Seite öffnet (Hauptkennzahl / nächste Aktion) – in der Hauptkarte.
2. Häufige Aktionen und das Heute/Jetzt.
3. Verlauf und Details (Diagramme, Listen).
4. Selten Gebrauchtes (Einstellungen, Erklärungen, Links zu anderen Bereichen, Teilen) ganz unten.
Leere Zustände: eine klare Aktion statt mehrerer leerer Karten.

## Formen

- **Karte**: `.card` = weiß, 24 px Ecken, 16 px Innenabstand, kein Rand, kein Schatten.
- **Hauptkarte** (genau eine pro Seite, das Wichtigste): Klasse `hero` + `bg-cocoa text-bg dark:bg-sand-light
  dark:text-cocoa`, 30 px Ecken, 20 px Innenabstand. Darin Nebentext `text-bg/60 dark:text-cocoa-light`.
- **Große Knöpfe sind Kapseln** (`rounded-full`, ab 44 px Höhe): `btn-primary` (Akzent, höchstens einer pro Bildschirm), sonst
  `btn-ghost` / `bg-cream` (auf grauem Grund) bzw. `bg-sand` (in weißen Karten). Kleine Aktionen in Karten:
  schwarze Kapsel `bg-cocoa text-bg` oder runder Knopf.
- Runde Symbol-Knöpfe: `h-11 w-11 rounded-full bg-cream`. Symbol-Kacheln in Listen: `rounded-[14px] bg-sand`.
- Umschalter: `ViewSwitch` (Schiene `rounded-[14px]`, aktiver Teil schwarz `rounded-[12px]`). Eigene Umschalter
  genauso: aktiv `bg-cocoa text-bg`.
- **Keine kleinen Pillen:** Chips, Tags, Badges und kleine Knöpfe (bis 40 px hoch) sind abgerundete Rechtecke –
  `rounded-[8px]` (sehr klein) bzw. `rounded-[10px]`; kleine `.btn` bekommen `rounded-[12px]`. Kapseln nur für große
  Knöpfe (ab 44 px) und die Menüleiste. Runde Symbol-Knöpfe (gleich breit wie hoch) bleiben rund.
- Kleine Radien in Karten: `rounded-2xl` (18 px).

## Typografie

- Schrift Geist. Seitentitel 34 px fett (`TabHeader`), Kartentitel 20 px (`SectionHead`).
- **Beschriftungen** über Kacheln: `Label` (12 px, Großbuchstaben, Sperrung 0.06em, `text-cocoa-muted`).
- Große Zahlen: `BigNum` / `tabular font-bold tracking-[-0.035em]`, Einheit klein und blass daneben.
- Übersichten: nur eine Zeile Text; Erklärungen hinter `InfoTip`.

## Daten zeigen (Abwechslung)

Jede Kachel bekommt die Form, die zu ihren Daten passt – nicht überall Balken:

| Daten | Form |
| --- | --- |
| Fortschritt zum Tagesziel (kcal) | `Gauge` (Halbkreis-Tacho) |
| Woche (trainiert/geplant) | `WeekBars` (Säulen) |
| Verlauf über Wochen | `CapsuleBars` (letzte Säule Akzent) |
| Mengen in Portionen (Wasser) | `Segments` (senkrecht oder waagerecht) |
| Mehrere Anteile (Makros) | `VFill` (kleine senkrechte Füllstände) |
| Gewicht, Puls | Linie in Textfarbe, Endpunkt Akzent |

Anordnung: halbe und ganze Breiten mischen, eine hohe Kachel links mit zwei kleinen rechts (Bento),
wischbare Reihen für Pläne/Favoriten/„Jetzt dran“. Eine schwarze Kachel als Kontrast ist erlaubt.

## Bewegung

- Erscheinen: `anim-rise` (gestaffelt per `animationDelay`), Seiten `enter(i)`.
- Daten: Balken `anim-grow-y`, Fortschritt `anim-grow-x`, Tachos `anim-sweep` – einmal beim Erscheinen.
- Tippen: `press` (gibt weich nach). Keine Dauer-Animationen außer Buddy.
- „Bewegung reduzieren“ schaltet alles ab (global in `index.css`).

## Pläne

- **Begriffe:** Ein **Plan** besteht aus **Trainings** (Push, Pull …). „Trainingstag“ heißt nur noch ein Kalendertag, an
  dem trainiert wird. Das Training sagt oben, zu welchem Plan es gehört.
- **„+ Neu“** (`AddTraining`, oben auf Training und Pläne): Training oder Plan. Ein Training stellt man erst zusammen,
  dann kommt die Frage „In deinen Plan?“ – es geht auch ohne.
- **Tauschen** (`SwapList`/`SwapSheet`) überall gleich: eigene Übungen, Varianten, Suche, „Mag ich nicht“
  (`prefs.dislikes`). Im laufenden Training gilt es für heute; ob es in den Plan soll, fragt erst „Training beenden“.
- **Übungsauswahl** zeigt immer „vor 12 Tagen · 60 kg × 10“, Gemachtes zuerst (`useLastTimes`, `splitByHistory`).
- **Vorlagen**: nur Geräte und einfache Kurzhantelübungen, die in jedem Studio stehen; freie Langhantel nur für
  Fortgeschrittene, Ziel Kraft oder über „Tauschen“.
- **Satzpause** (`lib/restTimer.ts`) startet, sobald Wiederholungen eingetragen sind (−/+, Tastatur, ✓), nicht bei
  Korrekturen. Sie läuft in der ganzen App weiter (`RestHost`).
- **Gewicht nach einer Pause** (`lib/comeback.ts`): Muskel hat pausiert → leichter; mit anderer Übung stärker geworden
  → etwas mehr.
- **Neuer Plan = Schritt für Schritt** (`NewPlan`, Vollbild über der Seite): eine Frage je Bildschirm, jede mit „Weiter“
  bestätigt – Start, wie oft, Aufteilung (nur fertiger Plan), Trainings, wann, prüfen. Gespeichert wird erst am Ende,
  alles auf einmal. Zurück verliert nichts. Ohne Plan zeigt die Seite nur „Neuen Plan anlegen“.
- **Selbst zusammenstellen:** Training benennen, Übungen der Reihe nach antippen (Zahl = Platz), am Griff sortieren
  (`DraftDaySheet`, `ExerciseSortList`). Fehlende Übungen legt man in der Auswahl selbst an.
- **Übersicht zeigt jedes Training nur einmal**: Hauptkarte (Name, Woche, nächstes Training mit Start), darunter die
  Trainings zum Aufklappen mit „Übung“ und „Bearbeiten“. Andere Pläne sehen geöffnet genauso aus. Der Name liegt
  hinter dem Stift (`PlanSettingsSheet`).
- **Sätze je Übung** (`SetPlanSheet`): Übung antippen → Arbeits-, Drop- und Aufwärmsätze, bis Versagen, Supersatz.
  Ohne Vorgabe bleibt es automatisch (wie letztes Mal). Als `SetStrip` überall gleich gezeichnet.
- **Woche** (`WeekPlan`) steht auf der Seite und gilt sofort: „Flexibel“ oder „Feste Tage“ – mehr Modi nur hinter dem
  Stift. Flexibel fragt nur „wie oft pro Woche“, Reihenfolge egal; ein Soll je Training ist freiwillig (Schalter).
- **Neues Training ist sofort dabei** (`addDayToProgram`): flexibel läuft es mit, bei festen Tagen landet es auf
  einem freien Tag (Hinweis unter der Woche). Getauschte Trainings gleicht `todayPlan` innerhalb der Woche aus.

## Rückblick (Monat & Jahr)

- Story zum Durchtippen (`components/recap/RecapStory`), geöffnet über `openRecap('2026-12' | '2026')` oder
  `?recap=month|year`. Hier darf es laut sein: vollflächiger Grund (Akzent → Schwarz → Grau im Wechsel), riesige
  Schrift, je Seite eine eigene Form der Daten. Trotzdem keine Verläufe, keine Emojis, nur der eine Akzent.
- Jede Seite wird in `src/lib/recapDraw.ts` auf Canvas gezeichnet – dieselbe Zeichnung animiert in der App und als
  Bild (1080×1920). Neue Seite = `RecapSlide` + Logik in `recap.ts` (mit Test) + Zeichenfunktion. Nie Körpergewicht.
- Karte auf „Heute“ nur, wenn ein Zeitraum fertig ist (Monat: Tag 1–7, Jahr: 27.12.–10.1.), einmal ansehen reicht.
  Vorschau aller Seiten: `?p=recap&key=2026`.

## Start

Ein durchgehender Ablauf ohne Zwischenzustände: **System-Splash → Start-Animation → App**. Kein „Lädt…“, keine
Punkte, kein weißer Blitz.

- **System-Splash (Android)**: nur der App-Grund (`start_ground`: #F2F2F4 / Schwarz), ohne Symbol. Fenster und
  WebView haben bis zum ersten Bild dieselbe Farbe (`MainActivity`, `StartScreenPlugin`; in der App gewähltes
  Hell/Dunkel gilt ab Android 13 auch für den System-Splash).
- **Start-Animation** steht als statisches HTML/CSS in `index.html` (`#fx-splash`) und läuft ohne JS ab dem ersten
  Bild; Hell/Dunkel und Akzentfarbe setzt das Skript im `<head>` vorher aus `localStorage`.
  Ablauf (~1 s): fünf Säulen (wie `CapsuleBars`, blass → Textfarbe, letzte in Akzent) springen nacheinander federnd
  hoch, ziehen sich zur Hantel des App-Symbols zusammen (alles Akzent), Buddy hüpft hinter der Stange hervor und
  landet darauf (Stange federt nach). Danach zoomt das Logo weg, der Grund blendet aus und die App wächst leicht
  heran (~0,3 s).
- Die App blendet aus, wenn Anmeldung und Startseite feststehen (`useStartSplash` → `src/lib/splash.ts`) – frühestens
  nach dem Intro. Dauert das Laden länger, bleibt das Endbild stehen und atmet ruhig. Seiten zeigen danach ihre
  eigenen Ladezustände.
- Ganze Animation nur beim Kaltstart; neu geladen in derselben Sitzung nur das Endbild. „Bewegung reduzieren“: nur
  kurzes Ein- und Ausblenden.
- Akzentwerte im `<head>`-Skript müssen zu `ACCENTS` passen, die Grundfarben zu `index.css` (prüft
  `src/lib/splash.test.ts`).

## Buddy

- Runder Buddy-Knopf rechts neben der schwebenden Menüleiste (nie über dem Inhalt). Öffnet Aktionen und Fragen
  passend zur Seite (`src/lib/buddyActions.ts`).
- Buddys Hinweise stehen **nicht fest in der Seite**: Passt ein konkreter Tipp zur Seite, kommt einmal eine
  **Mitteilung von oben** (`BuddyNotice`, gesteuert von `BuddyCorner`): dunkle Karte, gleitet federnd herein, lässt
  sich nach oben oder zur Seite wegwischen und verschwindet nach 8 s von selbst (Zeitleiste unten, hält beim
  Berühren an). Knöpfe: Handlung (Akzent) und „Später“ (für heute aus). Höchstens 3× am Tag, jeder Hinweis nur
  einmal, nie im Training oder über offenen Fenstern. Danach zeigt ein Punkt am Buddy-Knopf, dass im Buddy-Sheet
  unter „Für dich“ ein Hinweis wartet. Seitenzuordnung in `src/lib/buddyNudge.ts`. Kein Tagesbriefing.

## App-Icon (Android)

- Schräge Hantel aus Kapseln in der Akzentfarbe auf `#111113` (wie `hero`), Monochrom-Ebene für Themed Icons.
  Eine Quelle für alles (Adaptive Icons, PNG-Fallbacks, Play-Store-Icon, Favicon/PWA): `scripts/build-app-icons.mjs`.
- **Folgt der App-Farbe:** je Akzentfarbe ein Launcher-Alias `.Launcher<Id>` auf `MainActivity` (genau einer an),
  `AppIconPlugin` schaltet um, sobald man die App verlässt. Abschaltbar in Profil › Aussehen (`iconFollowsAccent`).
  Neue Akzentfarbe = Icon erzeugen + Alias + Listen in `AppIconPlugin.kt`/`src/lib/appIcon.ts` (Test prüft das).
  Aliase nie umbenennen oder löschen.

## Navigation

- Haupttabs: `TabHeader` (Datum, großer Titel, runde Knöpfe rechts). Unterseiten: Zurück-Zeile (`TopBar`) mit
  rundem Zurück-Knopf und Namen der Elternseite.
- Sheets: `PremiumSheet` – grauer Grund, Inhalte in weißen Karten, Hauptaktion unten als Kapsel. Rückfragen
  (Löschen …) immer mit `askConfirm` (`ConfirmHost`), nie `window.confirm`. Laden zeigt jede Funktion selbst –
  keine zusätzliche globale Ladeanzeige.
- Ziel: jede häufige Aktion in höchstens zwei Tipps erreichbar.

## Startbildschirm-Widgets (Android)

Gleiches F2 wie in der App, gebaut aus `RemoteViews` (`android/app/src/main/java/de/fitnessbuddy/app/widgets/`).
Grundgefühl **weich und rund**: große Radien, Kapseln, runde Knöpfe, nichts Eckiges oder Kleinteiliges.

- **Stufen** (Farben in `res/values(-night)/widget_colors.xml`): Grund `widget_ground` (#F2F2F4 / Schwarz) →
  Karte `widget_card` (Weiß / #161618) → erhöhte Fläche `widget_sand` bzw. Hauptfläche `widget_hero`
  (#111113 / Graphit #323238). Hell/Dunkel folgt dem System; alles Neutrale kommt aus Ressourcen, nur der Akzent
  zur Laufzeit (`accent`/`onAccent` aus dem Snapshot = die in der App gewählte Farbe, sonst Rubin).
- **Radien** (`res/values/widget_dimens.xml`, bewusst fest statt Launcher-Radius): außen 32 dp, einzeilige Widgets
  (2×1, 4×1) ganz als Kapsel (`widget_bg_row`), 1×1 damit rund. Kacheln im Bento 24 dp (= außen minus Abstand
  8 dp, gleichmäßige Rundung), Innenabstand 18 dp (Kacheln 16 dp). Kein Rand, kein Schatten, kein Verlauf,
  keine Emojis.
- **Größen** (`Tier` in `WidgetKit.kt`, frei veränderbar): XS 1×1 · S 2×1 · W 4×1 · M 2×2 · L 4×2 · XL 4×3.
  Ab Android 12 bekommt der Launcher alle Stufen (`RemoteViews` je Größe), davor wählt `onAppWidgetOptionsChanged`.
  Ein Widget beschreibt seinen Inhalt einmal als `Face` (`WidgetFace.kt`); ein Höhen-Budget entscheidet je Größe,
  was hineinpasst (Zahl und Knopf zuerst, Nebenzeilen zuletzt) – nichts wird abgeschnitten.
- **Vorlagen**: S = Kapsel: Form links, Beschriftung + Zahl, runder Knopf rechts. M = Beschriftung, Form in der
  Mitte, Zahl, Zeile, flache Form, Knopf. L = „Bento“ auf grauem Grund mit Luft zum Rand: links die eine dunkle
  Hauptkachel, rechts eine weiße Karte mit Form und Kennzahlen. Ganze Widgets dunkel nur, wo sie selbst die
  Hauptsache sind (Training starten, Laufwetter).
- **Formen statt Text**: Tacho (`Gauge`), Ring, Balken, Segmente, Säulen (Woche, letzte 7 Tage), Zeilen mit
  Balken (`Meters`), Linie (Gewicht) – alles mit runden Enden: Balken (10 dp) und Segmente als Kapseln (würde ein
  Segment schmaler als 8 dp, wird es ein durchgehender Balken), Säulen als Kapseln wie `WeekBars`, mindestens so
  hoch wie breit (leere Tage = Punkte), Bögen mit runden Kappen. Balken/Segmente/Säulen sind Drawables mit Level
  (passen sich jeder Breite an), Bögen und Linie sind Bitmaps (Linie weiß + `android:tint`, folgt Hell/Dunkel).
- **Schrift**: große Zahlen als Bild in Geist fett (`WidgetArt.number`, `res/font/`), Einheit klein und blass;
  Launcher laden keine eigenen Schriften, Texte bleiben Systemschrift.
- **Knöpfe**: große Aktion als Kapsel in Akzent (44 dp), sonst runder Akzent-Knopf (40 dp); Knöpfe in Karten als
  dunkle Kapsel (44 dp, z. B. „+ 250 ml“), ohne Text als runder dunkler Knopf. Aktions-Kacheln (Essen eintragen)
  sind Kapseln, hohe Kacheln (4×2) 24 dp.
- **Fehlt etwas** (keine Daten, Modul aus, keine Uhr): ruhiger Leerzustand mit einer Zeile und Hinweis, Tippen
  öffnet die passende Stelle. Uhr-Werte einzeln optional – was fehlt, wird ausgeblendet.
- **Vorschau** in der Widget-Auswahl: `widget_prev_*.xml` (ab Android 12), davor `widget_prev_img_*.webp`
  (aus diesen Layouts gerendert, hell und dunkel).
