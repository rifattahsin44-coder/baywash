-- BayWash demo operations: 4 Dubai service regions and 6 washer teams.
-- Each region's booking capacity = its number of active teams.
-- Safe to run more than once.
begin;
insert into public.zones (id, name_en, name_ar, active) values
  ('marina-jbr', 'Marina & JBR', 'مارينا وجي بي آر', true),
  ('dubailand', 'Dubailand', 'دبي لاند', true),
  ('central', 'Central Dubai', 'وسط دبي', true),
  ('silicon-oasis', 'Silicon Oasis', 'واحة السيليكون', true)
on conflict (id) do update set name_en = excluded.name_en, name_ar = excluded.name_ar, active = true;

update public.communities set zone_id = 'marina-jbr' where id = 'marina';
update public.communities set zone_id = 'dubailand' where id in ('jvc', 'motor-city', 'ranches', 'damac');
update public.communities set zone_id = 'central' where id in ('hills', 'business-bay');
update public.communities set zone_id = 'silicon-oasis' where id = 'silicon-oasis';

insert into public.teams (id, name, zone_id, sort) values
  ('marina-a', 'Team Marina A', 'marina-jbr', 10),
  ('marina-b', 'Team Marina B', 'marina-jbr', 20),
  ('dubailand-a', 'Team Dubailand A', 'dubailand', 30),
  ('dubailand-b', 'Team Dubailand B', 'dubailand', 40),
  ('central-a', 'Team Central A', 'central', 50),
  ('oasis-a', 'Team Oasis A', 'silicon-oasis', 60)
on conflict (id) do update set name = excluded.name, zone_id = excluded.zone_id,
  sort = excluded.sort, active = true;

-- Existing bookings follow their community into its new region.
update public.bookings b set zone_id = c.zone_id
from public.addresses a join public.communities c on c.id = a.community_id
where a.id = b.address_id and b.zone_id is distinct from c.zone_id;

-- The old single sample zone is no longer used.
update public.zones set active = false
where id = 'sample-dubai' and not exists (select 1 from public.communities where zone_id = 'sample-dubai');
commit;

select z.name_en as region, z.teams,
  (select string_agg(c.name_en, ', ' order by c.name_en) from public.communities c where c.zone_id = z.id) as communities
from public.zones z where z.active order by z.name_en;
