-- Races and tribes, from the wiki's {{Race Box}} articles, and which
-- characters belong to each (wiki categories; scripts/sync-characters.mjs).
-- Keyed by slug ("fish-men", "mink-tribe"), which /api/characters?race= takes.
-- `kind` is natural or artificial (Pacifista, Homies, Zombies…).
create table public.races (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  slug text not null unique check (slug ~ '^[a-z0-9-]+$'),
  name jsonb not null,
  kind text not null check (kind in ('natural', 'artificial')),
  homeland text,
  features text,
  first_chapter integer check (first_chapter >= 0),
  first_episode integer check (first_episode >= 0),
  image_url text
);

create table public.character_races (
  character_id uuid not null references public.characters (id) on delete cascade,
  race text not null references public.races (slug) on update cascade on delete cascade,
  created_at timestamptz not null default now(),
  primary key (character_id, race)
);
create index character_races_race_idx on public.character_races (race);

alter table public.races enable row level security;
alter table public.character_races enable row level security;
revoke all on public.races, public.character_races from anon, authenticated;
