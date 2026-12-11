-- BayWash staging catalogue: more packages, add-ons and time windows.
-- SAMPLE PRICES for testing only. The owner replaces them with real prices before launch.
-- Safe to run more than once: existing rows are updated, nothing is deleted.
begin;

insert into public.services(id,name_en,name_ar,includes_en,includes_ar,minutes,popular) values
('express','Express Exterior','غسيل خارجي سريع',
 array['Foam pre-wash and hand wash','Wheels and tyres','Windows and mirrors','Microfibre hand dry'],
 array['رغوة وغسيل يدوي','العجلات والإطارات','النوافذ والمرايا','تجفيف يدوي بالمايكروفايبر'],20,false),
('basic','Basic Wash','غسيل أساسي',
 array['Exterior hand wash','Windows and mirrors','Tyre and rim wipe','Dashboard dusting'],
 array['غسيل خارجي يدوي','النوافذ والمرايا','مسح الإطارات والجنوط','إزالة غبار لوحة القيادة'],30,false),
('interior','Interior Cleaning','تنظيف داخلي',
 array['Full vacuum (seats, floor, boot)','Dashboard and console wipe','Door panels and trims','Interior glass'],
 array['تنظيف المقاعد والأرضية والصندوق بالمكنسة','مسح لوحة القيادة والكونسول','تنظيف بطانات الأبواب','تنظيف الزجاج الداخلي'],45,false),
('premium','Premium Wash','غسيل شامل',
 array['Everything in Basic Wash','Everything in Interior Cleaning','Hand wax and polish','Tyre shine'],
 array['جميع خدمات الغسيل الأساسي','جميع خدمات التنظيف الداخلي','تشميع وتلميع يدوي','تلميع الإطارات'],75,true),
('signature','Signature Detail','تفصيل مميز',
 array['Everything in Premium Wash','Clay bar decontamination','Seat and carpet shampoo','Leather cleaning and conditioning'],
 array['جميع خدمات الغسيل الشامل','إزالة الشوائب بالصلصال','غسيل المقاعد والسجاد بالشامبو','تنظيف الجلد وترطيبه'],150,false),
('ceramic','Ceramic Shield','حماية سيراميك',
 array['Full exterior wash and decontamination','Machine polish','Ceramic coating, up to 6 months','Glass rain repellent'],
 array['غسيل خارجي كامل وإزالة الشوائب','تلميع بالآلة','طبقة سيراميك تدوم حتى 6 أشهر','طارد المطر للزجاج'],180,false)
on conflict (id) do update set
 name_en=excluded.name_en,name_ar=excluded.name_ar,includes_en=excluded.includes_en,
 includes_ar=excluded.includes_ar,minutes=excluded.minutes,popular=excluded.popular,active=true;

insert into public.service_prices(service_id,size,fils)
select service,size::public.vehicle_size,price from (values
('express','sedan',2500),('express','suv',3000),('express','large_suv',3500),('express','bike',1500),
('basic','sedan',3500),('basic','suv',4500),('basic','large_suv',5500),('basic','bike',2000),
('interior','sedan',6000),('interior','suv',7000),('interior','large_suv',8000),
('premium','sedan',9500),('premium','suv',11000),('premium','large_suv',12500),('premium','bike',4500),
('signature','sedan',24900),('signature','suv',28900),('signature','large_suv',32900),
('ceramic','sedan',39900),('ceramic','suv',44900),('ceramic','large_suv',49900),('ceramic','bike',19900)
) v(service,size,price)
on conflict (service_id,size) do update set fils=excluded.fils;

insert into public.addons(id,name_en,name_ar,minutes) values
('wax','Wax top-up','تشميع إضافي',15),
('tyre-shine','Tyre shine','تلميع الإطارات',5),
('rims','Deep rim cleaning','تنظيف عميق للجنوط',15),
('glass','Rain-repellent glass coating','طلاء زجاج طارد للمطر',15),
('engine','Engine bay cleaning','تنظيف غرفة المحرك',20),
('clay','Clay bar decontamination','إزالة الشوائب بالصلصال',30),
('headlights','Headlight restoration','تجديد المصابيح الأمامية',30),
('pet-hair','Pet hair removal','إزالة شعر الحيوانات الأليفة',20),
('odour','Odour treatment','معالجة الروائح',20),
('leather','Leather conditioning','ترطيب الجلد',20),
('seat-shampoo','Seat and carpet shampoo','غسيل المقاعد والسجاد بالشامبو',40),
('ceramic-spray','Ceramic spray top-up','رذاذ سيراميك إضافي',20)
on conflict (id) do update set name_en=excluded.name_en,name_ar=excluded.name_ar,minutes=excluded.minutes,active=true;

insert into public.addon_prices(addon_id,size,fils)
select addon,size::public.vehicle_size,price from (values
('wax','sedan',2000),('wax','suv',2500),('wax','large_suv',3000),('wax','bike',1500),
('tyre-shine','sedan',1000),('tyre-shine','suv',1000),('tyre-shine','large_suv',1500),('tyre-shine','bike',500),
('rims','sedan',3000),('rims','suv',3500),('rims','large_suv',4000),('rims','bike',2000),
('glass','sedan',4000),('glass','suv',4500),('glass','large_suv',5000),
('engine','sedan',5000),('engine','suv',5500),('engine','large_suv',6000),('engine','bike',3000),
('clay','sedan',6000),('clay','suv',7000),('clay','large_suv',8000),
('headlights','sedan',8000),('headlights','suv',8000),('headlights','large_suv',9000),('headlights','bike',4000),
('pet-hair','sedan',4000),('pet-hair','suv',5000),('pet-hair','large_suv',6000),
('odour','sedan',5000),('odour','suv',5500),('odour','large_suv',6000),
('leather','sedan',6000),('leather','suv',7000),('leather','large_suv',8000),
('seat-shampoo','sedan',9000),('seat-shampoo','suv',11000),('seat-shampoo','large_suv',13000),
('ceramic-spray','sedan',7000),('ceramic-spray','suv',8000),('ceramic-spray','large_suv',9000),('ceramic-spray','bike',4000)
) v(addon,size,price)
on conflict (addon_id,size) do update set fils=excluded.fils;

-- Service windows: 08:00, 12:00 and 16:00 Dubai time, 4 hours each (long enough
-- for the longest package with add-ons), 3 teams per window, for the next 21 days.
insert into public.slots(zone_id,starts_at,ends_at,capacity)
select 'sample-dubai', t, t + interval '4 hours', 3 from (
  select ((((now() at time zone 'Asia/Dubai')::date + d) + h) at time zone 'Asia/Dubai') as t
  from generate_series(0,21) d, unnest(array[time '08:00',time '12:00',time '16:00']) h
) w
where t > now()
on conflict (zone_id,starts_at) do nothing;

commit;

-- Check: packages, add-ons and open windows.
select (select count(*) from public.services where active) as packages,
       (select count(*) from public.addons where active) as addons,
       (select count(*) from public.slots where starts_at > now()) as open_windows;
