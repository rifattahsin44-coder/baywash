-- BayWash launch catalogue: 3 packages and 6 add-ons.
-- Prices are in fils (AED x 100) and include 5% VAT.
-- Safe to run more than once. Older services and add-ons are switched off,
-- not deleted, so past bookings keep their history.
begin;

insert into public.services (id, name_en, name_ar, tagline_en, tagline_ar, includes_en, includes_ar, minutes, popular, sort, active) values
('exterior', 'Signature Exterior', 'الغسيل الخارجي المميّز',
 'An everyday wash for Dubai dust and road grime',
 'غسيل يومي لغبار دبي وأوساخ الطريق',
 array['Exterior hand wash and microfibre dry', 'Exterior glass and mirrors cleaned', 'Wheel faces and tyres cleaned', 'Finish checked before handover'],
 array['غسيل خارجي يدوي وتجفيف بالمايكروفايبر', 'تنظيف الزجاج الخارجي والمرايا', 'تنظيف واجهات الجنوط والإطارات', 'فحص النتيجة قبل التسليم'],
 35, false, 10, true),
('cabin', 'Cabin Refresh', 'تجديد المقصورة',
 'For sand, crumbs and everyday dust inside the car',
 'للرمل والفتات والغبار اليومي داخل السيارة',
 array['Seats, carpets, mats and boot vacuumed', 'Dashboard, centre console and door panels wiped', 'Interior glass cleaned', 'Cupholders and storage wiped'],
 array['شفط المقاعد والسجاد والدواسات والصندوق', 'مسح لوحة القيادة والكونسول وبطانات الأبواب', 'تنظيف الزجاج الداخلي', 'مسح حاملات الأكواب وأماكن التخزين'],
 40, false, 20, true),
('wash-protect', 'Signature Wash & Protect', 'الغسيل الشامل والحماية',
 'The full inside-and-out wash, finished with protection',
 'غسيل شامل من الداخل والخارج مع طبقة حماية',
 array['Everything in Signature Exterior and Cabin Refresh', 'Hand-applied protective wax', 'Satin tyre finish', 'Exterior and cabin checked before handover'],
 array['كل ما في الغسيل الخارجي المميّز وتجديد المقصورة', 'شمع حماية يُطبّق يدوياً', 'لمعة إطارات ساتان', 'فحص الخارج والمقصورة قبل التسليم'],
 95, true, 30, true)
on conflict (id) do update set
  name_en = excluded.name_en, name_ar = excluded.name_ar,
  tagline_en = excluded.tagline_en, tagline_ar = excluded.tagline_ar,
  includes_en = excluded.includes_en, includes_ar = excluded.includes_ar,
  minutes = excluded.minutes, popular = excluded.popular,
  sort = excluded.sort, active = true;

insert into public.service_prices (service_id, size, fils) values
('exterior', 'sedan', 6900), ('exterior', 'suv', 8500), ('exterior', 'large_suv', 9900), ('exterior', 'bike', 4500),
('cabin', 'sedan', 7900), ('cabin', 'suv', 9500), ('cabin', 'large_suv', 11500),
('wash-protect', 'sedan', 15900), ('wash-protect', 'suv', 18900), ('wash-protect', 'large_suv', 21900)
on conflict (service_id, size) do update set fils = excluded.fils;
-- Cabin and Wash & Protect are not offered for motorbikes.
delete from public.service_prices where service_id in ('cabin', 'wash-protect') and size = 'bike';

insert into public.addons (id, name_en, name_ar, description_en, description_ar, unit_en, unit_ar, minutes, sort, active) values
('wax', 'Protective Wax', 'شمع الحماية',
 'Hand-applied wax for deep gloss and a protective layer',
 'شمع يُطبّق يدوياً للمعان عميق وطبقة حماية', '', '', 20, 10, true),
('tyre-finish', 'Satin Tyre Finish', 'لمعة إطارات ساتان',
 'A clean, low-gloss dressing on tyre sidewalls',
 'لمسة نهائية هادئة اللمعان على جوانب الإطارات', '', '', 5, 20, true),
('pet-hair', 'Pet Hair Removal', 'إزالة شعر الحيوانات',
 'Targeted removal from seats and carpets. Heavy buildup is quoted on site.',
 'إزالة مركّزة من المقاعد والسجاد. الكميات الكبيرة تُسعّر في الموقع.', '', '', 25, 30, true),
('stain', 'Spot Stain Treatment', 'معالجة البقع',
 'One marked area on fabric seats or carpet. Results depend on the stain.',
 'منطقة واحدة على المقاعد القماشية أو السجاد. النتيجة تعتمد على نوع البقعة.',
 'per area', 'لكل منطقة', 15, 40, true),
('leather', 'Leather Clean & Condition', 'تنظيف وترطيب الجلد',
 'Gentle pH-balanced clean and conditioner for leather seats',
 'تنظيف لطيف متوازن الحموضة وترطيب للمقاعد الجلدية', '', '', 30, 50, true),
('glass-repel', 'Glass Rain Repellent', 'طارد المطر للزجاج',
 'Water-repellent coating so rain and dust wash away easily',
 'طبقة طاردة للماء ليسهل زوال المطر والغبار',
 'windscreen and front side windows', 'الزجاج الأمامي والنوافذ الأمامية', 15, 60, true)
on conflict (id) do update set
  name_en = excluded.name_en, name_ar = excluded.name_ar,
  description_en = excluded.description_en, description_ar = excluded.description_ar,
  unit_en = excluded.unit_en, unit_ar = excluded.unit_ar,
  minutes = excluded.minutes, sort = excluded.sort, active = true;

insert into public.addon_prices (addon_id, size, fils) values
('wax', 'sedan', 3900), ('wax', 'suv', 4900), ('wax', 'large_suv', 5900), ('wax', 'bike', 2900),
('tyre-finish', 'sedan', 1500), ('tyre-finish', 'suv', 1500), ('tyre-finish', 'large_suv', 2000), ('tyre-finish', 'bike', 1000),
('pet-hair', 'sedan', 7900), ('pet-hair', 'suv', 8900), ('pet-hair', 'large_suv', 9900),
('stain', 'sedan', 4900), ('stain', 'suv', 4900), ('stain', 'large_suv', 4900),
('leather', 'sedan', 12900), ('leather', 'suv', 14900), ('leather', 'large_suv', 16900),
('glass-repel', 'sedan', 5900), ('glass-repel', 'suv', 6900), ('glass-repel', 'large_suv', 7900)
on conflict (addon_id, size) do update set fils = excluded.fils;
-- Cabin add-ons don't apply to motorbikes.
delete from public.addon_prices where addon_id in ('pet-hair', 'stain', 'leather', 'glass-repel') and size = 'bike';

-- Wash & Protect already includes the wax and the tyre finish.
delete from public.service_included_addons where service_id in ('exterior', 'cabin', 'wash-protect');
insert into public.service_included_addons (service_id, addon_id) values
('wash-protect', 'wax'), ('wash-protect', 'tyre-finish');

-- Switch off the old sample catalogue.
update public.services set active = false
  where id not in ('exterior', 'cabin', 'wash-protect');
update public.addons set active = false
  where id not in ('wax', 'tyre-finish', 'pet-hair', 'stain', 'leather', 'glass-repel');
commit;

-- Check: expect 3 packages and 6 add-ons.
select (select count(*) from public.services where active) as packages,
       (select count(*) from public.addons where active) as addons;
