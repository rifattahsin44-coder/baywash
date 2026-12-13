-- Customers can cancel or change the time of a booking for a short while after
-- making it (20 minutes by default; managers can change it in the console).
-- Every rule is enforced here, so the app cannot be used to get around it.
begin;

alter table public.app_config
  add column if not exists change_minutes integer not null default 20
  check (change_minutes between 0 and 1440);

alter table public.bookings add column if not exists changeable_until timestamptz;
update public.bookings
  set changeable_until = created_at + interval '20 minutes'
  where changeable_until is null;

create or replace function private.fill_booking() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  new.ends_at := coalesce(new.ends_at, new.starts_at + new.minutes * interval '1 minute');
  new.zone_id := coalesce(new.zone_id, (select c.zone_id from public.addresses a
    join public.communities c on c.id = a.community_id where a.id = new.address_id));
  new.changeable_until := coalesce(new.changeable_until, now()
    + coalesce((select change_minutes from public.app_config limit 1), 20) * interval '1 minute');
  return new;
end $$;

-- The customer's own booking, only while it may still be changed.
create or replace function private.own_changeable(booking uuid) returns public.bookings
language plpgsql security definer set search_path = '' as $$
declare bk public.bookings;
begin
  select * into bk from public.bookings
    where id = booking and owner_id = (select auth.uid()) for update;
  if not found then
    raise exception 'Booking not found' using errcode = '42501';
  end if;
  if bk.status not in ('confirmed', 'assigned') or bk.archived_at is not null
     or bk.starts_at <= now() then
    raise exception 'This booking can no longer be changed.';
  end if;
  if bk.changeable_until is null or now() > bk.changeable_until then
    raise exception 'The time to change or cancel this booking has passed.';
  end if;
  return bk;
end $$;

-- Free start times for moving the customer's own booking (it never blocks itself).
create or replace function public.my_day_times(booking uuid, day date)
returns table (starts_at timestamptz, available boolean)
language plpgsql stable security definer set search_path = '' as $$
declare
  bk public.bookings;
  cfg public.app_config;
  z record;
  h record;
begin
  select * into bk from public.bookings where id = booking and owner_id = (select auth.uid());
  if not found then
    raise exception 'Booking not found' using errcode = '42501';
  end if;
  select * into cfg from public.app_config limit 1;
  select zz.id, zz.teams into z from public.zones zz where zz.id = bk.zone_id;
  select o.opens, o.closes into h from public.opening_hours o
    where o.weekday = extract(dow from day)::int
      and not exists (select 1 from public.closed_days d where d.day = my_day_times.day)
      and day <= (now() at time zone 'Asia/Dubai')::date + cfg.booking_days;
  if h is null then return; end if;
  return query
  with t as (
    select (g at time zone 'Asia/Dubai') as s,
           (g at time zone 'Asia/Dubai') + bk.minutes * interval '1 minute' as e
    from generate_series(day + h.opens, day + h.closes - bk.minutes * interval '1 minute',
                         cfg.slot_minutes * interval '1 minute') g
  )
  select t.s,
    (select count(*) from public.bookings o
      where o.zone_id = bk.zone_id and o.id <> bk.id
        and o.status not in ('cancelled', 'no_show') and o.archived_at is null
        and o.starts_at < t.e + cfg.travel_minutes * interval '1 minute'
        and t.s < o.ends_at + cfg.travel_minutes * interval '1 minute') < coalesce(z.teams, 0)
  from t
  where t.s > now() + cfg.lead_minutes * interval '1 minute'
  order by t.s;
end $$;

create or replace function public.cancel_my_booking(booking uuid)
returns public.bookings language plpgsql security definer set search_path = '' as $$
declare bk public.bookings;
begin
  bk := private.own_changeable(booking);
  update public.bookings set status = 'cancelled', updated_at = now()
    where id = booking returning * into bk;
  perform private.log_booking(booking, 'customer_cancelled', '{}'::jsonb);
  return bk;
end $$;

create or replace function public.move_my_booking(booking uuid, start_time timestamptz)
returns public.bookings language plpgsql security definer set search_path = '' as $$
declare
  bk public.bookings;
  old_start timestamptz;
begin
  bk := private.own_changeable(booking);
  old_start := bk.starts_at;
  if start_time = old_start then return bk; end if;
  -- Lock the region so the move can't race a new booking for the same time.
  perform 1 from public.zones where id = bk.zone_id for update;
  if not exists (select 1 from public.my_day_times(booking, (start_time at time zone 'Asia/Dubai')::date) t
                 where t.starts_at = start_time and t.available) then
    raise exception 'That time was just booked. Choose another time.';
  end if;
  -- A team picked for the old time may be busy at the new one: a manager reassigns.
  update public.bookings set
      starts_at = start_time,
      ends_at = start_time + bk.minutes * interval '1 minute',
      team_id = null,
      status = 'confirmed',
      updated_at = now()
    where id = booking returning * into bk;
  perform private.log_booking(booking, 'customer_moved',
    jsonb_build_object('from', old_start, 'to', start_time));
  return bk;
end $$;

revoke all on function public.my_day_times(uuid, date) from public, anon;
revoke all on function public.cancel_my_booking(uuid) from public, anon;
revoke all on function public.move_my_booking(uuid, timestamptz) from public, anon;
revoke all on function private.own_changeable(uuid) from public, anon, authenticated;
grant execute on function public.my_day_times(uuid, date) to authenticated;
grant execute on function public.cancel_my_booking(uuid) to authenticated;
grant execute on function public.move_my_booking(uuid, timestamptz) to authenticated;

commit;
