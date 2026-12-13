-- BayWash Console: staff access, teams, booking control, live content, audit.
-- Staff = Owner (role 'admin') or Manager (role 'manager'); both run the
-- business. Only Owners manage staff accounts. Everything a staff member does
-- goes through checks in this file, never through trust in the screen.
begin;

-- ---------------------------------------------------------------- who is who
create or replace function public.is_staff() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.roles
                 where user_id = (select auth.uid()) and role in ('admin', 'manager'))
$$;
create or replace function public.is_owner() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.roles
                 where user_id = (select auth.uid()) and role = 'admin')
$$;
revoke all on function public.is_staff(), public.is_owner() from public, anon;
grant execute on function public.is_staff(), public.is_owner() to authenticated;

-- ------------------------------------------------------------------- audit
create table if not exists public.audit_log (
  id bigint generated always as identity primary key,
  at timestamptz not null default now(),
  actor uuid,
  area text not null,
  row_key text,
  action text not null,
  before jsonb,
  after jsonb
);
alter table public.audit_log enable row level security;
revoke all on public.audit_log from public, anon, authenticated;
grant select on public.audit_log to authenticated;
drop policy if exists staff_read on public.audit_log;
create policy staff_read on public.audit_log for select to authenticated using (public.is_staff());
create index if not exists audit_log_at on public.audit_log (at desc);

-- Records every change to the tables staff can edit.
create or replace function private.audit() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  old_row jsonb := case when tg_op <> 'INSERT' then to_jsonb(old) end;
  new_row jsonb := case when tg_op <> 'DELETE' then to_jsonb(new) end;
  k text := coalesce(new_row, old_row) ->> 'id';
begin
  if k is null then
    k := coalesce(new_row, old_row) ->> 'key';
  end if;
  if k is null then
    k := concat_ws('/', coalesce(new_row, old_row) ->> 'service_id',
                        coalesce(new_row, old_row) ->> 'addon_id',
                        coalesce(new_row, old_row) ->> 'size',
                        coalesce(new_row, old_row) ->> 'weekday',
                        coalesce(new_row, old_row) ->> 'day',
                        coalesce(new_row, old_row) ->> 'user_id');
  end if;
  insert into public.audit_log (actor, area, row_key, action, before, after)
  values ((select auth.uid()), tg_table_name, k, lower(tg_op), old_row, new_row);
  return coalesce(new, old);
end $$;

