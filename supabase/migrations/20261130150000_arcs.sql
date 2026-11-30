-- Story arcs. Canon arcs carry their story order in `number` (Romance Dawn
-- = 1); filler (anime-only) arcs have no number. `slug` is the stable key
-- scripts/sync-releases.mjs upserts on.
--
-- Chapters and episodes point at their arc (`arc_id`) instead of the arc
-- storing ranges only: anime arcs are not contiguous (filler episodes sit in
-- the middle of canon arcs), so the link is per row. The *_start/*_end
-- columns are the arc's outer bounds, for display; *_end is null while the
-- arc is still running.

create table public.arcs (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  slug text not null unique,
  number integer unique check (number > 0),
  name jsonb not null,
  type text not null check (type in ('canon', 'filler')),
  saga text,
  chapter_start integer,
  chapter_end integer check (chapter_end >= chapter_start),
  volume_start integer,
  volume_end integer check (volume_end >= volume_start),
  episode_start integer,
  episode_end integer check (episode_end >= episode_start),
  check ((type = 'canon') = (number is not null))
);

alter table public.chapters
  add column arc_id uuid references public.arcs (id) on delete set null;
alter table public.episodes
  add column arc_id uuid references public.arcs (id) on delete set null;
create index chapters_arc_id_idx on public.chapters (arc_id);
create index episodes_arc_id_idx on public.episodes (arc_id);
create index arcs_episode_start_idx on public.arcs (episode_start);

alter table public.arcs enable row level security;
revoke all on public.arcs from anon, authenticated;

-- Name arc detail hits too.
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
    m.name ->> 'en',
    ar.name ->> 'en'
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
left join public.arcs ar
  on (p.path = '/api/arcs/{id}' and ar.id::text = p.value)
  or (p.path = '/api/arcs/{number}' and ar.number::text = p.value)
where p.param in ('id', 'number');

revoke all on public.api_detail_hits from anon, authenticated;
