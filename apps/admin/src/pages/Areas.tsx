import { useEffect, useState } from "react";
import { db, rows } from "../supabase";
import { dayLabel, dubaiDay } from "../format";
import { Confirm, Icon, Skeleton, Switch, useSaver } from "../ui";

type Zone = {
  id: string;
  name_en: string;
  name_ar: string;
  active: boolean;
  teams: number;
};
type Community = {
  id: string;
  zone_id: string;
  name_en: string;
  name_ar: string;
};
type Team = {
  id: string;
  name: string;
  zone_id: string;
  active: boolean;
  sort: number;
};
type Hours = { weekday: number; opens: string; closes: string };
type Closed = { day: string; reason_en: string | null };
type Config = {
  slot_minutes: number;
  travel_minutes: number;
  lead_minutes: number;
  booking_days: number;
  change_minutes: number;
  vat_bps: number;
};
type Data = {
  zones: Zone[];
  communities: Community[];
  teams: Team[];
  hours: Hours[];
  closed: Closed[];
  config: Config;
};

// Dubai week order: Saturday first. Postgres weekday numbers: 0 = Sunday.
const week = [6, 0, 1, 2, 3, 4, 5];
const dayName = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
];
const slug = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 40) || "team";

/** Regions, communities, teams, opening hours, holidays and booking rules. */
export function Areas() {
  const [data, setData] = useState<Data | null>(null);
  const [tick, setTick] = useState(0);
  const reload = () => setTick((n) => n + 1);
  useEffect(() => {
    let active = true;
    Promise.all([
      db.from("zones").select("*").order("name_en"),
      db.from("communities").select("*").order("name_en"),
      db.from("teams").select("*").order("sort"),
      db.from("opening_hours").select("*"),
      db.from("closed_days").select("*").order("day"),
      db.from("app_config").select("*").limit(1).single(),
    ])
      .then(([z, c, t, h, cd, cfg]) => {
        if (!active) return;
        setData({
          zones: rows(z) as Zone[],
          communities: rows(c) as Community[],
          teams: rows(t) as Team[],
          hours: rows(h) as Hours[],
          closed: rows(cd) as Closed[],
          config: rows(cfg) as Config,
        });
      })
      .then(undefined, () => undefined);
    return () => {
      active = false;
    };
  }, [tick]);

  if (!data) return <Skeleton n={4} h={120} />;
  return (
    <div className="stack" style={{ gap: 18, maxWidth: 1080 }}>
      <Regions data={data} saved={reload} key={"r" + tick} />
      <Teams data={data} saved={reload} key={"t" + tick} />
      <OpeningHours data={data} saved={reload} key={"h" + tick} />
      <ClosedDays data={data} saved={reload} key={"c" + tick} />
      <Rules data={data} saved={reload} key={"g" + tick} />
    </div>
  );
}

