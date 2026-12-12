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
} finally {
  await db.close();
}
