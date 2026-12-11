begin;
create table public.bookings (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles,
  request_id text not null check(length(request_id) between 1 and 100),
  vehicle_id uuid not null references public.vehicles,
  address_id uuid not null references public.addresses,
  slot_id uuid not null references public.slots,
  service_id text not null references public.services,
  extras text[] not null,
  starts_at timestamptz not null,
  total_fils bigint not null, net_fils bigint not null, vat_fils bigint not null,
  minutes bigint not null,
  payment_method text not null default 'cash' check(payment_method='cash'),
  status text not null default 'confirmed',
  created_at timestamptz not null default now(),
  unique(owner_id,request_id)
);
alter table public.bookings enable row level security;
revoke all on public.bookings from public,anon,authenticated;
grant select on public.bookings to authenticated;
create policy read_own on public.bookings for select to authenticated using(owner_id=(select auth.uid()));

create function public.book_cash(request_key text, vehicle uuid, address uuid, service text, extras text[], slot uuid, expected_total bigint)
returns public.bookings language plpgsql security definer set search_path='' as $$
declare
  customer uuid := auth.uid();
  receipt public.bookings;
  size_class public.vehicle_size;
  zone text;
  quote record;
  start_time timestamptz;
begin
  if customer is null then raise exception 'Sign in to book'; end if;
  -- Serialize this customer's submissions so retries also work after the last place is taken.
  perform 1 from public.profiles where id=customer for update;
  select * into receipt from public.bookings where owner_id=customer and request_id=request_key;
  if found then
    if (receipt.vehicle_id,receipt.address_id,receipt.service_id,receipt.extras,receipt.slot_id,receipt.total_fils)
       is distinct from (vehicle,address,service,extras,slot,expected_total)
    then raise exception 'This request already confirmed a different booking'; end if;
    return receipt;
  end if;
  select v.size into strict size_class from public.vehicles v where v.id=vehicle and v.owner_id=customer for share;
  select z.id into strict zone from public.addresses a join public.communities c on c.id=a.community_id
    join public.zones z on z.id=c.zone_id where a.id=address and a.owner_id=customer and z.active for share;
  select * into strict quote from public.price_quote(service,size_class,extras);
  if quote.total_fils is distinct from expected_total then raise exception 'Price changed. Review the new quote.'; end if;
  update public.slots set reserved=reserved+1 where id=slot and zone_id=zone and reserved<capacity
    and starts_at>now() and ends_at-starts_at>=quote.minutes*interval '1 minute' returning starts_at into start_time;
  if not found then raise exception 'Slot unavailable. Choose another time.'; end if;
  insert into public.bookings(owner_id,request_id,vehicle_id,address_id,service_id,extras,slot_id,starts_at,total_fils,net_fils,vat_fils,minutes)
    values(customer,request_key,vehicle,address,service,extras,slot,start_time,quote.total_fils,quote.net_fils,quote.vat_fils,quote.minutes) returning * into receipt;
  return receipt;
end $$;
revoke all on function public.book_cash(text,uuid,uuid,text,text[],uuid,bigint) from public, anon;
grant execute on function public.book_cash(text,uuid,uuid,text,text[],uuid,bigint) to authenticated;
commit;