function Regions({ data, saved }: { data: Data; saved: () => void }) {
  const { busy, run } = useSaver();
  const [names, setNames] = useState(
    Object.fromEntries(data.communities.map((c) => [c.id, c])),
  );
  const zones = data.zones.filter(
    (z) => z.active || data.communities.some((c) => c.zone_id === z.id),
  );
  return (
    <div className="card stack">
      <div>
        <h2>Regions and communities</h2>
        <p className="muted small" style={{ margin: "4px 0 0" }}>
          Each region&apos;s booking capacity equals its number of active teams.
          Move a community to another region, or rename it in English and
          Arabic.
        </p>
      </div>
      <div className="table-wrap">
        <table className="data">
          <thead>
            <tr>
              <th>Community</th>
              <th className="hide-mobile">Arabic name</th>
              <th>Region</th>
            </tr>
          </thead>
          <tbody>
            {data.communities.map((c) => {
              const f = names[c.id]!;
              return (
                <tr key={c.id}>
                  <td>
                    <input
                      className="input"
                      value={f.name_en}
                      onChange={(e) =>
                        setNames({
                          ...names,
                          [c.id]: { ...f, name_en: e.target.value },
                        })
                      }
                      aria-label="English name"
                    />
                  </td>
                  <td className="hide-mobile">
                    <input
                      className="input"
                      dir="rtl"
                      value={f.name_ar}
                      onChange={(e) =>
                        setNames({
                          ...names,
                          [c.id]: { ...f, name_ar: e.target.value },
                        })
                      }
                      aria-label="Arabic name"
                    />
                  </td>
                  <td>
                    <select
                      className="input"
                      value={f.zone_id}
                      onChange={(e) =>
                        setNames({
                          ...names,
                          [c.id]: { ...f, zone_id: e.target.value },
                        })
                      }
                      aria-label="Region"
                    >
                      {zones.map((z) => (
                        <option key={z.id} value={z.id}>
                          {z.name_en} ({z.teams} team{z.teams === 1 ? "" : "s"})
                        </option>
                      ))}
                    </select>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <button
        className="btn primary"
        style={{ alignSelf: "flex-start" }}
        disabled={busy}
        onClick={() =>
          void run(async () => {
            for (const c of data.communities) {
              const f = names[c.id]!;
              if (
                f.name_en !== c.name_en ||
                f.name_ar !== c.name_ar ||
                f.zone_id !== c.zone_id
              )
                rows(
                  await db
                    .from("communities")
                    .update({
                      name_en: f.name_en.trim(),
                      name_ar: f.name_ar.trim(),
                      zone_id: f.zone_id,
                    })
                    .eq("id", c.id),
                );
            }
            saved();
          }, "Communities saved — live in the app")
        }
      >
        Save communities
      </button>
    </div>
  );
}

function Teams({ data, saved }: { data: Data; saved: () => void }) {
  const { busy, run } = useSaver();
  const [name, setName] = useState("");
  const [zone, setZone] = useState(data.zones.find((z) => z.active)?.id ?? "");
  const [off, setOff] = useState<Team | null>(null);
  const zoneName = (id: string) =>
    data.zones.find((z) => z.id === id)?.name_en ?? id;
  const set = (t: Team, patch: Partial<Team>, done: string) =>
    run(async () => {
      rows(await db.from("teams").update(patch).eq("id", t.id));
      saved();
    }, done);
  return (
    <div className="card stack">
      <div>
        <h2>Washer teams</h2>
        <p className="muted small" style={{ margin: "4px 0 0" }}>
          Adding or switching off a team changes how many bookings each time
          slot can take in its region, immediately.
        </p>
      </div>
      <div className="table-wrap">
        <table className="data">
          <thead>
            <tr>
              <th>Team</th>
              <th>Region</th>
              <th>Working</th>
            </tr>
          </thead>
          <tbody>
            {data.teams.map((t) => (
              <tr key={t.id}>
                <td>
                  <input
                    className="input"
                    defaultValue={t.name}
                    aria-label="Team name"
                    onBlur={(e) =>
                      e.target.value.trim() !== t.name &&
                      void set(
                        t,
                        { name: e.target.value.trim() },
                        "Team renamed",
                      )
                    }
                  />
                </td>
                <td>
                  <select
                    className="input"
                    value={t.zone_id}
                    disabled={busy}
                    onChange={(e) =>
                      void set(
                        t,
                        { zone_id: e.target.value },
                        "Team moved to " + zoneName(e.target.value),
                      )
                    }
                    aria-label="Region"
                  >
                    {data.zones
                      .filter((z) => z.active)
                      .map((z) => (
                        <option key={z.id} value={z.id}>
                          {z.name_en}
                        </option>
                      ))}
                  </select>
                </td>
                <td>
                  <Switch
                    on={t.active}
                    label={"Team " + t.name + " working"}
                    onChange={(v) =>
                      v
                        ? void set(t, { active: true }, t.name + " is working")
                        : setOff(t)
                    }
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="row wrap">
        <input
          className="input grow"
          style={{ minWidth: 200 }}
          placeholder="New team name, e.g. Team Marina C"
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
        <select
          className="input"
          style={{ width: 200 }}
          value={zone}
          onChange={(e) => setZone(e.target.value)}
          aria-label="Region"
        >
          {data.zones
            .filter((z) => z.active)
            .map((z) => (
              <option key={z.id} value={z.id}>
                {z.name_en}
              </option>
            ))}
        </select>
        <button
          className="btn primary"
          disabled={busy || name.trim().length < 2 || !zone}
          onClick={() =>
            void run(async () => {
              rows(
                await db.from("teams").insert({
                  id: slug(name) + "-" + Math.random().toString(36).slice(2, 5),
                  name: name.trim(),
                  zone_id: zone,
                  sort: (data.teams.at(-1)?.sort ?? 0) + 10,
                }),
              );
              setName("");
              saved();
            }, "Team added")
          }
        >
          <Icon name="plus" size={16} /> Add team
        </button>
      </div>
      {off && (
        <Confirm
          title={"Take " + off.name + " off duty?"}
          body={
            "Its region (" +
            zoneName(off.zone_id) +
            ") takes fewer bookings per time slot. Bookings already assigned to it stay as they are."
          }
          yes="Take off duty"
          onNo={() => setOff(null)}
          onYes={() => {
            const t = off;
            setOff(null);
            void set(t, { active: false }, t.name + " is off duty");
          }}
        />
      )}
    </div>
  );
}

function OpeningHours({ data, saved }: { data: Data; saved: () => void }) {
  const { busy, run } = useSaver();
  const start = Object.fromEntries(
    week.map((w) => {
      const h = data.hours.find((x) => x.weekday === w);
      return [
        w,
        {
          open: !!h,
          opens: (h?.opens ?? "08:00").slice(0, 5),
          closes: (h?.closes ?? "22:00").slice(0, 5),
        },
      ];
    }),
  );
  const [f, setF] = useState(start);
  return (
    <div className="card stack">
      <div>
        <h2>Opening hours (Dubai time)</h2>
        <p className="muted small" style={{ margin: "4px 0 0" }}>
          Customers can only pick start times where the whole wash finishes
          before closing.
        </p>
      </div>
      {week.map((w) => {
        const d = f[w]!;
        return (
          <div
            key={w}
            className="row wrap"
            style={{ borderBottom: "1px solid var(--line)", paddingBottom: 10 }}
          >
            <b style={{ width: 110 }}>{dayName[w]}</b>
            <span className="row small" style={{ width: 110 }}>
              <Switch
                on={d.open}
                label={dayName[w] + " open"}
                onChange={(v) => setF({ ...f, [w]: { ...d, open: v } })}
              />
              {d.open ? "Open" : "Closed"}
            </span>
            {d.open && (
              <>
                <input
                  className="input"
                  type="time"
                  style={{ width: 130 }}
                  value={d.opens}
                  onChange={(e) =>
                    setF({ ...f, [w]: { ...d, opens: e.target.value } })
                  }
                  aria-label="Opens"
                />
                <span className="muted">to</span>
                <input
                  className="input"
                  type="time"
                  style={{ width: 130 }}
                  value={d.closes}
                  onChange={(e) =>
                    setF({ ...f, [w]: { ...d, closes: e.target.value } })
                  }
                  aria-label="Closes"
                />
              </>
            )}
          </div>
        );
      })}
      <button
        className="btn primary"
        style={{ alignSelf: "flex-start" }}
        disabled={busy}
        onClick={() =>
          void run(async () => {
            for (const w of week) {
              const d = f[w]!;
              if (!d.open)
                rows(await db.from("opening_hours").delete().eq("weekday", w));
              else {
                if (d.closes <= d.opens)
                  throw new Error(
                    dayName[w] + ": closing must be after opening.",
                  );
                rows(
                  await db
                    .from("opening_hours")
                    .upsert(
                      { weekday: w, opens: d.opens, closes: d.closes },
                      { onConflict: "weekday" },
                    ),
                );
              }
            }
            saved();
          }, "Opening hours saved — live in the calendar")
        }
      >
        Save opening hours
      </button>
    </div>
  );
}

function ClosedDays({ data, saved }: { data: Data; saved: () => void }) {
  const { busy, run } = useSaver();
  const [day, setDay] = useState("");
  const [reason, setReason] = useState("");
  const upcoming = data.closed.filter((c) => c.day >= dubaiDay(0));
  return (
    <div className="card stack">
      <div>
        <h2>Holidays and closed days</h2>
        <p className="muted small" style={{ margin: "4px 0 0" }}>
          For Eid, National Day, weather or anything else. Customers see the day
          as closed.
        </p>
      </div>
      <div className="row wrap">
        <input
          className="input"
          type="date"
          style={{ width: 170 }}
          min={dubaiDay(0)}
          value={day}
          onChange={(e) => setDay(e.target.value)}
          aria-label="Day"
        />
        <input
          className="input grow"
          style={{ minWidth: 200 }}
          placeholder="Reason, e.g. National Day"
          value={reason}
          onChange={(e) => setReason(e.target.value)}
        />
        <button
          className="btn primary"
          disabled={busy || !day}
          onClick={() =>
            void run(async () => {
              rows(
                await db
                  .from("closed_days")
                  .upsert(
                    { day, reason_en: reason.trim() || null },
                    { onConflict: "day" },
                  ),
              );
              setDay("");
              setReason("");
              saved();
            }, "Day closed")
          }
        >
          Close this day
        </button>
      </div>
      {upcoming.length === 0 ? (
        <div className="muted small">No upcoming closed days.</div>
      ) : (
        <div className="chips">
          {upcoming.map((c) => (
            <span
              key={c.day}
              className="chip row"
              style={{ cursor: "default" }}
            >
              {dayLabel(c.day)}
              {c.reason_en ? " · " + c.reason_en : ""}
              <button
                className="btn ghost small"
                style={{ minHeight: 24, padding: "0 4px" }}
                aria-label={"Reopen " + c.day}
                onClick={() =>
                  void run(async () => {
                    rows(
                      await db.from("closed_days").delete().eq("day", c.day),
                    );
                    saved();
                  }, "Day reopened")
                }
              >
                <Icon name="close" size={14} />
              </button>
            </span>
          ))}
        </div>
      )}
    </div>
  );
}

function Rules({ data, saved }: { data: Data; saved: () => void }) {
  const { busy, run } = useSaver();
  const [f, setF] = useState(data.config);
  const field = (
    key: keyof Config,
    label: string,
    hint: string,
    min: number,
    max: number,
  ) => (
    <label className="field">
      {label}
      <input
        className="input"
        type="number"
        min={min}
        max={max}
        value={f[key]}
        onChange={(e) => setF({ ...f, [key]: Number(e.target.value) })}
      />
      <span className="small" style={{ fontWeight: 400 }}>
        {hint}
      </span>
    </label>
  );
  return (
    <div className="card stack">
      <h2>Booking rules</h2>
      <div
        className="grid"
        style={{ gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))" }}
      >
        {field(
          "slot_minutes",
          "Start times every (min)",
          "30 = 08:00, 08:30, 09:00…",
          5,
          120,
        )}
        {field(
          "travel_minutes",
          "Travel between jobs (min)",
          "Gap a team needs between washes",
          0,
          120,
        )}
        {field(
          "lead_minutes",
          "Minimum notice (min)",
          "60 = can't book within the next hour",
          0,
          1440,
        )}
        {field(
          "booking_days",
          "Book up to (days ahead)",
          "How far the calendar opens",
          1,
          120,
        )}
        {field(
          "change_minutes",
          "Customers can change or cancel up to (min before)",
          "60 = until 1 hour before the wash starts",
          0,
          1440,
        )}
      </div>
      <div className="small muted">
        VAT: {(data.config.vat_bps / 100).toFixed(0)}% (fixed by UAE law; change
        only with your accountant).
      </div>
      <button
        className="btn primary"
        style={{ alignSelf: "flex-start" }}
        disabled={busy}
        onClick={() =>
          void run(async () => {
            rows(
              await db
                .from("app_config")
                .update({
                  slot_minutes: f.slot_minutes,
                  travel_minutes: f.travel_minutes,
                  lead_minutes: f.lead_minutes,
                  booking_days: f.booking_days,
                  change_minutes: f.change_minutes,
                })
                .eq("id", true),
            );
            saved();
          }, "Booking rules saved — live in the calendar")
        }
      >
        Save booking rules
      </button>
    </div>
  );
}
