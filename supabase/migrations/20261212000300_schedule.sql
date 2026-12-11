-- Opening hours and live availability.
-- Customers pick any start time (every 30 minutes) inside opening hours.
-- A time is "booked" when every team in the zone is busy for the whole wash
-- plus travel time. Availability is always computed from real bookings, so it
-- can never drift from what was actually booked.
begin;

alter table public.zones
  add column if not exists teams integer not null default 1 check (teams between 0 and 50);

alter table public.app_config
  add column if not exists slot_minutes integer not null default 30 check (slot_minutes between 5 and 120),
  add column if not exists travel_minutes integer not null default 15 check (travel_minutes between 0 and 120),
  add column if not exists lead_minutes integer not null default 60 check (lead_minutes between 0 and 1440),
  add column if not exists booking_days integer not null default 30 check (booking_days between 1 and 120);

-- Dubai local hours. weekday follows Postgres: 0 = Sunday ... 6 = Saturday.
-- A weekday with no row is closed.
create table if not exists public.opening_hours (
  weekday smallint primary key check (weekday between 0 and 6),
  opens time not null,
  closes time not null check (closes > opens),
  updated_at timestamptz not null default now()
);
-- Holidays and other one-off closures.
create table if not exists public.closed_days (
  day date primary key,
  reason_en text,
  reason_ar text
);
-- Saturday to Thursday, 08:00 to 22:00. Friday closed.
insert into public.opening_hours(weekday, opens, closes) values
  (6, '08:00', '22:00'), (0, '08:00', '22:00'), (1, '08:00', '22:00'),
  (2, '08:00', '22:00'), (3, '08:00', '22:00'), (4, '08:00', '22:00')
on conflict (weekday) do nothing;

alter table public.opening_hours enable row level security;
alter table public.closed_days enable row level security;
revoke all on public.opening_hours, public.closed_days from public, anon, authenticated;
grant select on public.opening_hours, public.closed_days to anon, authenticated;
grant insert, update, delete on public.opening_hours, public.closed_days to authenticated;
drop policy if exists browse on public.opening_hours;
create policy browse on public.opening_hours for select to anon, authenticated using (true);
drop policy if exists browse on public.closed_days;
create policy browse on public.closed_days for select to anon, authenticated using (true);
drop policy if exists admin_manage on public.opening_hours;
create policy admin_manage on public.opening_hours for all to authenticated
  using (exists (select 1 from public.roles where user_id = (select auth.uid()) and role = 'admin'))
  with check (exists (select 1 from public.roles where user_id = (select auth.uid()) and role = 'admin'));
drop policy if exists admin_manage on public.closed_days;
create policy admin_manage on public.closed_days for all to authenticated
  using (exists (select 1 from public.roles where user_id = (select auth.uid()) and role = 'admin'))
  with check (exists (select 1 from public.roles where user_id = (select auth.uid()) and role = 'admin'));

-- Bookings now carry their own time range and zone; slots become optional.
alter table public.bookings alter column slot_id drop not null;
alter table public.bookings
  add column if not exists zone_id text references public.zones,
  add column if not exists ends_at timestamptz;
update public.bookings b set
  zone_id = coalesce(b.zone_id, (select c.zone_id from public.addresses a
    join public.communities c on c.id = a.community_id where a.id = b.address_id)),
  ends_at = coalesce(b.ends_at, b.starts_at + b.minutes * interval '1 minute');
create index if not exists bookings_zone_time on public.bookings (zone_id, starts_at);
-- Any booking path (including the older book_cash) fills these in, so every
-- booking counts towards availability.
create or replace function private.fill_booking() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  new.ends_at := coalesce(new.ends_at, new.starts_at + new.minutes * interval '1 minute');
  new.zone_id := coalesce(new.zone_id, (select c.zone_id from public.addresses a
    join public.communities c on c.id = a.community_id where a.id = new.address_id));
  return new;
end $$;
drop trigger if exists fill_booking on public.bookings;
create trigger fill_booking before insert on public.bookings
  for each row execute function private.fill_booking();

-- Every start time on one Dubai day, and whether a team is free for it.
-- Security definer so it can count other customers' bookings; it returns only
-- times and true/false, never who booked.
create or replace function public.day_times(
  community text, day date, service text,
  size_class public.vehicle_size, extras text[] default '{}')
