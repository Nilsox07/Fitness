// Lädt die Vorschau-Seite aus ?p=<name> (Datei pages/<name>.tsx).
const pages = import.meta.glob('./pages/*.tsx')
const name = new URLSearchParams(location.search).get('p') ?? 'setrow'
const load = pages[`./pages/${name}.tsx`]
if (load) void load()
else document.body.textContent = `Unbekannte Seite: ${name} – vorhanden: ${Object.keys(pages).join(', ')}`