-- ------------------------------------------------- staff edit the catalogue
do $$
declare t text;
begin
  foreach t in array array['zones', 'communities', 'services', 'addons', 'service_prices',
    'addon_prices', 'app_config', 'opening_hours', 'closed_days', 'service_included_addons',
    'vehicle_catalog', 'slots'] loop
    execute format('drop policy if exists admin_manage on public.%I', t);
    execute format('drop policy if exists staff_manage on public.%I', t);
    execute format('create policy staff_manage on public.%I for all to authenticated
                    using (public.is_staff()) with check (public.is_staff())', t);
    execute format('grant insert, update, delete on public.%I to authenticated', t);
    execute format('drop trigger if exists audit on public.%I', t);
    execute format('create trigger audit after insert or update or delete on public.%I
                    for each row execute function private.audit()', t);
  end loop;
end $$;

-- ------------------------------------------------------------------- teams
create table if not exists public.teams (
  id text primary key check (id ~ '^[a-z0-9-]{2,40}$'),
  name text not null check (length(name) between 2 and 60),
  zone_id text not null references public.zones,
  active boolean not null default true,
  sort integer not null default 100,
  created_at timestamptz not null default now()
);
alter table public.teams enable row level security;
revoke all on public.teams from public, anon, authenticated;
grant select on public.teams to authenticated;
grant insert, update, delete on public.teams to authenticated;
drop policy if exists staff_manage on public.teams;
create policy staff_manage on public.teams for all to authenticated
  using (public.is_staff()) with check (public.is_staff());
drop trigger if exists audit on public.teams;
create trigger audit after insert or update or delete on public.teams
  for each row execute function private.audit();

-- A region's capacity is the number of its active teams.
create or replace function private.sync_zone_teams() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.zones z set teams = (select count(*) from public.teams t
                                     where t.zone_id = z.id and t.active)
  where z.id in (coalesce(new.zone_id, old.zone_id), coalesce(old.zone_id, new.zone_id));
  return null;
end $$;
drop trigger if exists sync_zone_teams on public.teams;
create trigger sync_zone_teams after insert or update or delete on public.teams
  for each row execute function private.sync_zone_teams();

-- ---------------------------------------------------- bookings for the staff
alter table public.bookings
  add column if not exists team_id text references public.teams,
  add column if not exists staff_note text,
  add column if not exists archived_at timestamptz,
  add column if not exists updated_at timestamptz not null default now();
alter table public.bookings drop constraint if exists bookings_status_check;
alter table public.bookings add constraint bookings_status_check check (status in
  ('confirmed', 'assigned', 'on_the_way', 'in_progress', 'completed', 'cancelled', 'no_show'));
create index if not exists bookings_by_start on public.bookings (starts_at);

drop policy if exists staff_read on public.bookings;
create policy staff_read on public.bookings for select to authenticated using (public.is_staff());
drop policy if exists staff_read on public.vehicles;
create policy staff_read on public.vehicles for select to authenticated using (public.is_staff());
drop policy if exists staff_read on public.addresses;
create policy staff_read on public.addresses for select to authenticated using (public.is_staff());
drop policy if exists staff_read on public.profiles;
create policy staff_read on public.profiles for select to authenticated using (public.is_staff());
drop policy if exists staff_read on public.roles;
create policy staff_read on public.roles for select to authenticated using (public.is_staff());

-- What happened to a booking, step by step (shown in the console).
create table if not exists public.booking_events (
  id bigint generated always as identity primary key,
  booking_id uuid not null references public.bookings,
  at timestamptz not null default now(),
  actor uuid,
  kind text not null,
  detail jsonb not null default '{}'
);
alter table public.booking_events enable row level security;
revoke all on public.booking_events from public, anon, authenticated;
grant select on public.booking_events to authenticated;
drop policy if exists staff_read on public.booking_events;
create policy staff_read on public.booking_events for select to authenticated using (public.is_staff());
drop policy if exists owner_read on public.booking_events;
create policy owner_read on public.booking_events for select to authenticated using (
  exists (select 1 from public.bookings b where b.id = booking_id and b.owner_id = (select auth.uid())));
create index if not exists booking_events_by_booking on public.booking_events (booking_id, at);

-- Live updates for the console (Supabase Realtime), where available.
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
     and not exists (select 1 from pg_publication_tables
                     where pubname = 'supabase_realtime' and tablename = 'bookings') then
    execute 'alter publication supabase_realtime add table public.bookings';
  end if;
end $$;

create or replace function private.require_staff() returns void
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_staff() then
    raise exception 'Staff only' using errcode = '42501';
  end if;
end $$;

create or replace function private.log_booking(b uuid, kind text, detail jsonb)
returns void language sql security definer set search_path = '' as $$
  insert into public.booking_events (booking_id, actor, kind, detail)
  values (b, (select auth.uid()), kind, detail);
  insert into public.audit_log (actor, area, row_key, action, after)
  values ((select auth.uid()), 'bookings', b::text, kind, detail);
$$;

-- Customer availability: cancelled, no-show and archived bookings free their time.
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
      where b.zone_id = z.id and b.status not in ('cancelled', 'no_show')
        and b.archived_at is null
        and b.starts_at < t.end_at + cfg.travel_minutes * interval '1 minute'
        and t.start_at < b.ends_at + cfg.travel_minutes * interval '1 minute'
    ) < z.teams
  from t, z, cfg
  where t.start_at > now() + cfg.lead_minutes * interval '1 minute'
  order by t.start_at
$$;

-- Every booking in a date range, with customer, car, place, package and team.
create or replace function public.staff_bookings(from_day date, to_day date, with_archived boolean default false)
returns table (
  id uuid, status text, starts_at timestamptz, ends_at timestamptz, minutes bigint,
  total_fils bigint, net_fils bigint, vat_fils bigint, extras text[], payment_method text,
  created_at timestamptz, archived_at timestamptz, staff_note text, request_id text,
  service_id text, service_name text,
  team_id text, team_name text, zone_id text,
  customer_id uuid, customer_name text, customer_email text,
  vehicle text, plate text, vehicle_size public.vehicle_size, colour text,
  community_id text, community_name text, building text, parking_level text, bay text,
  latitude double precision, longitude double precision)
language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.require_staff();
  return query
  select b.id, b.status, b.starts_at, b.ends_at, b.minutes, b.total_fils, b.net_fils, b.vat_fils,
         b.extras, b.payment_method, b.created_at, b.archived_at, b.staff_note, b.request_id,
         b.service_id, s.name_en, b.team_id, t.name, b.zone_id,
         b.owner_id, coalesce(p.display_name, split_part(u.email, '@', 1)), u.email::text,
         v.make || ' ' || v.model, v.plate, v.size, v.colour,
         a.community_id, c.name_en, a.building, a.parking_level, a.bay,
         a.latitude::double precision, a.longitude::double precision
  from public.bookings b
  join public.services s on s.id = b.service_id
  join public.vehicles v on v.id = b.vehicle_id
  join public.addresses a on a.id = b.address_id
  join public.communities c on c.id = a.community_id
  left join public.teams t on t.id = b.team_id
  left join public.profiles p on p.id = b.owner_id
  left join auth.users u on u.id = b.owner_id
  where (b.starts_at at time zone 'Asia/Dubai')::date between from_day and to_day
    and (with_archived or b.archived_at is null)
  order by b.starts_at;
end $$;

-- Start times for rescheduling a booking (its own time does not block it).
create or replace function public.staff_day_times(booking uuid, day date)
returns table (starts_at timestamptz, available boolean)
language plpgsql stable security definer set search_path = '' as $$
declare
  bk public.bookings;
  cfg public.app_config;
  z record;
  h record;
begin
  perform private.require_staff();
  select * into strict bk from public.bookings where id = booking;
  select * into cfg from public.app_config limit 1;
  select zz.id, zz.teams into z from public.zones zz where zz.id = bk.zone_id;
  select o.opens, o.closes into h from public.opening_hours o
    where o.weekday = extract(dow from day)::int
      and not exists (select 1 from public.closed_days d where d.day = staff_day_times.day);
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
        and t.s < o.ends_at + cfg.travel_minutes * interval '1 minute') < coalesce(z.teams, 1)
  from t
  where t.s > now()
  order by t.s;
