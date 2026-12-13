-- Customers may cancel or change the time of a booking until 1 hour before it
-- starts (managers can change the hour in the console). Replaces the earlier
-- "20 minutes after booking" rule.
begin;

alter table public.app_config alter column change_minutes set default 60;
update public.app_config set change_minutes = 60;
comment on column public.app_config.change_minutes is
  'Customers can cancel or move a booking until this many minutes before it starts.';

create or replace function private.change_deadline(start_at timestamptz)
returns timestamptz language sql stable security definer set search_path = '' as $$
  select start_at - coalesce((select change_minutes from public.app_config limit 1), 60)
    * interval '1 minute'
$$;

create or replace function private.fill_booking() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  new.ends_at := coalesce(new.ends_at, new.starts_at + new.minutes * interval '1 minute');
  new.zone_id := coalesce(new.zone_id, (select c.zone_id from public.addresses a
    join public.communities c on c.id = a.community_id where a.id = new.address_id));
  new.changeable_until := private.change_deadline(new.starts_at);
  return new;
end $$;

-- A new time (moved by the customer or by staff) moves the deadline with it.
create or replace function private.move_deadline() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  new.changeable_until := private.change_deadline(new.starts_at);
  return new;
end $$;
drop trigger if exists move_deadline on public.bookings;
create trigger move_deadline before update of starts_at on public.bookings
  for each row when (new.starts_at is distinct from old.starts_at)
  execute function private.move_deadline();

-- When managers change the hour, every booking follows the new rule.
create or replace function private.apply_change_minutes() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.bookings
    set changeable_until = starts_at - new.change_minutes * interval '1 minute';
  return new;
end $$;
drop trigger if exists apply_change_minutes on public.app_config;
create trigger apply_change_minutes after update of change_minutes on public.app_config
  for each row when (new.change_minutes is distinct from old.change_minutes)
  execute function private.apply_change_minutes();

update public.bookings set changeable_until = private.change_deadline(starts_at);

revoke all on function private.change_deadline(timestamptz) from public, anon, authenticated;

commit;
