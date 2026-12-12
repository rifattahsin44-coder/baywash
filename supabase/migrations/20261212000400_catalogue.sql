-- Richer catalogue: taglines, add-on descriptions, display order, and add-ons
-- that a package already includes (shown as "Included", never charged twice).
begin;

alter table public.services
  add column if not exists tagline_en text not null default '',
  add column if not exists tagline_ar text not null default '',
  add column if not exists sort integer not null default 100;

alter table public.addons
  add column if not exists description_en text not null default '',
  add column if not exists description_ar text not null default '',
  add column if not exists unit_en text not null default '',
  add column if not exists unit_ar text not null default '',
  add column if not exists sort integer not null default 100;

create table if not exists public.service_included_addons (
  service_id text not null references public.services,
  addon_id text not null references public.addons,
  primary key (service_id, addon_id)
);
alter table public.service_included_addons enable row level security;
revoke all on public.service_included_addons from public, anon, authenticated;
grant select on public.service_included_addons to anon, authenticated;
grant insert, update, delete on public.service_included_addons to authenticated;
drop policy if exists browse on public.service_included_addons;
create policy browse on public.service_included_addons for select to anon, authenticated using (true);
drop policy if exists admin_manage on public.service_included_addons;
create policy admin_manage on public.service_included_addons for all to authenticated
  using (exists (select 1 from public.roles where user_id = (select auth.uid()) and role = 'admin'))
  with check (exists (select 1 from public.roles where user_id = (select auth.uid()) and role = 'admin'));

-- Same as before, except an add-on the package already includes is refused
-- (the quote returns nothing), so it can never be charged on top.
create or replace function public.price_quote(service text, size_class public.vehicle_size, extras text[] default '{}')
returns table(total_fils bigint, net_fils bigint, vat_fils bigint, minutes bigint)
language sql stable security invoker set search_path = '' as $$
  with selected as (
    select coalesce(sum(p.fils), 0)::bigint cost, coalesce(sum(a.minutes), 0)::bigint duration, count(*) n
    from public.addons a join public.addon_prices p on p.addon_id = a.id
    where a.active and p.size = size_class and a.id = any(extras)
      and not exists (select 1 from public.service_included_addons i
                      where i.service_id = price_quote.service and i.addon_id = a.id)
  ), price as (
    select p.fils + x.cost gross, c.vat_bps rate, s.minutes + x.duration duration
    from public.services s join public.service_prices p on p.service_id = s.id
    cross join selected x cross join public.app_config c
    where s.active and s.id = price_quote.service and p.size = size_class
      and x.n = cardinality(extras) and x.n <= 20
  )
  select gross, round(gross * 10000::numeric / (10000 + rate))::bigint,
         gross - round(gross * 10000::numeric / (10000 + rate))::bigint, duration
  from price
$$;
commit;