end $$;

create or replace function public.staff_update_booking(
  booking uuid, new_status text default null, team text default null,
  start_time timestamptz default null, note text default null,
  archive boolean default null, reason text default null)
returns public.bookings language plpgsql security definer set search_path = '' as $$
declare
  bk public.bookings;
  changes jsonb := '{}';
begin
  perform private.require_staff();
  select * into strict bk from public.bookings where id = booking for update;
  -- Lock the region too, so a reschedule can't race a new customer booking.
  perform 1 from public.zones where id = bk.zone_id for update;

  if team is not null then
    if team = '' then
      update public.bookings set team_id = null where id = booking;
    else
      if not exists (select 1 from public.teams where id = team and active) then
        raise exception 'That team is not active';
      end if;
      update public.bookings set team_id = team,
        status = case when status = 'confirmed' then 'assigned' else status end
      where id = booking;
    end if;
    changes := changes || jsonb_build_object('team', nullif(team, ''));
  end if;

  if start_time is not null and start_time is distinct from bk.starts_at then
    if not exists (select 1 from public.staff_day_times(booking, (start_time at time zone 'Asia/Dubai')::date) t
                   where t.starts_at = start_time and t.available) then
      raise exception 'That time is not available';
    end if;
    update public.bookings set starts_at = start_time,
      ends_at = start_time + bk.minutes * interval '1 minute'
    where id = booking;
    changes := changes || jsonb_build_object('from', bk.starts_at, 'to', start_time);
  end if;

  if new_status is not null and new_status is distinct from bk.status then
    update public.bookings set status = new_status where id = booking;
    changes := changes || jsonb_build_object('status', new_status, 'previous', bk.status);
  end if;

  if note is not null then
    update public.bookings set staff_note = nullif(btrim(note), '') where id = booking;
    changes := changes || jsonb_build_object('note', nullif(btrim(note), ''));
  end if;

  if archive is not null then
    update public.bookings set archived_at = case when archive then now() end where id = booking;
    changes := changes || jsonb_build_object('archived', archive);
  end if;

  if reason is not null then
    changes := changes || jsonb_build_object('reason', reason);
  end if;
  update public.bookings set updated_at = now() where id = booking returning * into bk;
  if changes <> '{}' then
    perform private.log_booking(booking, 'update', changes);
  end if;
  return bk;
end $$;

create or replace function public.staff_booking_events(booking uuid)
returns table (at timestamptz, actor_name text, kind text, detail jsonb)
language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.require_staff();
  return query
  select e.at, coalesce(p.display_name, split_part(u.email, '@', 1), 'System'), e.kind, e.detail
  from public.booking_events e
  left join public.profiles p on p.id = e.actor
  left join auth.users u on u.id = e.actor
  where e.booking_id = booking order by e.at;
end $$;

-- ---------------------------------------------------------------- customers
create or replace function public.staff_customers()
returns table (id uuid, name text, email text, joined timestamptz, bookings bigint,
               spent_fils bigint, last_booking timestamptz, role text)
