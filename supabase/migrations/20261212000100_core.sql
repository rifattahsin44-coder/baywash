begin;
create type public.vehicle_size as enum ('sedan','suv','large_suv','bike');
create schema if not exists private;
create function private.touch_updated() returns trigger language plpgsql set search_path='' as $$
begin new.updated_at=now(); return new; end $$;
create table public.profiles (
  id uuid primary key references auth.users on delete cascade, display_name text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
revoke all on public.profiles from public, anon, authenticated;
alter table public.profiles enable row level security;
create trigger touch_updated before update on public.profiles for each row execute function private.touch_updated();

create table public.roles (
  user_id uuid primary key references public.profiles on delete cascade, role text not null default 'customer' check(role in ('customer','washer','manager','admin')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
revoke all on public.roles from public, anon, authenticated;
alter table public.roles enable row level security;
create trigger touch_updated before update on public.roles for each row execute function private.touch_updated();

create table public.vehicle_catalog (
  make text, model text,
  size public.vehicle_size not null, primary key(make,model),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
revoke all on public.vehicle_catalog from public, anon, authenticated;
alter table public.vehicle_catalog enable row level security;
create trigger touch_updated before update on public.vehicle_catalog for each row execute function private.touch_updated();

create table public.vehicles (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references public.profiles on delete cascade,
  make text not null,
  model text not null,
  plate text not null,
  colour text,
  size public.vehicle_size not null,check(length(trim(plate)) between 1 and 24),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
revoke all on public.vehicles from public, anon, authenticated;
alter table public.vehicles enable row level security;
create trigger touch_updated before update on public.vehicles for each row execute function private.touch_updated();

create table public.zones (
  id text primary key,
  name_en text not null,
  name_ar text not null,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
revoke all on public.zones from public, anon, authenticated;
alter table public.zones enable row level security;
create trigger touch_updated before update on public.zones for each row execute function private.touch_updated();

create table public.communities (
  id text primary key,
  zone_id text not null references public.zones,
  name_en text not null,
  name_ar text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
revoke all on public.communities from public, anon, authenticated;
alter table public.communities enable row level security;
create trigger touch_updated before update on public.communities for each row execute function private.touch_updated();

create table public.addresses (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references public.profiles on delete cascade,
  community_id text not null references public.communities,
  building text not null,
  bay text not null,
  parking_level text,
  access_notes text,
  latitude numeric check(latitude between -90 and 90),
  longitude numeric check(longitude between -180 and 180),check((latitude is null)=(longitude is null)),check(trim(bay)<>'' and trim(building)<>''),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
revoke all on public.addresses from public, anon, authenticated;
alter table public.addresses enable row level security;
create trigger touch_updated before update on public.addresses for each row execute function private.touch_updated();

create table public.services (
  id text primary key,
  name_en text not null,
  name_ar text not null,
  includes_en text[] not null,
  includes_ar text[] not null,
  minutes integer not null check(minutes>0),
  popular boolean not null default false,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
revoke all on public.services from public, anon, authenticated;
alter table public.services enable row level security;
create trigger touch_updated before update on public.services for each row execute function private.touch_updated();

create table public.addons (
  id text primary key,
  name_en text not null,
  name_ar text not null,
  minutes integer not null check(minutes>=0),
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
revoke all on public.addons from public, anon, authenticated;
alter table public.addons enable row level security;
create trigger touch_updated before update on public.addons for each row execute function private.touch_updated();

create table public.service_prices (
  service_id text references public.services,
  size public.vehicle_size,
  fils integer not null check(fils between 0 and 10000000),
  primary key(service_id,size),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
revoke all on public.service_prices from public, anon, authenticated;
alter table public.service_prices enable row level security;
create trigger touch_updated before update on public.service_prices for each row execute function private.touch_updated();

create table public.addon_prices (
  addon_id text references public.addons,
  size public.vehicle_size,
  fils integer not null check(fils between 0 and 10000000),
  primary key(addon_id,size),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
revoke all on public.addon_prices from public, anon, authenticated;
alter table public.addon_prices enable row level security;
create trigger touch_updated before update on public.addon_prices for each row execute function private.touch_updated();

create table public.app_config (
  id boolean primary key default true check(id),
  vat_bps integer not null check(vat_bps between 0 and 10000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
revoke all on public.app_config from public, anon, authenticated;
alter table public.app_config enable row level security;
create trigger touch_updated before update on public.app_config for each row execute function private.touch_updated();

create table public.slots (
  id uuid primary key default gen_random_uuid(),
  zone_id text not null references public.zones,
  starts_at timestamptz not null,
  ends_at timestamptz not null check(ends_at>starts_at),
  capacity integer not null check(capacity>=0),
  reserved integer not null default 0 check(reserved between 0 and capacity),unique(zone_id,starts_at),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
revoke all on public.slots from public, anon, authenticated;
alter table public.slots enable row level security;
create trigger touch_updated before update on public.slots for each row execute function private.touch_updated();

create function private.sync_user() returns trigger language plpgsql security definer set search_path='' as $$
begin
 insert into public.profiles(id) values(new.id);
 insert into public.roles(user_id) values(new.id);
 return new;
end $$;
revoke all on function private.sync_user() from public;
create trigger create_profile after insert on auth.users for each row execute function private.sync_user();
insert into public.profiles(id) select id from auth.users;
insert into public.roles(user_id) select id from public.profiles;
grant select on public.roles,public.profiles to authenticated;
grant update(display_name) on public.profiles to authenticated;
create policy own_role on public.roles for select to authenticated using(user_id=(select auth.uid()));
create policy own_profile on public.profiles for select to authenticated using(id=(select auth.uid()));
create policy rename_profile on public.profiles for update to authenticated using(id=(select auth.uid())) with check(id=(select auth.uid()));
grant select,insert,update,delete on public.vehicles to authenticated;
create policy owner_access on public.vehicles for all to authenticated using(owner_id=(select auth.uid())) with check(owner_id=(select auth.uid()));
create index vehicles_by_owner on public.vehicles(owner_id);
grant select,insert,update,delete on public.addresses to authenticated;
create policy owner_access on public.addresses for all to authenticated using(owner_id=(select auth.uid())) with check(owner_id=(select auth.uid()));
create index addresses_by_owner on public.addresses(owner_id);
grant select on public.vehicle_catalog to anon,authenticated;
grant insert,update,delete on public.vehicle_catalog to authenticated;
create policy browse on public.vehicle_catalog for select to anon,authenticated using(true);
create policy admin_manage on public.vehicle_catalog for all to authenticated
 using(exists(select 1 from public.roles where user_id=(select auth.uid()) and role='admin'))
 with check(exists(select 1 from public.roles where user_id=(select auth.uid()) and role='admin'));
grant select on public.zones to anon,authenticated;
grant insert,update,delete on public.zones to authenticated;
create policy browse on public.zones for select to anon,authenticated using(true);
create policy admin_manage on public.zones for all to authenticated
 using(exists(select 1 from public.roles where user_id=(select auth.uid()) and role='admin'))
 with check(exists(select 1 from public.roles where user_id=(select auth.uid()) and role='admin'));
grant select on public.communities to anon,authenticated;
grant insert,update,delete on public.communities to authenticated;
create policy browse on public.communities for select to anon,authenticated using(true);
create policy admin_manage on public.communities for all to authenticated
 using(exists(select 1 from public.roles where user_id=(select auth.uid()) and role='admin'))
 with check(exists(select 1 from public.roles where user_id=(select auth.uid()) and role='admin'));
grant select on public.services to anon,authenticated;
grant insert,update,delete on public.services to authenticated;
create policy browse on public.services for select to anon,authenticated using(true);
create policy admin_manage on public.services for all to authenticated
 using(exists(select 1 from public.roles where user_id=(select auth.uid()) and role='admin'))
 with check(exists(select 1 from public.roles where user_id=(select auth.uid()) and role='admin'));
grant select on public.addons to anon,authenticated;
grant insert,update,delete on public.addons to authenticated;
create policy browse on public.addons for select to anon,authenticated using(true);
create policy admin_manage on public.addons for all to authenticated
 using(exists(select 1 from public.roles where user_id=(select auth.uid()) and role='admin'))
 with check(exists(select 1 from public.roles where user_id=(select auth.uid()) and role='admin'));
grant select on public.service_prices to anon,authenticated;
grant insert,update,delete on public.service_prices to authenticated;
create policy browse on public.service_prices for select to anon,authenticated using(true);
create policy admin_manage on public.service_prices for all to authenticated
 using(exists(select 1 from public.roles where user_id=(select auth.uid()) and role='admin'))
 with check(exists(select 1 from public.roles where user_id=(select auth.uid()) and role='admin'));
grant select on public.addon_prices to anon,authenticated;
grant insert,update,delete on public.addon_prices to authenticated;
create policy browse on public.addon_prices for select to anon,authenticated using(true);
create policy admin_manage on public.addon_prices for all to authenticated
 using(exists(select 1 from public.roles where user_id=(select auth.uid()) and role='admin'))
 with check(exists(select 1 from public.roles where user_id=(select auth.uid()) and role='admin'));
grant select on public.app_config to anon,authenticated;
grant insert,update,delete on public.app_config to authenticated;
create policy browse on public.app_config for select to anon,authenticated using(true);
create policy admin_manage on public.app_config for all to authenticated
 using(exists(select 1 from public.roles where user_id=(select auth.uid()) and role='admin'))
 with check(exists(select 1 from public.roles where user_id=(select auth.uid()) and role='admin'));
grant select on public.slots to anon,authenticated;
grant insert,update,delete on public.slots to authenticated;
create policy browse on public.slots for select to anon,authenticated using(true);
create policy admin_manage on public.slots for all to authenticated
 using(exists(select 1 from public.roles where user_id=(select auth.uid()) and role='admin'))
 with check(exists(select 1 from public.roles where user_id=(select auth.uid()) and role='admin'));
create function public.price_quote(service text, size_class public.vehicle_size, extras text[] default '{}')
returns table(total_fils bigint,net_fils bigint,vat_fils bigint,minutes bigint)
language sql stable security invoker set search_path='' as $$
 with selected as (
 select coalesce(sum(p.fils),0)::bigint cost, coalesce(sum(a.minutes),0)::bigint duration,count(*) n
 from public.addons a join public.addon_prices p on p.addon_id=a.id
 where a.active and p.size=size_class and a.id=any(extras)
 ), price as (
 select p.fils+x.cost gross, c.vat_bps rate, s.minutes+x.duration duration
 from public.services s join public.service_prices p on p.service_id=s.id
 cross join selected x cross join public.app_config c
 where s.active and s.id=service and p.size=size_class and x.n=cardinality(extras) and x.n<=20
 )
 select gross,round(gross*10000::numeric/(10000+rate))::bigint,gross-round(gross*10000::numeric/(10000+rate))::bigint,duration from price
$$;
create function public.slot_availability(community text, day date, service text,size_class public.vehicle_size,extras text[] default '{}')
returns table(id uuid, starts_at timestamptz, ends_at timestamptz,remaining integer)
language sql stable security invoker set search_path='' as $$
select s.id,s.starts_at,s.ends_at,s.capacity-s.reserved from public.slots s
join public.zones z on z.id=s.zone_id and z.active
join public.communities c on c.zone_id=z.id
cross join public.price_quote(service,size_class,extras) q
where c.id=community and s.starts_at >= (day::timestamp at time zone 'Asia/Dubai')
and s.starts_at < ((day+1)::timestamp at time zone 'Asia/Dubai') and s.starts_at>now()
and s.capacity>s.reserved and s.ends_at-s.starts_at>=q.minutes*interval '1 minute'
order by s.starts_at
$$;
revoke all on function public.price_quote(text,public.vehicle_size,text[]),public.slot_availability(text,date,text,public.vehicle_size,text[]) from public;
grant execute on function public.price_quote(text,public.vehicle_size,text[]),public.slot_availability(text,date,text,public.vehicle_size,text[]) to anon,authenticated;
commit;