returns table (starts_at timestamptz, available boolean)
language sql stable security definer set search_path = '' as $$
  with cfg as (select * from public.app_config limit 1),
  q as (select minutes from public.price_quote(day_times.service, day_times.size_class, day_times.extras)),
  z as (
    select z.id, z.teams from public.communities c
    join public.zones z on z.id = c.zone_id and z.active
    where c.id = day_times.community
  ),
  h as (
    select o.opens, o.closes from public.opening_hours o
    where o.weekday = extract(dow from day_times.day)::int
      and not exists (select 1 from public.closed_days d where d.day = day_times.day)
      and day_times.day <= (now() at time zone 'Asia/Dubai')::date + (select booking_days from cfg)
  ),
  t as (
    select (g at time zone 'Asia/Dubai') as start_at,
           (g at time zone 'Asia/Dubai') + q.minutes * interval '1 minute' as end_at
    from h, q, cfg,
      generate_series(day_times.day + h.opens,
                      day_times.day + h.closes - q.minutes * interval '1 minute',
                      cfg.slot_minutes * interval '1 minute') g
  )
  select t.start_at,
    (select count(*) from public.bookings b
      where b.zone_id = z.id and b.status <> 'cancelled'
        and b.starts_at < t.end_at + cfg.travel_minutes * interval '1 minute'
        and t.start_at < b.ends_at + cfg.travel_minutes * interval '1 minute'
    ) < z.teams
  from t, z, cfg
  where t.start_at > now() + cfg.lead_minutes * interval '1 minute'
  order by t.start_at
$$;

-- One row per day: is it a working day, and how many times are still free.
create or replace function public.calendar_days(
  community text, first_day date, days integer, service text,
  size_class public.vehicle_size, extras text[] default '{}')
returns table (day date, open boolean, free integer)
language sql stable security definer set search_path = '' as $$
  select d::date,
    exists (select 1 from public.opening_hours o where o.weekday = extract(dow from d)::int)
      and not exists (select 1 from public.closed_days c where c.day = d::date),
    (select count(*)::int from public.day_times(calendar_days.community, d::date,
       calendar_days.service, calendar_days.size_class, calendar_days.extras) x where x.available)
  from generate_series(calendar_days.first_day::timestamp,
    (calendar_days.first_day + least(greatest(calendar_days.days, 1), 62) - 1)::timestamp,
    interval '1 day') d
  order by 1
$$;

-- Books a start time. Locks the zone so two customers can never take the
-- last team at the same moment, then re-checks the time against live bookings.
create or replace function public.book_at(
  request_key text, vehicle uuid, address uuid, service text, extras text[],
  start_time timestamptz, expected_total bigint)
returns public.bookings language plpgsql security definer set search_path = '' as $$
declare
  customer uuid := auth.uid();
  receipt public.bookings;
  size_class public.vehicle_size;
  zone text;
  community text;
  quote record;
begin
  if customer is null then raise exception 'Sign in to book'; end if;
  perform 1 from public.profiles where id = customer for update;
  select * into receipt from public.bookings where owner_id = customer and request_id = request_key;
  if found then
    if (receipt.vehicle_id, receipt.address_id, receipt.service_id, receipt.extras, receipt.starts_at, receipt.total_fils)
       is distinct from (vehicle, address, service, extras, start_time, expected_total)
    then raise exception 'This request already confirmed a different booking'; end if;
    return receipt;
  end if;
  select v.size into strict size_class from public.vehicles v where v.id = vehicle and v.owner_id = customer for share;
  select z.id, c.id into strict zone, community from public.addresses a
    join public.communities c on c.id = a.community_id
    join public.zones z on z.id = c.zone_id
    where a.id = address and a.owner_id = customer and z.active;
  perform 1 from public.zones where id = zone for update;
  select * into strict quote from public.price_quote(service, size_class, extras);
  if quote.total_fils is distinct from expected_total then raise exception 'Price changed. Review the new quote.'; end if;
  if not exists (
    select 1 from public.day_times(community, (start_time at time zone 'Asia/Dubai')::date, service, size_class, extras) t
    where t.starts_at = start_time and t.available)
  then raise exception 'That time was just booked. Choose another time.'; end if;
  insert into public.bookings(owner_id, request_id, vehicle_id, address_id, service_id, extras,
      starts_at, ends_at, zone_id, total_fils, net_fils, vat_fils, minutes)
    values (customer, request_key, vehicle, address, service, extras,
      start_time, start_time + quote.minutes * interval '1 minute', zone,
      quote.total_fils, quote.net_fils, quote.vat_fils, quote.minutes)
    returning * into receipt;
  return receipt;
end $$;

revoke all on function public.day_times(text, date, text, public.vehicle_size, text[]) from public;
revoke all on function public.calendar_days(text, date, integer, text, public.vehicle_size, text[]) from public;
revoke all on function public.book_at(text, uuid, uuid, text, text[], timestamptz, bigint) from public, anon;
grant execute on function public.day_times(text, date, text, public.vehicle_size, text[]) to anon, authenticated;
grant execute on function public.calendar_days(text, date, integer, text, public.vehicle_size, text[]) to anon, authenticated;
grant execute on function public.book_at(text, uuid, uuid, text, text[], timestamptz, bigint) to authenticated;
commit;
