-- 0050: Training wirklich beenden + Mahlzeiten mit Bestandteilen
-- Bestehende Tabellen bekommen nur neue Spalten – die Rechte (GRANTs) bleiben, RLS gilt weiter.

-- Wann wurde das Training beendet? (null = läuft noch bzw. nie beendet)
alter table public.workouts add column if not exists finished_at timestamptz;

-- Zusammengesetzte Mahlzeit als ein Eintrag (z. B. „Mischbrot mit Mettwurst“):
-- die Bestandteile mit eigenen Nährwerten, die Summe steht wie bisher in den Spalten des Eintrags.
alter table public.food_entries add column if not exists parts jsonb;
