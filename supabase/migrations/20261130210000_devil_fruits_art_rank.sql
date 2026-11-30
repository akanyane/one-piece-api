-- Sort key for the website's devil fruit catalog: fruits with their own art
-- (0) before the generic per-class stand-ins (1). Matches isGenericFruitArt()
-- in src/lib/character-name.ts. Not exposed by the public API.
alter table public.devil_fruits
  add column art_rank smallint generated always as (
    case
      when image_url ~ '/devil-fruits/fruit/generic(-[a-z]+)?\.webp$' then 1
      else 0
    end
  ) stored;
