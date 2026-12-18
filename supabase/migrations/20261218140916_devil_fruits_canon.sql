-- Non-canon devil fruits (movies, anime-only filler) share the devil_fruits
-- table, flagged canon = false, like characters.canon. /api/devil-fruits
-- returns canon only unless ?canon=false or ?canon=all; lookups by id return
-- either. Today the only non-canon row is the Uta Uta no Mi (ONE PIECE FILM
-- RED), which the wiki files under Non-Canon Paramecia.
alter table public.devil_fruits
  add column canon boolean not null default true;
create index devil_fruits_canon_idx on public.devil_fruits (canon);

update public.devil_fruits
  set canon = false
  where name ->> 'romaji' = 'Uta Uta no Mi';