language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.require_staff();
  return query
  select p.id, coalesce(p.display_name, split_part(u.email, '@', 1)), u.email::text, p.created_at,
    (select count(*) from public.bookings b where b.owner_id = p.id and b.status not in ('cancelled', 'no_show')),
    (select coalesce(sum(b.total_fils), 0)::bigint from public.bookings b
       where b.owner_id = p.id and b.status not in ('cancelled', 'no_show')),
    (select max(b.starts_at) from public.bookings b where b.owner_id = p.id),
    coalesce(r.role, 'customer')
  from public.profiles p
  left join auth.users u on u.id = p.id
  left join public.roles r on r.user_id = p.id
  order by p.created_at desc;
end $$;

-- ------------------------------------------------------------------ reports
create or replace function public.staff_report(from_day date, to_day date)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare result jsonb;
begin
  perform private.require_staff();
  with b as (
    select bk.*, (bk.starts_at at time zone 'Asia/Dubai') as local,
           a.community_id
    from public.bookings bk join public.addresses a on a.id = bk.address_id
    where (bk.starts_at at time zone 'Asia/Dubai')::date between from_day and to_day
      and bk.archived_at is null
  ), done as (select * from b where status not in ('cancelled', 'no_show'))
  select jsonb_build_object(
    'totals', (select jsonb_build_object(
        'bookings', count(*), 'gross', coalesce(sum(total_fils), 0),
        'net', coalesce(sum(net_fils), 0), 'vat', coalesce(sum(vat_fils), 0),
        'average', coalesce(round(avg(total_fils)), 0),
        'customers', count(distinct owner_id)) from done),
    'cancelled', (select count(*) from b where status in ('cancelled', 'no_show')),
    'daily', (select coalesce(jsonb_agg(x order by x.day), '[]') from (
        select d::date as day,
          coalesce((select sum(total_fils) from done where local::date = d::date), 0) as gross,
          coalesce((select sum(net_fils) from done where local::date = d::date), 0) as net,
          coalesce((select sum(vat_fils) from done where local::date = d::date), 0) as vat,
          (select count(*) from done where local::date = d::date) as bookings
        from generate_series(from_day::timestamp, to_day::timestamp, interval '1 day') d) x),
    'by_service', (select coalesce(jsonb_agg(x order by x.gross desc), '[]') from (
        select s.name_en as name, count(*) as bookings, sum(total_fils) as gross
        from done join public.services s on s.id = done.service_id group by s.name_en) x),
    'by_community', (select coalesce(jsonb_agg(x order by x.gross desc), '[]') from (
        select c.name_en as name, count(*) as bookings, sum(total_fils) as gross
        from done join public.communities c on c.id = done.community_id group by c.name_en) x),
    'by_team', (select coalesce(jsonb_agg(x order by x.bookings desc), '[]') from (
        select coalesce(t.name, 'Unassigned') as name, count(*) as bookings,
          sum(total_fils) as gross,
          count(*) filter (where done.status = 'completed') as completed
        from done left join public.teams t on t.id = done.team_id group by t.name) x),
    'by_status', (select coalesce(jsonb_agg(x), '[]') from (
        select status as name, count(*) as bookings from b group by status) x),
    'by_hour', (select coalesce(jsonb_agg(x order by x.hour), '[]') from (
        select extract(hour from local)::int as hour, count(*) as bookings
        from done group by 1) x),
    'addons', (select coalesce(jsonb_agg(x order by x.bookings desc), '[]') from (
        select ad.name_en as name, count(*) as bookings
        from done, unnest(done.extras) e join public.addons ad on ad.id = e group by ad.name_en) x)
  ) into result;
  return result;
end $$;

-- ------------------------------------------------- live content (no code)
create table if not exists public.app_content (
  key text primary key check (key ~ '^[a-z0-9_.-]{2,60}$'),
  value jsonb not null default '{}',
  updated_at timestamptz not null default now()
);
alter table public.app_content enable row level security;
revoke all on public.app_content from public, anon, authenticated;
grant select on public.app_content to anon, authenticated;
grant insert, update, delete on public.app_content to authenticated;
drop policy if exists browse on public.app_content;
create policy browse on public.app_content for select to anon, authenticated using (true);
drop policy if exists staff_manage on public.app_content;
create policy staff_manage on public.app_content for all to authenticated
  using (public.is_staff()) with check (public.is_staff());
drop trigger if exists audit on public.app_content;
create trigger audit after insert or update or delete on public.app_content
  for each row execute function private.audit();
drop trigger if exists touch_updated on public.app_content;
create trigger touch_updated before update on public.app_content
  for each row execute function private.touch_updated();
insert into public.app_content (key, value) values
  ('landing', '{}'::jsonb),
  ('contact', '{}'::jsonb)
on conflict (key) do nothing;

