-- Weapons and who wields them. Data comes from the wiki's {{Weapon Box}}
-- articles via scripts/sync-weapons.mjs, upserted on `slug`.
--
-- character_weapons mirrors character_devil_fruits: is_active = current
-- owner, false = former owner. `grade_rank` orders the blade grades
-- (Supreme Grade first) and puts ungraded weapons last.

create table public.weapons (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  slug text not null unique,
  name jsonb not null,
  category text not null
    check (category in ('blade', 'polearm', 'projectile', 'other')),
  type text,
  grade text
    check (grade in ('Supreme Grade', 'Great Grade', 'Skillful Grade', 'Grade')),
  grade_rank smallint generated always as (
    case grade
      when 'Supreme Grade' then 1
      when 'Great Grade' then 2
      when 'Skillful Grade' then 3
      when 'Grade' then 4
      else 5
    end
  ) stored,
  meaning text,
  first_chapter integer check (first_chapter >= 0),
  first_episode integer check (first_episode >= 0),
  image_url text
);

create table public.character_weapons (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  character_id uuid not null references public.characters (id) on delete cascade,
  weapon_id uuid not null references public.weapons (id) on delete cascade,
  is_active boolean not null default true,
  unique (character_id, weapon_id)
);

create index character_weapons_weapon_id_idx on public.character_weapons (weapon_id);
create index weapons_grade_rank_idx on public.weapons (grade_rank);

alter table public.weapons enable row level security;
alter table public.character_weapons enable row level security;
revoke all on public.weapons, public.character_weapons from anon, authenticated;

-- Name weapon detail hits too.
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
    ar.name ->> 'en',
    w.name ->> 'en'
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
left join public.weapons w
  on p.path = '/api/weapons/{id}' and w.id::text = p.value
where p.param in ('id', 'number');

revoke all on public.api_detail_hits from anon, authenticated;
