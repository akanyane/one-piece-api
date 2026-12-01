-- Usage telemetry moves out of `public` (the schema the Data API exposes)
-- into its own `analytics` schema, which is not exposed. `public` keeps only
-- the catalog the API serves. Data, indexes, RLS and grants move with the
-- tables; the view keeps pointing at them (views bind by OID).
--
-- track_api_hit stays in `public` so the app can keep calling it over RPC,
-- but its body names the tables by schema, so it is recreated here in the
-- same transaction: no hit is lost between the move and the new body.

create schema if not exists analytics;
revoke all on schema analytics from public, anon, authenticated;
-- The app records hits with the secret key (service_role).
grant usage on schema analytics to service_role;

alter table public.api_usage_daily set schema analytics;
alter table public.api_visitors_daily set schema analytics;
alter table public.api_params_daily set schema analytics;
alter view public.api_detail_hits set schema analytics;

create or replace function public.track_api_hit(
  p_path text,
  p_client text,
  p_country text default '',
  p_origin text default '',
  p_agent text default '',
  p_visitor text default '',
  p_params jsonb default '[]'::jsonb
)
returns void
language plpgsql
set search_path = ''
as $$
begin
  insert into analytics.api_usage_daily (path, client, country, origin, agent, hits)
  values (
    left(p_path, 80),
    left(p_client, 24),
    left(coalesce(p_country, ''), 2),
    left(coalesce(p_origin, ''), 120),
    left(coalesce(p_agent, ''), 40),
    1
  )
  on conflict (day, path, client, country, origin, agent)
  do update set hits = analytics.api_usage_daily.hits + 1;

  if coalesce(p_visitor, '') <> '' then
    insert into analytics.api_visitors_daily (visitor, hits)
    values (left(p_visitor, 32), 1)
    on conflict (day, visitor)
    do update set hits = analytics.api_visitors_daily.hits + 1;
  end if;

  if jsonb_typeof(p_params) = 'array' then
    insert into analytics.api_params_daily (path, param, value, hits)
    select distinct
      left(p_path, 80),
      left(e ->> 'param', 32),
      left(coalesce(e ->> 'value', ''), 40),
      1::bigint
    from jsonb_array_elements(p_params) with ordinality as t(e, n)
    where n <= 8 and jsonb_typeof(e) = 'object' and e ->> 'param' is not null
    on conflict (day, path, param, value)
    do update set hits = analytics.api_params_daily.hits + 1;
  end if;
end;
$$;
