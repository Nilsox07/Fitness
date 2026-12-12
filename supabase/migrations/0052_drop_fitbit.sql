-- 0052: Fitbit-Anbindung entfernt (Health Connect ersetzt sie). Gespeicherte Fitbit-Zugangsschlüssel löschen –
-- sie werden nirgends mehr gebraucht und sollten nicht ungenutzt herumliegen.
drop table if exists public.fitbit_tokens;
