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
} finally {
  await db.close();
}
