import { PGlite } from "@electric-sql/pglite";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
const db = new PGlite();
try {
  await db.exec(`create schema auth;
 create role anon; create role authenticated;
 create table auth.users(id uuid primary key,email text,aud text,role text,created_at timestamptz,updated_at timestamptz);
 create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
 grant usage on schema auth to authenticated,anon;`);
  for (const file of [
    "supabase/migrations/20261212000100_core.sql",
    "supabase/migrations/20261212000200_booking.sql",
    "supabase/migrations/20261212000300_schedule.sql",
    "supabase/migrations/20261212000400_catalogue.sql",
    "supabase/migrations/20261213000500_console.sql",
    "supabase/migrations/20261213000600_customer_changes.sql",
    "supabase/migrations/20261213000700_change_before_start.sql",
    "supabase/seed.sql",
    "supabase/seed.sql",
  ])
    await db.exec(await readFile(file, "utf8"));
  await db.exec("set role anon");
  const check = async (sql, label) => {
    const result = await db.query("select (" + sql + ") as ok");
    assert.equal(result.rows[0].ok, true, label);
    console.log("PASS", label);
  };
  await check(
    "(select count(*) from public.services)=3",
    "guest sees sample catalog",
  );
  await check(
    "(select (total_fils,net_fils,vat_fils,minutes)=(3500,3333,167,30) from public.price_quote('basic','sedan'))",
    "sedan quote includes rounded VAT",
  );
  await check(
    "(select total_fils=6500 and minutes=45 from public.price_quote('basic','suv',array['wax']))",
    "addon and size change total",
  );
  await check(
    "not exists(select from public.price_quote('basic','sedan',array['missing']))",
    "unknown addon rejected",
  );
  await check(
    "not exists(select from public.price_quote('basic','sedan',array['wax','wax']))",
    "duplicates rejected",
  );
  await check(
    "not exists(select from public.price_quote('interior','bike'))",
    "unsupported size rejected",
  );
  await check(
    "exists(select from public.slot_availability('marina',(now() at time zone 'Asia/Dubai')::date+1,'premium','sedan') where remaining=2)",
    "available slot uses Dubai day",
  );
  await check(
    "not exists(select from public.slot_availability('missing',(now() at time zone 'Asia/Dubai')::date+1,'basic','sedan'))",
    "unknown community has no slots",
  );
  await db.exec(
    "reset role; set role authenticated; set request.jwt.claim.sub='00000000-0000-4000-a000-000000000001'; insert into public.vehicles(make,model,plate,size) values('Test','Car','T1','sedan'); insert into public.addresses(community_id,building,bay) values('marina','Test','A1');",
  );
  assert.equal(
    (await db.query("select * from public.profiles")).rows.length,
    1,
  );
  assert.equal(
    (await db.query("update public.service_prices set fils=1 returning *")).rows
      .length,
    0,
  );
  await assert.rejects(db.exec("update public.roles set role='admin'"), {
    code: "42501",
  });
  const book = (key, total = 3500) =>
    `select id from public.book_cash('${key}',(select id from public.vehicles limit 1),(select id from public.addresses limit 1),'basic','{}',(select id from public.slots order by starts_at limit 1),${total})`;
  await assert.rejects(db.query(book("changed", 100)), /Price changed/);
  const first = await db.query(book("first"));
  assert.deepEqual((await db.query(book("first"))).rows, first.rows);
  await check(
    "(select reserved=1 from public.slots order by starts_at limit 1)",
    "retry reserves exactly once",
  );
  await db.query(book("second"));
  await assert.rejects(db.query(book("third")), /Slot unavailable/);
  assert.deepEqual((await db.query(book("first"))).rows, first.rows);
  await db.exec(
    "set request.jwt.claim.sub='00000000-0000-4000-a000-000000000002'",
  );
  await check(
    "not exists(select from public.bookings)",
    "booking history is private",
  );
  for (const table of ["vehicles", "addresses"])
    assert.equal(
      (await db.query("select * from public." + table)).rows.length,
      0,
    );
  console.log("PASS private ownership and role restrictions");
  await db.exec(
    "set request.jwt.claim.sub='00000000-0000-4000-a000-000000000003'; update public.slots set reserved=capacity;",
  );
  await check(
    "not exists(select from public.slot_availability('marina',(now() at time zone 'Asia/Dubai')::date+1,'basic','sedan'))",
    "full slots excluded",
  );

  // ---- Opening hours and live availability ----
  await db.exec("reset role");
  const dubaiToday = (
    await db.query("select (now() at time zone 'Asia/Dubai')::date::text as d")
  ).rows[0].d;
  const pick = async (dow) =>
    (
      await db.query(
        `select d::date::text as d from generate_series('${dubaiToday}'::date+2,'${dubaiToday}'::date+9,'1 day') d where extract(dow from d)=${dow} limit 1`,
      )
    ).rows[0].d;
  const saturday = await pick(6);
  const friday = await pick(5);
  const times = async (day, service = "basic", user = null) => {
    if (user)
      await db.exec(
        `set role authenticated; set request.jwt.claim.sub='${user}'`,
      );
    else await db.exec("reset role; set role anon");
    const rows = (
      await db.query(
        `select to_char(starts_at at time zone 'Asia/Dubai','HH24:MI') as t, available from public.day_times('marina','${day}','${service}','sedan')`,
      )
    ).rows;
    await db.exec("reset role");
    return rows;
  };
  let sat = await times(saturday);
  assert.equal(sat.length, 28);
  assert.equal(sat[0].t, "08:00");
  assert.equal(sat.at(-1).t, "21:30");
  assert.ok(sat.every((r) => r.available));
  console.log("PASS Saturday runs 08:00 to 22:00 in 30-minute steps");
  const premium = await times(saturday, "premium");
  assert.equal(premium.at(-1).t, "20:30");
  console.log("PASS long washes must finish by 22:00");
  assert.equal((await times(friday)).length, 0);
  await db.exec("set role anon");
  await check(
    `(select not open and free=0 from public.calendar_days('marina','${friday}',1,'basic','sedan'))`,
    "Friday is closed",
  );
  await check(
    `(select open and free=28 from public.calendar_days('marina','${saturday}',1,'basic','sedan'))`,
    "calendar counts free times",
  );
  await check(
    `(select count(*)=14 from public.calendar_days('marina','${dubaiToday}',14,'basic','sedan'))`,
    "calendar returns one row per day",
  );
  await assert.rejects(
    db.query(`select public.book_at('x',null,null,'basic','{}',now(),3500)`),
    { code: "42501" },
  );
  console.log("PASS guests cannot book");
  await db.exec("reset role");

  const userA = "00000000-0000-4000-a000-0000000000a1";
  const userB = "00000000-0000-4000-a000-0000000000b2";
  const setup = (u, plate) =>
    db.exec(
      `set role authenticated; set request.jwt.claim.sub='${u}'; insert into public.vehicles(make,model,plate,size) values('Test','Car','${plate}','sedan'); insert into public.addresses(community_id,building,bay) values('marina','Tower','${plate}'); reset role;`,
    );
  await db.exec(
    `insert into auth.users(id,email,aud,role,created_at,updated_at) values('${userA}','a@example.invalid','authenticated','authenticated',now(),now()),('${userB}','b@example.invalid','authenticated','authenticated',now(),now())`,
  );
  await setup(userA, "A1");
  await setup(userB, "B2");
  const at = (time) =>
    `(('${saturday}'::date + time '${time}')::timestamp at time zone 'Asia/Dubai')`;
  const bookAt = async (u, key, time) => {
    await db.exec(`set role authenticated; set request.jwt.claim.sub='${u}'`);
    try {
      return await db.query(
        `select id from public.book_at('${key}',(select id from public.vehicles limit 1),(select id from public.addresses limit 1),'basic','{}',${at(time)},3500)`,
      );
    } finally {
      await db.exec("reset role");
    }
  };
  const a1 = await bookAt(userA, "sat-10", "10:00");
  assert.deepEqual((await bookAt(userA, "sat-10", "10:00")).rows, a1.rows);
  console.log("PASS retrying a booking does not double-book");
  sat = await times(saturday);
  const state = Object.fromEntries(sat.map((r) => [r.t, r.available]));
  assert.equal(state["09:00"], true);
  assert.equal(state["09:30"], false);
  assert.equal(state["10:00"], false);
  assert.equal(state["10:30"], false);
  assert.equal(state["11:00"], true);
  console.log("PASS a booking blocks its time plus travel, nothing more");
  await assert.rejects(bookAt(userB, "b-10", "10:00"), /just booked/);
  await assert.rejects(bookAt(userB, "b-1030", "10:30"), /just booked/);
  await bookAt(userB, "b-11", "11:00");
  console.log("PASS a second customer cannot take a booked time");
  await assert.rejects(
    (async () => {
      await db.exec(
        `set role authenticated; set request.jwt.claim.sub='${userB}'`,
      );
      try {
        await db.query(
          `select public.book_at('fri',(select id from public.vehicles limit 1),(select id from public.addresses limit 1),'basic','{}',(('${friday}'::date + time '10:00')::timestamp at time zone 'Asia/Dubai'),3500)`,
        );
      } finally {
        await db.exec("reset role");
      }
    })(),
    /just booked/,
  );
  await assert.rejects(bookAt(userB, "b-0745", "07:30"), /just booked/);
  await assert.rejects(bookAt(userB, "b-1015", "10:15"), /just booked/);
  console.log("PASS Fridays, early hours and off-grid times are refused");
  await db.exec(`set role authenticated; set request.jwt.claim.sub='${userB}'`);
  await check(
    "(select count(*)=1 from public.bookings)",
    "customers still see only their own bookings",
  );
  await db.exec("reset role");
  await db.exec("update public.zones set teams=2");
  sat = await times(saturday);
  assert.equal(sat.find((r) => r.t === "10:00").available, true);
  console.log("PASS a second team frees the time again");
  await db.exec(`insert into public.closed_days(day) values('${saturday}')`);
  assert.equal((await times(saturday)).length, 0);
  console.log("PASS holidays close the day");
  await check(
    "not exists(select from public.bookings where zone_id is null or ends_at is null)",
    "every booking has a zone and end time",
  );

  // ---- Launch catalogue ----
  await db.exec("reset role");
  for (let i = 0; i < 2; i++)
    await db.exec(
      await readFile("supabase/sample/baywash-catalogue.sql", "utf8"),
    );
  await db.exec("set role anon");
  await check(
    "(select count(*)=3 from public.services where active) and (select count(*)=6 from public.addons where active)",
    "catalogue loads twice: 3 packages, 6 add-ons",
  );
  await check(
    "(select array_agg(id order by sort)=array['exterior','cabin','wash-protect'] from public.services where active)",
    "packages in display order",
  );
  await check(
    "(select (total_fils,net_fils,vat_fils,minutes)=(6900,6571,329,35) from public.price_quote('exterior','sedan'))",
    "Signature Exterior sedan AED 69 incl. VAT",
  );
  await check(
    "(select (total_fils,minutes)=(28800,125) from public.price_quote('wash-protect','sedan',array['leather']))",
    "Wash & Protect plus leather",
  );
  await check(
    "not exists(select from public.price_quote('wash-protect','sedan',array['wax']))",
    "included wax can't be charged again",
  );
  await check(
    "(select total_fils=21800 from public.price_quote('exterior','suv',array['wax','tyre-finish','glass-repel']))",
    "exterior SUV with three add-ons",
  );
  await check(
    "(select total_fils=7400 from public.price_quote('exterior','bike',array['wax']))",
    "motorbike exterior with wax",
  );
  await check(
    "not exists(select from public.price_quote('cabin','bike')) and not exists(select from public.price_quote('exterior','bike',array['leather']))",
    "cabin services not offered for motorbikes",
  );
  await check(
    "not exists(select from public.price_quote('basic','sedan'))",
    "old packages switched off",
  );
  await check(
    "(select array_agg(addon_id order by addon_id)=array['tyre-finish','wax'] from public.service_included_addons where service_id='wash-protect')",
    "Wash & Protect includes wax and tyre finish",
  );

  // ---- Console: staff powers and safety ----
  await db.exec("reset role");
  for (let i = 0; i < 2; i++)
    await db.exec(await readFile("supabase/sample/dubai-teams.sql", "utf8"));
  const owner = "00000000-0000-4000-a000-0000000000f1";
  const manager = "00000000-0000-4000-a000-0000000000f2";
  await db.exec(
    `insert into auth.users(id,email,aud,role,created_at,updated_at) values('${owner}','owner@example.invalid','authenticated','authenticated',now(),now()),('${manager}','manager@example.invalid','authenticated','authenticated',now(),now());
     update public.roles set role='admin' where user_id='${owner}';`,
  );
  const as = async (u, sql) => {
    await db.exec(
      u
        ? `set role authenticated; set request.jwt.claim.sub='${u}'`
        : "set role anon",
    );
    try {
      return (await db.query(sql)).rows;
    } finally {
      await db.exec("reset role");
    }
  };
  await check(
    "(select array_agg(teams order by id) from public.zones where id in ('central','dubailand','marina-jbr','silicon-oasis'))=array[1,2,2,1]",
    "region capacity follows its active teams",
  );
  await assert.rejects(
    as(userA, "select * from public.staff_bookings('2020-01-01','2100-01-01')"),
    { code: "42501" },
  );
  await assert.rejects(
    as(null, "select * from public.staff_bookings('2020-01-01','2100-01-01')"),
    { code: "42501" },
  );
  await assert.rejects(
    as(
      userA,
      "select public.owner_set_role('manager@example.invalid','admin')",
    ),
    { code: "42501" },
  );
  console.log("PASS customers and guests cannot open the console");
  await as(
    userA,
    "update public.services set name_en='Hacked' where id='exterior'",
  );
  await as(
    userA,
    "update public.app_content set value='{\"x\":1}' where key='landing'",
  );
  await check(
    "(select name_en='Signature Exterior' from public.services where id='exterior') and (select value='{}'::jsonb from public.app_content where key='landing')",
    "customers cannot change prices, packages or content",
  );
  await assert.rejects(
    as(
      manager,
      "select public.owner_set_role('manager@example.invalid','admin')",
    ),
    { code: "42501" },
  );
  assert.equal(
    (
      await as(
        owner,
        "select public.owner_set_role('MANAGER@example.invalid','manager') as r",
      )
    )[0].r,
    "manager",
  );
  await assert.rejects(
    as(
      owner,
      "select public.owner_set_role('owner@example.invalid','manager')",
    ),
    /own owner access/,
  );
  console.log(
    "PASS only an owner makes managers, and can't lock themselves out",
  );

  await as(
    manager,
    "update public.service_prices set fils=7500 where service_id='exterior' and size='sedan'",
  );
  await as(
    manager,
    `update public.app_content set value='{"headline_en":"Dubai shines"}' where key='landing'`,
  );
  await check(
    "(select fils=7500 from public.service_prices where service_id='exterior' and size='sedan') and (select value->>'headline_en'='Dubai shines' from public.app_content where key='landing')",
    "managers change prices and landing text live",
  );
  await check(
    "(select count(*)>=2 from public.audit_log where area in ('service_prices','app_content') and actor='" +
      manager +
      "')",
    "every manager change is in the audit log",
  );
  assert.equal(
    (
      await as(
        null,
        "select value->>'headline_en' as h from public.app_content where key='landing'",
      )
    )[0].h,
    "Dubai shines",
  );
  console.log("PASS guests see the new landing text");

  const rows = await as(
    manager,
    "select id, customer_email, team_id, zone_id, status from public.staff_bookings('2020-01-01','2100-01-01') order by starts_at",
  );
  assert.ok(rows.length >= 3);
  assert.ok(rows.every((r) => r.customer_email && r.zone_id));
  console.log("PASS staff see every booking with customer and region");
  const target = rows.find(
    (r) => r.zone_id === "marina-jbr" && r.status === "confirmed",
  );
  assert.ok(target, "a marina booking to work on");
  await assert.rejects(
    as(
      manager,
      `select public.staff_update_booking('${target.id}', team => 'no-such-team')`,
    ),
    /not active/,
  );
  await as(
    manager,
    `select public.staff_update_booking('${target.id}', team => 'marina-a')`,
  );
  await check(
    `(select team_id='marina-a' and status='assigned' from public.bookings where id='${target.id}')`,
    "assigning a team marks the booking assigned",
  );
  const sunday = await pick(0);
  await assert.rejects(
    as(
      manager,
      `select public.staff_update_booking('${target.id}', start_time => (('${sunday}'::date + time '07:00')::timestamp at time zone 'Asia/Dubai'))`,
    ),
    /not available/,
  );
  await as(
    manager,
    `select public.staff_update_booking('${target.id}', start_time => (('${sunday}'::date + time '12:00')::timestamp at time zone 'Asia/Dubai'), note => 'Gate code 4411')`,
  );
  await check(
    `(select to_char(starts_at at time zone 'Asia/Dubai','HH24:MI')='12:00' and staff_note='Gate code 4411' and ends_at=starts_at+minutes*interval '1 minute' from public.bookings where id='${target.id}')`,
    "rescheduling checks opening hours and moves the whole job",
  );
  await as(
    manager,
    `select public.staff_update_booking('${target.id}', new_status => 'completed')`,
  );
  await check(
    `(select count(*)=3 from public.booking_events where booking_id='${target.id}')`,
    "each booking change is recorded",
  );
  await assert.rejects(
    as(
      manager,
      `select public.staff_update_booking('${target.id}', new_status => 'teleported')`,
    ),
  );
  await as(
    manager,
    `select public.staff_update_booking('${target.id}', archive => true, reason => 'Test cleanup')`,
  );
  assert.ok(
    !(
      await as(
        manager,
        "select id from public.staff_bookings('2020-01-01','2100-01-01')",
      )
    ).some((r) => r.id === target.id),
  );
  assert.ok(
    (
      await as(
        manager,
        "select id from public.staff_bookings('2020-01-01','2100-01-01', true)",
      )
    ).some((r) => r.id === target.id),
  );
  console.log("PASS archived bookings hide but are never deleted");

  const report = (
    await as(
      manager,
      "select public.staff_report('2020-01-01','2030-12-31') as r",
    )
  )[0].r;
  assert.ok(report.totals.bookings >= 1 && report.totals.gross > 0);
  assert.equal(report.totals.gross, report.totals.net + report.totals.vat);
  assert.ok(Array.isArray(report.by_team) && Array.isArray(report.daily));
  console.log("PASS reports add up: gross = net + VAT");
  assert.ok(
    (await as(manager, "select * from public.staff_customers()")).length >= 4,
  );
  assert.ok(
    (await as(manager, "select * from public.staff_audit(50)")).length >= 3,
  );
  assert.equal(
    (await as(owner, "select role from public.staff_me()"))[0].role,
    "admin",
  );
  console.log("PASS customers, audit log and staff profile load");
  // Every kind of edit the console makes works for a manager.
  for (const sql of [
    "insert into public.services(id,name_en,name_ar,includes_en,includes_ar,minutes,active,sort) values('test-pkg','Test','Test','{}','{}',45,false,99)",
    "insert into public.service_prices(service_id,size,fils) values('test-pkg','sedan',5000) on conflict(service_id,size) do update set fils=excluded.fils",
    "delete from public.service_prices where service_id='test-pkg' and size='sedan'",
    "insert into public.service_included_addons(service_id,addon_id) values('test-pkg','wax')",
    "delete from public.service_included_addons where service_id='test-pkg'",
    "insert into public.addons(id,name_en,name_ar,minutes,active,sort) values('test-addon','T','T',10,false,99)",
    "insert into public.addon_prices(addon_id,size,fils) values('test-addon','suv',1000) on conflict(addon_id,size) do update set fils=excluded.fils",
    "update public.communities set name_en=name_en",
    "insert into public.teams(id,name,zone_id,sort) values('test-team','Team Test','central',99)",
    "update public.teams set active=false where id='test-team'",
    "insert into public.opening_hours(weekday,opens,closes) values(5,'14:00','22:00') on conflict(weekday) do update set opens=excluded.opens",
    "delete from public.opening_hours where weekday=5",
    "insert into public.closed_days(day,reason_en) values('2031-12-02','National Day') on conflict(day) do update set reason_en=excluded.reason_en",
    "delete from public.closed_days where day='2031-12-02'",
    "update public.app_config set lead_minutes=lead_minutes where id",
    "insert into public.app_content(key,value) values('landing','{\"headline_en\":\"Hi\"}') on conflict(key) do update set value=excluded.value",
    "select * from public.teams",
    "select * from public.opening_hours",
    "select * from public.closed_days",
    "select * from public.app_config",
  ])
    await as(manager, sql);
  await check(
    "(select teams from public.zones where id='central')=1 and not exists(select 1 from public.opening_hours where weekday=5)",
    "managers can edit packages, prices, add-ons, teams, hours, holidays and content",
  );
  await db.exec(
    "delete from public.teams where id='test-team'; delete from public.addon_prices where addon_id='test-addon'; delete from public.addons where id='test-addon'; delete from public.services where id='test-pkg';",
  );
  // Someone with only the console link (no staff account) can change nothing.
  for (const sql of [
    "delete from public.bookings",
    "delete from public.services",
    "update public.service_prices set fils=1",
    "update public.app_content set value='{}'",
    "delete from public.teams",
  ]) {
    await as(null, sql).then(
      (r) => assert.equal(r.length, 0),
      (e) => assert.equal(e.code, "42501"),
    );
    await as(userA, sql).then(
      (r) => assert.equal(r.length, 0),
      (e) => assert.equal(e.code, "42501"),
    );
  }
  await check(
    "(select count(*) from public.services where active)=3 and (select count(*) from public.teams)=6 and (select min(fils) from public.service_prices)>1",
    "guests and customers with the link cannot change or delete anything",
  );
  // Staff cannot hard-delete bookings or wipe the change history.
  const before = (await db.query("select count(*)::int n from public.bookings"))
    .rows[0].n;
  await as(manager, "delete from public.bookings").then(
    () => undefined,
    (e) => assert.equal(e.code, "42501"),
  );
  await as(manager, "delete from public.audit_log").then(
    () => undefined,
    (e) => assert.equal(e.code, "42501"),
  );
  await check(
    `(select count(*) from public.bookings)=${before} and (select count(*) from public.audit_log)>=3`,
    "bookings and the change history can never be deleted, even by staff",
  );

  // ---- Customers change or cancel within the allowed window ----
  const newBooking = async () =>
    (
      await db.query(
        `insert into public.bookings(owner_id,request_id,vehicle_id,address_id,service_id,extras,starts_at,total_fils,net_fils,vat_fils,minutes,team_id,status)
         select '${userA}','chg-'||gen_random_uuid(),(select id from public.vehicles where owner_id='${userA}' limit 1),(select id from public.addresses where owner_id='${userA}' limit 1),'exterior','{}',date_trunc('hour',now())+interval '5 days',6900,6571,329,35,(select id from public.teams limit 1),'assigned' returning id`,
      )
    ).rows[0].id;
  const c1 = await newBooking();
  await check(
    `(select changeable_until=starts_at-interval '60 minutes' from public.bookings where id='${c1}')`,
    "customers can change or cancel until 1 hour before the wash",
  );
  await assert.rejects(as(userB, `select public.cancel_my_booking('${c1}')`), {
    code: "42501",
  });
  await assert.rejects(as(null, `select public.cancel_my_booking('${c1}')`), {
    code: "42501",
  });
  await assert.rejects(
    as(userB, `select * from public.my_day_times('${c1}', current_date + 3)`),
    { code: "42501" },
  );
  console.log("PASS only the booking's owner can cancel or move it");
  await as(userA, `select public.cancel_my_booking('${c1}')`);
  await check(
    `(select status='cancelled' from public.bookings where id='${c1}') and exists(select 1 from public.booking_events where booking_id='${c1}' and kind='customer_cancelled')`,
    "a customer cancels before the deadline and it is recorded",
  );
  const c2 = await newBooking();
  let freeTime = null;
  for (let d = 2; d < 10 && !freeTime; d++) {
    const free = await as(
      userA,
      `select starts_at from public.my_day_times('${c2}', (now() at time zone 'Asia/Dubai')::date + ${d}) where available limit 1`,
    );
    if (free.length) freeTime = free[0].starts_at.toISOString();
  }
  assert.ok(freeTime, "a free time to move to");
  await as(userA, `select public.move_my_booking('${c2}', '${freeTime}')`);
  await check(
    `(select starts_at='${freeTime}'::timestamptz and ends_at=starts_at+interval '35 minutes' and changeable_until=starts_at-interval '60 minutes' and team_id is null and status='confirmed' from public.bookings where id='${c2}')`,
    "a customer moves the time; the team is released for a manager to reassign",
  );
  await assert.rejects(
    as(
      userA,
      `select public.move_my_booking('${c2}', date_trunc('hour', now()) + interval '5 days 3 minutes')`,
    ),
    /just booked/,
  );
  console.log("PASS moving only to a real free time");
  await db.exec(
    `update public.bookings set changeable_until=now()-interval '1 minute' where id='${c2}'`,
  );
  await assert.rejects(
    as(userA, `select public.cancel_my_booking('${c2}')`),
    /has passed/,
  );
  await assert.rejects(
    as(userA, `select public.move_my_booking('${c2}', '${freeTime}')`),
    /has passed/,
  );
  console.log("PASS after the deadline the booking can no longer be changed");
  const soon = (
    await db.query(
      `insert into public.bookings(owner_id,request_id,vehicle_id,address_id,service_id,extras,starts_at,total_fils,net_fils,vat_fils,minutes)
       select '${userA}','soon',(select id from public.vehicles where owner_id='${userA}' limit 1),(select id from public.addresses where owner_id='${userA}' limit 1),'exterior','{}',now()+interval '45 minutes',6900,6571,329,35 returning id`,
    )
  ).rows[0].id;
  await assert.rejects(
    as(userA, `select public.cancel_my_booking('${soon}')`),
    /has passed/,
  );
  console.log("PASS a wash starting in under 1 hour cannot be cancelled");
  await as(manager, "update public.app_config set change_minutes=30 where id");
  await check(
    `(select changeable_until=starts_at-interval '30 minutes' from public.bookings where id='${soon}')`,
    "managers change the hour and every booking follows it",
  );
  await as(manager, "update public.app_config set change_minutes=60 where id");
  const c3 = await newBooking();
  await db.exec(
    `update public.bookings set status='on_the_way' where id='${c3}'`,
  );
  await assert.rejects(
    as(userA, `select public.cancel_my_booking('${c3}')`),
    /no longer/,
  );
  console.log("PASS a job already on the way cannot be cancelled");
} finally {
  await db.close();
}
