-- Local development fixtures. Production deployments apply migrations only.
begin;
insert into public.app_config(id,vat_bps) values(true,500) on conflict do nothing;
insert into public.zones(id,name_en,name_ar) values('sample-dubai','Dubai sample zone','منطقة دبي التجريبية') on conflict do nothing;
insert into public.communities(id,zone_id,name_en,name_ar) values
('marina','sample-dubai','Dubai Marina','دبي مارينا'),
('jvc','sample-dubai','Jumeirah Village Circle','قرية جميرا الدائرية'),
('hills','sample-dubai','Dubai Hills Estate','دبي هيلز استيت'),
('ranches','sample-dubai','Arabian Ranches','المرابع العربية'),
('business-bay','sample-dubai','Business Bay','الخليج التجاري'),
('silicon-oasis','sample-dubai','Dubai Silicon Oasis','واحة دبي للسيليكون'),
('motor-city','sample-dubai','Motor City','موتور سيتي'),
('damac','sample-dubai','Damac Hills','داماك هيلز') on conflict do nothing;
insert into public.services(id,name_en,name_ar,includes_en,includes_ar,minutes,popular) values
('basic','Basic Wash','غسيل أساسي',array['Exterior hand wash','Windows and mirrors','Tyre and rim wipe','Dashboard dusting'],array['غسيل خارجي يدوي','النوافذ والمرايا','مسح الإطارات والجنوط','إزالة غبار لوحة القيادة'],30,false),
('interior','Interior Cleaning','تنظيف داخلي',array['Full vacuum (seats, floor, boot)','Dashboard and console wipe','Door panels and trims','Interior glass'],array['تنظيف المقاعد والأرضية والصندوق بالمكنسة','مسح لوحة القيادة والكونسول','تنظيف بطانات الأبواب','تنظيف الزجاج الداخلي'],45,false),
('premium','Premium Wash','غسيل شامل',array['Everything in Basic Wash','Everything in Interior Cleaning','Hand wax and polish','Tyre shine'],array['جميع خدمات الغسيل الأساسي','جميع خدمات التنظيف الداخلي','تشميع وتلميع يدوي','تلميع الإطارات'],75,true) on conflict do nothing;
insert into public.service_prices(service_id,size,fils)
select service,size::public.vehicle_size,price from (values
('basic','sedan',3500),
('basic','suv',4500),
('basic','large_suv',5500),
('basic','bike',2000),
('interior','sedan',6000),
('interior','suv',7000),
('interior','large_suv',8000),
('interior','bike',0),
('premium','sedan',9500),
('premium','suv',11000),
('premium','large_suv',12500),
('premium','bike',4500)
) v(service,size,price) where price>0 on conflict do nothing;
insert into public.addons(id,name_en,name_ar,minutes) values('wax','Wax top-up','تشميع إضافي',15) on conflict do nothing;
insert into public.addon_prices(addon_id,size,fils) select 'wax',s,2000 from unnest(enum_range(null::public.vehicle_size)) s on conflict do nothing;
insert into public.vehicle_catalog(make,model,size) values('Toyota','Corolla','sedan'),('Toyota','Land Cruiser','large_suv') on conflict do nothing;
insert into public.slots(zone_id,starts_at,ends_at,capacity)
select 'sample-dubai',t,t+interval '2 hours',2 from (
select (((now() at time zone 'Asia/Dubai')::date+d)+time '09:00') at time zone 'Asia/Dubai' as t from generate_series(1,7) d
) windows on conflict do nothing;
-- Reserved example-domain users have no credentials. Test roles via local SQL sessions.
insert into auth.users(id,email,aud,role,created_at,updated_at) values
('00000000-0000-4000-a000-000000000001','seed-customer@example.invalid','authenticated','authenticated',now(),now()),
('00000000-0000-4000-a000-000000000002','seed-washer@example.invalid','authenticated','authenticated',now(),now()),
('00000000-0000-4000-a000-000000000003','seed-admin@example.invalid','authenticated','authenticated',now(),now()) on conflict do nothing;
update public.roles set role='washer' where user_id='00000000-0000-4000-a000-000000000002';
update public.roles set role='admin' where user_id='00000000-0000-4000-a000-000000000003';
commit;
