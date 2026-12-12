# CLAUDE.md – Regeln für dieses Projekt

Deutsche Fitness- & Ernährungs-App (React 18 + TS + Vite-PWA, Tailwind, TanStack Query, Supabase).
Ziel: **Android-App im Play Store** (erst nur Android, keine offizielle Web-Version).
Ausführliche Übergabe und Plan: [`docs/UEBERGABE.md`](docs/UEBERGABE.md).

## Harte Regeln

- **Keine Secrets ins Git** (Gemini-Key, Supabase-Service-Role-Key, VAPID-Private-Key, CRON_SECRET,
  Android-Signing-Key/Passwörter). Die gehören nur in Vercel/Supabase-Secrets bzw. GitHub-Secrets / lokal.
  Nie den Nutzer bitten, Secrets in den Chat zu kopieren.
- Kein Modellname/Modell-ID in Commits, PRs oder Code-Kommentaren.
- Keine PRs, außer ausdrücklich gewünscht. Deploy = Arbeitsbranch per Fast-Forward nach `main` mergen und pushen.
- Bestehende Dateien nicht blind überschreiben (vorher lesen). Keine fremden Dateien umformatieren.
- Sprache in der App: Deutsch, du-Form, kurz und freundlich.
- **Design „F2“ – verbindlich, Details in [`docs/DESIGN.md`](docs/DESIGN.md):** grauer Grund, weiße Karten (24 px),
  eine dunkle Hauptkarte (`hero`) pro Seite, große Knöpfe als Kapseln, **keine kleinen Pillen** (Chips/Tags/kleine
  Knöpfe als abgerundete Rechtecke), **eine Akzentfarbe** (`brand`, vom Nutzer wählbar –
  `food`/`rest` sind nur Aliase). `good` (grün) nur für echte Bewertungen, `gold` für Warnungen. Keine Rosa-Tönungen
  (`bg-brand/10`), keine Leuchtflecken, keine bunten Verläufe, kein Glas. Abwechslung über die Form der Daten
  (Tacho, Säulen, Segmente, Füllstände, Linie) – Bausteine in `src/components/ui/f2.tsx`. Buddy-Hinweise nur als
  Mitteilung von oben (`BuddyNotice`, wegwischbar, verschwindet von selbst), nie fest in der Seite.

## Arbeitsweise

- Umsetzen → testen → deployen. Nach jeder Änderung:
  - `npx tsc -p tsconfig.app.json --noEmit`
  - `npx vitest run`
  - `npm run build`
  - UI-Änderungen mit Playwright-Screenshots prüfen (390×844, hell + dunkel).
- Formatierung nur für neue/geänderte Dateien:
  `npx prettier --no-semi --single-quote --print-width 120 --write <dateien>`
- **SQL-Migrationen führt der Nutzer selbst** im Supabase-SQL-Editor aus: SQL im Chat in Teilen
  liefern, mit dem Hinweis, den Editor vorher zu leeren. Neue Migrationen fortlaufend nummerieren
  (`supabase/migrations/00NN_name.sql`).
- **Neue Tabellen brauchen GRANTs** (Supabase vergibt seit 30.10.2026 keine automatischen Rechte mehr): in derselben
  Migration `grant … to authenticated` und `to service_role` (kein `anon`), Zugriff weiter über RLS. Vorlage: `0044_grants.sql`.
- Reine Logik in `src/lib/*.ts` bzw. `api/_*.js` halten und mit Vitest testen.

## Architektur in Kürze

- Nutzer-Einstellungen geräteübergreifend in `profiles.prefs` (jsonb) über `useUserPrefs`;
  immer über `normalizePrefs` lesen (alte Caches ohne neue Felder haben schon mal die App abstürzen lassen).
- Übersichten: nur kurze Texte (eine Zeile); Erklärungen hinter `InfoTip` (erst beim Antippen).
- Neue Funktion = auch einen Eintrag in `src/lib/searchIndex.ts` (globale Suche) anlegen; Buddy-Tipps je Seite in
  `src/lib/buddyTips.ts`.
- Tabs mit Umschalter oben: Heute `/today` (Heute | Fortschritt – Übersicht aller Bereiche → Detailseiten), Training `/`
  (Training | Verlauf – nur Trainings), Ernährung `/nutrition` (Tagebuch | Auswertung | Planen – Wochenplan, Einkauf, Rezepte), Community. Module (Ernährung/Community/Smartwatch) blenden alles Zugehörige aus – neue Features
  immer einem Modul zuordnen; Uhr-Funktionen nie ohne `hasWatch` zeigen.
- **Nicht jede Uhr liefert alle Werte** (HRV, Schlafphasen, SpO₂, Leistung …): jeden Wert optional behandeln,
  Fehlendes ausblenden statt „keine Daten“ zu zeigen. `capabilities()` in `src/lib/health.ts` sagt, was die Uhr
  liefert; Widgets deklarieren `needs`. Im Kotlin-Plugin darf ein fehlender Datentyp nie den ganzen Abgleich abbrechen.
- Android-App in `android/` (Capacitor): eigene Kotlin-Plugins `HealthBridge`, `AppWidgets`, `LiveActivity`;
  JS-Brücke `src/lib/native.ts` (im Browser No-ops). Build: `npm run build:android`, APK per GitHub Action.
- Serverfunktionen (noch Vercel) in `api/`: `ai.js` (KI-Vermittler mit Schutz aus `_aiguard.js`),
  `season.js`, `recipe-import.js`, `cron/reminders.js`, `push/*`; gemeinsame Helfer in `_auth.js`.
- KI-Prompts liegen clientseitig in `src/lib/ai.ts`; der Server hängt die Themen-Grenze an und begrenzt Nutzung.
- **KI = Buddy Plus:** Neue KI-Funktionen immer mit `useAiGate()` sperren (`requirePlus()` vor dem Aufruf,
  `PlusBadge` wenn `locked`) und für KI-Texte einen festen Ersatz in `src/lib/freeTexts.ts` (mit Test) anlegen.
