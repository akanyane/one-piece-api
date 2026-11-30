-- Release catalog: manga chapters and volumes, anime episodes and movies.
-- Each row is keyed by its official number (unique), which the API also
-- accepts in place of the UUID: GET /api/chapters/1000.
-- Data comes from onepiece.fandom.com via scripts/sync-releases.mjs, which
-- upserts on `number`, so re-running it only adds or updates rows.

create table public.chapters (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  number integer not null unique check (number > 0),
  name jsonb not null,
  release_date date
);

create table public.volumes (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  number integer not null unique check (number > 0),
  name jsonb not null,
  chapter_start integer check (chapter_start > 0),
  chapter_end integer check (chapter_end >= chapter_start),
  release_date date
);

create table public.episodes (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  number integer not null unique check (number > 0),
  name jsonb not null,
  air_date date
);

create table public.movies (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  number integer not null unique check (number > 0),
  name jsonb not null,
  release_date date
);

-- Same access model as the other tables: the API reads with the secret key,
-- so RLS is on with no policies and the public roles get nothing.
alter table public.chapters enable row level security;
alter table public.volumes enable row level security;
alter table public.episodes enable row level security;
alter table public.movies enable row level security;
revoke all on public.chapters, public.volumes, public.episodes, public.movies
  from anon, authenticated;

-- Detail hits by number (/api/chapters/1000) are recorded as path
-- '/api/{resource}/{number}' with param 'number'.
create or replace view public.api_detail_hits
with (security_invoker = true) as
select
  p.day,
  replace(replace(p.path, '{id}', p.value), '{number}', p.value) as path,
  split_part(p.path, '/', 3) as resource,
  coalesce(
    c.name ->> 'en',
    df.name ->> 'en',
    bc.name ->> 'en',
    s.name ->> 'en',
    i.name ->> 'en',
    a.name ->> 'en',
    ch.name ->> 'en',
    v.name ->> 'en',
    e.name ->> 'en',
    m.name ->> 'en'
  ) as name,
  p.hits
from public.api_params_daily p
left join public.characters c
  on p.path = '/api/characters/{id}' and c.id::text = p.value
left join public.devil_fruits df
  on p.path = '/api/devil-fruits/{id}' and df.id::text = p.value
left join public.bounties b
  on p.path = '/api/bounties/{id}' and b.id::text = p.value
left join public.characters bc on bc.id = b.character_id
left join public.ships s
  on p.path = '/api/ships/{id}' and s.id::text = p.value
left join public.islands i
  on p.path = '/api/islands/{id}' and i.id::text = p.value
left join public.affiliations a
  on p.path = '/api/affiliations/{id}' and a.id::text = p.value
left join public.chapters ch
  on (p.path = '/api/chapters/{id}' and ch.id::text = p.value)
  or (p.path = '/api/chapters/{number}' and ch.number::text = p.value)
left join public.volumes v
  on (p.path = '/api/volumes/{id}' and v.id::text = p.value)
  or (p.path = '/api/volumes/{number}' and v.number::text = p.value)
left join public.episodes e
  on (p.path = '/api/episodes/{id}' and e.id::text = p.value)
  or (p.path = '/api/episodes/{number}' and e.number::text = p.value)
left join public.movies m
  on (p.path = '/api/movies/{id}' and m.id::text = p.value)
  or (p.path = '/api/movies/{number}' and m.number::text = p.value)
where p.param in ('id', 'number');

revoke all on public.api_detail_hits from anon, authenticated;
