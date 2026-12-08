-- Non-canon characters (movies, anime-only filler, games, novels, stage
-- shows) share the characters table, flagged canon = false. Every existing
-- row is canon. /api/characters returns canon only unless ?canon=false or
-- ?canon=all; lookups by id return either.
alter table public.characters
  add column canon boolean not null default true;
create index characters_canon_idx on public.characters (canon);

-- first_chapter only means a manga chapter for canon characters: non-canon
-- debuts cite novel, spin-off or cover chapters ("One Piece novel HEROINES,
-- Chapter 6"), which would land them in the wrong debutArc. first_episode
-- stays as is: anime-only filler episodes are real episode numbers.
drop index if exists public.characters_first_chapter_idx;
alter table public.characters drop column first_chapter;
alter table public.characters
  add column first_chapter integer generated always as (
    case
      when canon then
        (substring(extra_data ->> 'first_appearance' from '[Cc]hapter\s*(\d+)'))::integer
    end
  ) stored;
create index characters_first_chapter_idx on public.characters (first_chapter);
