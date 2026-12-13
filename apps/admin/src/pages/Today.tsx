import { useState } from "react";
import { BookingDrawer } from "../BookingDrawer";
import { useBookings, useReference, type Booking } from "../data";
import {
  addDays,
  clock,
  dayLabel,
  dubaiDay,
  money,
  statusName,
} from "../format";
import { Empty, Icon, Skeleton } from "../ui";

/** The live operations board: one lane per team, jobs in time order. */
export function Today() {
  const [day, setDay] = useState(dubaiDay(0));
  const { data, error, reload } = useBookings(day, day);
  const { ref } = useReference();
  const [open, setOpen] = useState<string | null>(null);
  const [zone, setZone] = useState("all");

  const list = (data ?? []).filter((b) => zone === "all" || b.zone_id === zone);
  const live = list.filter(
    (b) => b.status !== "cancelled" && b.status !== "no_show",
  );
  const unassigned = live.filter((b) => !b.team_id);
  const teams = (ref?.teams ?? []).filter(
    (t) => t.active && (zone === "all" || t.zone_id === zone),
  );
  const lanes: { id: string; name: string; jobs: Booking[] }[] = [
    { id: "", name: "Needs a team", jobs: unassigned },
    ...teams.map((t) => ({
      id: t.id,
      name: t.name,
      jobs: list.filter((b) => b.team_id === t.id),
    })),
  ];
  const selected = open ? (data ?? []).find((b) => b.id === open) : undefined;

  return (
    <div className="stack" style={{ gap: 18 }}>
      <div className="row wrap">
        <button
          className="btn small"
          onClick={() => setDay(addDays(day, -1))}
          aria-label="Previous day"
        >
          ‹
        </button>
        <div className="chips">
          {[0, 1, 2].map((i) => {
            const d = dubaiDay(i);
            return (
              <button
                key={d}
                className={
                  "chip" +
                  (day === d ? " on" : "") +
                  (i === 2 ? " hide-mobile" : "")
                }
                onClick={() => setDay(d)}
              >
                {i === 0 ? "Today" : i === 1 ? "Tomorrow" : dayLabel(d)}
              </button>
            );
          })}
        </div>
        <button
          className="btn small"
          onClick={() => setDay(addDays(day, 1))}
          aria-label="Next day"
        >
          ›
        </button>
        <input
          className="input pick"
          type="date"
          style={{ width: 170 }}
          value={day}
          onChange={(e) => e.target.value && setDay(e.target.value)}
          aria-label="Pick a day"
        />
        <select
          className="input pick"
          style={{ width: 200 }}
          value={zone}
          onChange={(e) => setZone(e.target.value)}
          aria-label="Region"
        >
          <option value="all">All regions</option>
          {(ref?.zones ?? [])
            .filter((z) => z.active)
            .map((z) => (
              <option key={z.id} value={z.id}>
                {z.name_en}
              </option>
            ))}
        </select>
        <button
          className="btn small ghost right"
          onClick={reload}
          aria-label="Refresh"
        >
          <Icon name="refresh" size={18} />
        </button>
      </div>

      <div className="kpis">
        <div className="kpi accent">
          <div className="label">{dayLabel(day)} · bookings</div>
          <div className="value">{live.length}</div>
        </div>
        <div className="kpi">
          <div className="label">Revenue (incl. VAT)</div>
          <div className="value">
            {money(live.reduce((s, b) => s + b.total_fils, 0))}
          </div>
        </div>
        <div className="kpi">
          <div className="label">Need a team</div>
          <div
            className="value"
            style={{ color: unassigned.length ? "var(--amber)" : undefined }}
          >
            {unassigned.length}
          </div>
        </div>
        <div className="kpi">
          <div className="label">Completed</div>
          <div className="value">
            {live.filter((b) => b.status === "completed").length}
          </div>
        </div>
      </div>

      {error && (
        <div className="card" style={{ color: "var(--danger)" }}>
          {error}
        </div>
      )}
      {!data ? (
        <Skeleton n={3} h={110} />
      ) : list.length === 0 ? (
        <div className="card">
          <Empty title="No bookings this day">
            New bookings appear here the moment customers book.
          </Empty>
        </div>
      ) : (
        <div className="lanes">
          {lanes.map((lane) => (
            <div key={lane.id || "none"} className="lane">
              <div className="lane-head">
                <span className="grow">{lane.name}</span>
                <span
                  className={
                    "badge" +
                    (lane.id === "" && lane.jobs.length
                      ? " on_the_way"
                      : " grey")
                  }
                >
                  {lane.jobs.length}
                </span>
              </div>
              {lane.jobs.length === 0 && (
                <div className="muted small" style={{ padding: 4 }}>
                  No jobs
                </div>
              )}
              {lane.jobs.map((b) => (
                <button
                  key={b.id}
                  className={"job " + b.status}
                  style={{ textAlign: "left", font: "inherit" }}
                  onClick={() => setOpen(b.id)}
                >
                  <div className="row">
                    <b className="grow">
                      {clock(b.starts_at)}
                      {b.ends_at ? "–" + clock(b.ends_at) : ""}
                    </b>
                    <span className={"badge " + b.status}>
                      {statusName[b.status]}
                    </span>
                  </div>
                  <div style={{ fontWeight: 600 }}>{b.service_name}</div>
                  <div className="small muted">
                    {b.community_name} · {b.building}
                    {b.bay ? " · Bay " + b.bay : ""}
                  </div>
                  <div className="small muted">
                    {b.vehicle} · {b.plate}
                  </div>
                  <div className="row small">
                    <span className="grow muted">{b.customer_name}</span>
                    <b>{money(b.total_fils)}</b>
                  </div>
                </button>
              ))}
            </div>
          ))}
        </div>
      )}

      {selected && (
        <BookingDrawer
          b={selected}
          refData={ref}
          onClose={() => setOpen(null)}
          onChanged={reload}
        />
      )}
    </div>
  );
}
