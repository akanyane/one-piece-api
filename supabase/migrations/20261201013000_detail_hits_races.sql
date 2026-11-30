-- Name /api/races/{id} and /api/races/{slug} hits in api_detail_hits.
create or replace view public.api_detail_hits
with (security_invoker = true) as
select
  p.day,
  replace(replace(replace(p.path, '{id}', p.value), '{number}', p.value), '{slug}', p.value) as path,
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
    w.name ->> 'en',
    hk.name ->> 'en',
    rc.name ->> 'en'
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
left join public.haki hk
  on p.path = '/api/haki/{slug}' and hk.slug = p.value
left join public.races rc
  on (p.path = '/api/races/{id}' and rc.id::text = p.value)
  or (p.path = '/api/races/{slug}' and rc.slug = p.value)
where p.param in ('id', 'number', 'slug');

revoke all on public.api_detail_hits from anon, authenticated;