-- Photos uploaded from the console (landing photo, package photos).
do $$
begin
  if exists (select 1 from pg_namespace where nspname = 'storage')
     and exists (select 1 from pg_tables where schemaname = 'storage' and tablename = 'buckets') then
    insert into storage.buckets (id, name, public) values ('content', 'content', true)
      on conflict (id) do update set public = true;
    execute 'drop policy if exists "content read" on storage.objects';
    execute 'create policy "content read" on storage.objects for select to anon, authenticated using (bucket_id = ''content'')';
    execute 'drop policy if exists "content staff write" on storage.objects';
    execute 'create policy "content staff write" on storage.objects for insert to authenticated with check (bucket_id = ''content'' and public.is_staff())';
    execute 'drop policy if exists "content staff update" on storage.objects';
    execute 'create policy "content staff update" on storage.objects for update to authenticated using (bucket_id = ''content'' and public.is_staff())';
    execute 'drop policy if exists "content staff delete" on storage.objects';
    execute 'create policy "content staff delete" on storage.objects for delete to authenticated using (bucket_id = ''content'' and public.is_staff())';
  end if;
end $$;

-- ------------------------------------------------------------------- staff
create or replace function public.staff_members()
returns table (id uuid, name text, email text, role text, since timestamptz)
language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.require_staff();
  return query
  select r.user_id, coalesce(p.display_name, split_part(u.email, '@', 1)), u.email::text, r.role, r.updated_at
  from public.roles r
  join public.profiles p on p.id = r.user_id
  left join auth.users u on u.id = r.user_id
  where r.role <> 'customer'
  order by case r.role when 'admin' then 0 when 'manager' then 1 else 2 end, u.email;
end $$;

-- Owners only: give a signed-up account a staff role, or take it away.
create or replace function public.owner_set_role(email text, new_role text)
returns text language plpgsql security definer set search_path = '' as $$
declare target uuid;
begin
  if not public.is_owner() then
    raise exception 'Only an owner can change staff roles' using errcode = '42501';
  end if;
  if new_role not in ('customer', 'washer', 'manager', 'admin') then
    raise exception 'Unknown role';
  end if;
  select u.id into target from auth.users u where lower(u.email) = lower(btrim(owner_set_role.email));
  if target is null then
    raise exception 'No BayWash account uses that email yet. Ask them to sign up first.';
  end if;
  if target = (select auth.uid()) and new_role <> 'admin' then
    raise exception 'You cannot remove your own owner access';
  end if;
  insert into public.roles (user_id, role) values (target, new_role)
    on conflict (user_id) do update set role = excluded.role;
  insert into public.audit_log (actor, area, row_key, action, after)
  values ((select auth.uid()), 'roles', target::text, 'set_role',
          jsonb_build_object('email', lower(btrim(owner_set_role.email)), 'role', new_role));
  return new_role;
end $$;

create or replace function public.staff_audit(max_rows integer default 200)
returns table (at timestamptz, actor_name text, area text, row_key text, action text,
               before jsonb, after jsonb)
language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.require_staff();
  return query
  select l.at, coalesce(p.display_name, split_part(u.email, '@', 1), 'System'),
         l.area, l.row_key, l.action, l.before, l.after
  from public.audit_log l
  left join public.profiles p on p.id = l.actor
  left join auth.users u on u.id = l.actor
  order by l.at desc limit least(greatest(max_rows, 1), 1000);
end $$;

-- Who is signed in to the console.
create or replace function public.staff_me()
returns table (id uuid, name text, email text, role text)
language sql stable security definer set search_path = '' as $$
  select r.user_id, coalesce(p.display_name, split_part(u.email, '@', 1)), u.email::text, r.role
  from public.roles r
  join public.profiles p on p.id = r.user_id
  left join auth.users u on u.id = r.user_id
  where r.user_id = (select auth.uid())
$$;

do $$
declare f text;
begin
  foreach f in array array[
    'public.staff_bookings(date, date, boolean)', 'public.staff_day_times(uuid, date)',
    'public.staff_update_booking(uuid, text, text, timestamptz, text, boolean, text)',
    'public.staff_booking_events(uuid)', 'public.staff_customers()', 'public.staff_report(date, date)',
    'public.staff_members()', 'public.owner_set_role(text, text)', 'public.staff_audit(integer)',
    'public.staff_me()'] loop
    execute format('revoke all on function %s from public, anon', f);
    execute format('grant execute on function %s to authenticated', f);
  end loop;
end $$;
revoke all on function private.audit(), private.sync_zone_teams(), private.require_staff(),
  private.log_booking(uuid, text, jsonb) from public;
commit;
