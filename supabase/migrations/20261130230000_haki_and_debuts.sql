-- Haki: the three kinds, keyed by slug (observation, armament, conquerors),
-- and which characters can use each, from the wiki's "<Kind> Haki Users"
-- categories (scripts/sync-haki.mjs). The wiki calls Conqueror's Haki
-- "Supreme King Haki"; the API uses the Viz name.
create table public.haki (
  slug text primary key check (slug ~ '^[a-z]+$'),
  created_at timestamptz not null default now(),
  name jsonb not null,
  description text not null,
  sort smallint not null unique
);

insert into public.haki (slug, name, description, sort) values
  ('observation',
   '{"en": "Observation Haki", "jp": "見聞色の覇気", "romaji": "Kenbunshoku no Haki"}',
   'Senses the presence, emotions and intent of others; masters glimpse the immediate future.',
   1),
  ('armament',
   '{"en": "Armament Haki", "jp": "武装色の覇気", "romaji": "Busōshoku no Haki"}',
   'Coats the body or a weapon in invisible armour, and can strike Logia users through their element.',
   2),
  ('conquerors',
   '{"en": "Conqueror''s Haki", "jp": "覇王色の覇気", "romaji": "Haōshoku no Haki"}',
   'The rare "color of the supreme king": overpowers the will of others; only one in a few million is born with it.',
   3);

create table public.character_haki (
  character_id uuid not null references public.characters (id) on delete cascade,
  haki text not null references public.haki (slug) on update cascade,
  created_at timestamptz not null default now(),
  primary key (character_id, haki)
);
create index character_haki_haki_idx on public.character_haki (haki);

alter table public.haki enable row level security;
alter table public.character_haki enable row level security;
revoke all on public.haki, public.character_haki from anon, authenticated;

-- Debuts: first chapter and episode, parsed from extra_data.first_appearance
-- ("Chapter 652; Episode 589"). Generated, so they follow any data fix.
-- Specials, SBS and novels have no number and stay null.
alter table public.characters
  add column first_chapter integer generated always as (
    (substring(extra_data ->> 'first_appearance' from '[Cc]hapter\s*(\d+)'))::integer
  ) stored,
  add column first_episode integer generated always as (
    (substring(extra_data ->> 'first_appearance' from '[Ee]pisode\s*(\d+)'))::integer
  ) stored;
create index characters_first_chapter_idx on public.characters (first_chapter);
create index characters_first_episode_idx on public.characters (first_episode);
