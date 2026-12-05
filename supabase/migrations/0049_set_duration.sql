-- Zeit-Sätze (Home-Workout: „40 s Burpees“) ehrlich speichern statt geschätzter Wiederholungen.
-- Keine neue Tabelle → keine neuen GRANTs nötig; Zugriff weiter über RLS.
alter table public.workout_sets add column if not exists duration_s int check (duration_s is null or duration_s >= 0);
