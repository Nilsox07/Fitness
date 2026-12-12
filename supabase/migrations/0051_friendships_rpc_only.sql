-- 0051: Freundschaften nur noch über add_friend (Freundescode) anlegen.
-- Vorher erlaubte die Regel, selbst Zeilen (eigene ID, beliebige fremde ID) einzufügen –
-- damit hätte man ohne Code Feed, Statistiken und Pushes anderer erreichen können.

drop policy if exists "friendships_own" on public.friendships;
drop policy if exists "friendships_select_own" on public.friendships;
drop policy if exists "friendships_delete_own" on public.friendships;

create policy "friendships_select_own" on public.friendships
  for select using (auth.uid() = user_id);
create policy "friendships_delete_own" on public.friendships
  for delete using (auth.uid() = user_id);

-- Einseitige Zeilen (ohne Gegenstück) entfernen – add_friend legt immer beide Richtungen an.
delete from public.friendships f
where not exists (
  select 1 from public.friendships r where r.user_id = f.friend_id and r.friend_id = f.user_id
);
