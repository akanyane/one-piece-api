-- Where a non-canon character comes from, for filtering and for the badge on
-- their wanted poster. Canon characters have none. The values were classified
-- from extra_data.first_appearance (and wiki categories) when the non-canon
-- set was imported; the data itself isn't part of this migration.
alter table public.characters
  add column source text
    constraint characters_source_check check (
      source in ('anime', 'movie', 'special', 'game', 'novel', 'stage', 'live-action', 'other')
    );

alter table public.characters
  add constraint characters_source_canon_check check (
    (canon and source is null) or (not canon and source is not null)
  ) not valid;
-- Validated once every non-canon row had its source (set outside this file).
alter table public.characters validate constraint characters_source_canon_check;

create index characters_source_idx on public.characters (source)
  where source is not null;
