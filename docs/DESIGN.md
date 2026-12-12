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

## Buddy

- Runder Buddy-Knopf rechts neben der schwebenden Menüleiste (nie über dem Inhalt). Öffnet Aktionen und Fragen
  passend zur Seite (`src/lib/buddyActions.ts`).
- Buddys Hinweise stehen **nicht fest in der Seite**: Passt ein konkreter Tipp zur Seite, kommt einmal eine
  **Mitteilung von oben** (`BuddyNotice`, gesteuert von `BuddyCorner`): dunkle Karte, gleitet federnd herein, lässt
  sich nach oben oder zur Seite wegwischen und verschwindet nach 8 s von selbst (Zeitleiste unten, hält beim
  Berühren an). Knöpfe: Handlung (Akzent) und „Später“ (für heute aus). Höchstens 3× am Tag, jeder Hinweis nur
  einmal, nie im Training oder über offenen Fenstern. Danach zeigt ein Punkt am Buddy-Knopf, dass im Buddy-Sheet
  unter „Für dich“ ein Hinweis wartet. Seitenzuordnung in `src/lib/buddyNudge.ts`. Kein Tagesbriefing.

## Navigation

- Haupttabs: `TabHeader` (Datum, großer Titel, runde Knöpfe rechts). Unterseiten: Zurück-Zeile (`TopBar`) mit
  rundem Zurück-Knopf und Namen der Elternseite.
- Sheets: `PremiumSheet` – grauer Grund, Inhalte in weißen Karten, Hauptaktion unten als Kapsel. Rückfragen
  (Löschen …) immer mit `askConfirm` (`ConfirmHost`), nie `window.confirm`. Laden zeigt jede Funktion selbst –
  keine zusätzliche globale Ladeanzeige.
- Ziel: jede häufige Aktion in höchstens zwei Tipps erreichbar.
