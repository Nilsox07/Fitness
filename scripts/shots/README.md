# Vorschau & Screenshots (Entwicklung)

Einzelne Bausteine ohne Login/Datenbank rendern und mit Playwright fotografieren (390×844, hell + dunkel).

```bash
# Server (läuft im Hintergrund weiter; MOCK_WORKOUTS=1 für Satz-Zeilen)
MOCK_WORKOUTS=1 setsid node node_modules/vite/bin/vite.js --config scripts/shots/vite.config.mjs > /tmp/shots.log 2>&1 < /dev/null &

# Screenshot (Playwright ist global installiert)
NODE_PATH=$(npm root -g) node scripts/shots/shoot.cjs setrow /tmp/setrow.png
NODE_PATH=$(npm root -g) node scripts/shots/shoot.cjs setrow /tmp/setrow-dark.png --dark --click='[aria-label$="Optionen"]'
```

Neue Seite: `pages/<name>.tsx` anlegen, mit `show(<Baustein />, (qc) => qc.setQueryData([...], daten))` aus `shell.tsx`.
Sheets hängen außerhalb von `#root` (Portal) – beim Warten `document.body` prüfen.
