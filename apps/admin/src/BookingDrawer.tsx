import { useEffect, useState } from "react";
import { db, rows } from "./supabase";
import type { Booking, Reference } from "./data";
import {
  addDays,
  clock,
  dateLabel,
  dayLabel,
  dubaiDay,
  money,
  reference,
  sizeName,
  stamp,
  statusName,
} from "./format";
import { Confirm, Drawer, useSaver } from "./ui";

type Event = {
  at: string;
  actor_name: string;
  kind: string;
  detail: Record<string, unknown>;
};
// The normal path a job takes; staff can also jump to any stage.
const flow = [
  "confirmed",
  "assigned",
  "on_the_way",
  "in_progress",
  "completed",
];

/** Everything about one booking, and every action staff can take on it. */
export function BookingDrawer({
  b,
  refData,
  onClose,
  onChanged,
}: {
  b: Booking;
  refData: Reference | null;
  onClose: () => void;
  onChanged: () => void;
}) {
  const { busy, run } = useSaver();
  const [events, setEvents] = useState<Event[] | null>(null);
  const [note, setNote] = useState(b.staff_note ?? "");
  const [ask, setAsk] = useState<null | "cancel" | "no_show" | "archive">(null);
  const [reason, setReason] = useState("");
  const [moveDay, setMoveDay] = useState<string | null>(null);
  const [loaded, setLoaded] = useState<{
    day: string;
    list: { starts_at: string; available: boolean }[];
  } | null>(null);
  const times = loaded && loaded.day === moveDay ? loaded.list : null;
  const [tick, setTick] = useState(0);

  useEffect(() => {
    let active = true;
    void db.rpc("staff_booking_events", { booking: b.id }).then((r) => {
      if (active) setEvents((r.data as Event[]) ?? []);
    });
    return () => {
      active = false;
    };
  }, [b.id, tick, b.status, b.team_id, b.starts_at]);

  useEffect(() => {
    if (!moveDay) return;
    let active = true;
    void db
      .rpc("staff_day_times", { booking: b.id, day: moveDay })
      .then((r) => {
        if (active)
          setLoaded({
            day: moveDay,
            list: (r.data as { starts_at: string; available: boolean }[]) ?? [],
          });
      });
    return () => {
      active = false;
    };
  }, [moveDay, b.id]);

  const update = (args: Record<string, unknown>, done: string) =>
    run(async () => {
      rows(await db.rpc("staff_update_booking", { booking: b.id, ...args }));
      setTick((n) => n + 1);
      onChanged();
    }, done);

  const teams = (refData?.teams ?? []).filter((t) => t.active);
  const regionTeams = teams.filter((t) => t.zone_id === b.zone_id);
  const otherTeams = teams.filter((t) => t.zone_id !== b.zone_id);
  const extras = b.extras
    .map((x) => refData?.addons.find((a) => a.id === x)?.name_en ?? x)
    .join(", ");
  const closed = b.status === "cancelled" || b.status === "no_show";
  const mapUrl =
    b.latitude != null && b.longitude != null
      ? `https://www.openstreetmap.org/?mlat=${b.latitude}&mlon=${b.longitude}#map=18/${b.latitude}/${b.longitude}`
      : null;

  return (
    <Drawer
      title={b.service_name}
      subtitle={`${reference(b.id)} · ${dateLabel(b.starts_at, true)} · ${clock(b.starts_at)}`}
      onClose={onClose}
      actions={
        <span className={"badge " + b.status}>
          {statusName[b.status] ?? b.status}
        </span>
      }
    >
      {b.archived_at && (
        <div className="badge grey" style={{ alignSelf: "flex-start" }}>
          Archived {stamp(b.archived_at)}
        </div>
      )}

      {/* Stage */}
      <section>
        <div className="section-title">Job stage</div>
        <div className="chips">
          {flow.map((s) => (
            <button
              key={s}
              className={"chip" + (b.status === s ? " on" : "")}
              disabled={busy || b.status === s}
              onClick={() =>
                void update({ new_status: s }, "Stage: " + statusName[s])
              }
            >
              {statusName[s]}
            </button>
          ))}
        </div>
      </section>

      {/* Team */}
      <section>
        <div className="section-title">Team</div>
        <select
          className="input"
          value={b.team_id ?? ""}
          disabled={busy}
          onChange={(e) =>
            void update(
              { team: e.target.value },
              e.target.value ? "Team assigned" : "Team removed",
            )
          }
        >
          <option value="">Not assigned</option>
          {regionTeams.length > 0 && (
            <optgroup label="This area">
              {regionTeams.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </optgroup>
          )}
          {otherTeams.length > 0 && (
            <optgroup label="Other areas">
              {otherTeams.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </optgroup>
          )}
        </select>
      </section>

      {/* Details */}
      <section className="card flat">
        <dl className="kv">
          <dt>Customer</dt>
          <dd>
            {b.customer_name}
            {b.customer_email && (
              <div className="small muted">
                <a href={"mailto:" + b.customer_email}>{b.customer_email}</a>
              </div>
            )}
          </dd>
          <dt>Car</dt>
          <dd>
            {b.vehicle} · {b.plate}
            <div className="small muted">
              {sizeName[b.vehicle_size] ?? b.vehicle_size}
              {b.colour ? " · " + b.colour : ""}
            </div>
          </dd>
          <dt>Place</dt>
          <dd>
            {b.community_name}
            <div className="small muted">
              {[
                b.building,
                b.parking_level && "Level " + b.parking_level,
                b.bay && "Bay " + b.bay,
              ]
                .filter(Boolean)
                .join(" · ")}
            </div>
            {mapUrl && (
              <a
                className="small"
                href={mapUrl}
                target="_blank"
                rel="noreferrer"
              >
                Open pin on map
              </a>
            )}
          </dd>
          <dt>Time</dt>
          <dd>
            {dateLabel(b.starts_at, true)}, {clock(b.starts_at)}
            {b.ends_at ? " – " + clock(b.ends_at) : ""}
            <div className="small muted">{b.minutes} min</div>
          </dd>
          <dt>Package</dt>
          <dd>
            {b.service_name}
            {extras && <div className="small muted">Add-ons: {extras}</div>}
          </dd>
          <dt>Payment</dt>
          <dd>
            {money(b.total_fils)}{" "}
            {b.payment_method === "cash" ? "cash on service" : b.payment_method}
            <div className="small muted">
              Net {money(b.net_fils)} · VAT 5% {money(b.vat_fils)}
            </div>
          </dd>
          <dt>Booked</dt>
          <dd>{stamp(b.created_at)}</dd>
        </dl>
      </section>

      {/* Reschedule */}
      {!closed && b.status !== "completed" && (
        <section>
          <div className="section-title">Reschedule</div>
          <div className="row wrap">
            {[0, 1, 2, 3, 4, 5, 6].map((i) => {
              const day = addDays(dubaiDay(0), i);
              return (
                <button
                  key={day}
                  className={"chip" + (moveDay === day ? " on" : "")}
                  onClick={() => setMoveDay(moveDay === day ? null : day)}
                >
                  {i === 0 ? "Today" : i === 1 ? "Tomorrow" : dayLabel(day)}
                </button>
              );
            })}
            <input
              className="input"
              type="date"
              style={{ width: 170 }}
              min={dubaiDay(0)}
              value={moveDay ?? ""}
              onChange={(e) => setMoveDay(e.target.value || null)}
              aria-label="Pick another day"
            />
          </div>
          {moveDay && (
            <div style={{ marginTop: 10 }}>
              {times === null ? (
                <div className="muted small">Checking free times…</div>
              ) : times.length === 0 ? (
                <div className="muted small">Closed or no times that day.</div>
              ) : (
                <div className="chips">
                  {times.map((t) => (
                    <button
                      key={t.starts_at}
                      className="chip"
                      disabled={!t.available || busy}
                      style={
                        !t.available
                          ? { textDecoration: "line-through", opacity: 0.45 }
                          : {}
                      }
                      onClick={() =>
                        void update(
                          { start_time: t.starts_at },
                          "Moved to " + clock(t.starts_at),
                        ).then((ok) => ok && setMoveDay(null))
                      }
                    >
                      {clock(t.starts_at)}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </section>
      )}

      {/* Note */}
      <section>
        <div className="section-title">Internal note (staff only)</div>
        <textarea
          className="input"
          value={note}
          placeholder="Gate code, customer request, damage seen before the wash…"
          onChange={(e) => setNote(e.target.value)}
        />
        <button
          className="btn small"
          style={{ marginTop: 8 }}
          disabled={busy || note === (b.staff_note ?? "")}
          onClick={() => void update({ note }, "Note saved")}
        >
          Save note
        </button>
      </section>

      {/* History */}
      <section>
        <div className="section-title">History</div>
        <div className="stack" style={{ gap: 8 }}>
          <div className="small">
            <b>Booked by customer</b>{" "}
            <span className="muted">· {stamp(b.created_at)}</span>
          </div>
          {(events ?? []).map((e, i) => (
            <div key={i} className="small">
              <b>{describe(e.kind, e.detail, refData)}</b>{" "}
              <span className="muted">
                · {e.actor_name} · {stamp(e.at)}
              </span>
            </div>
          ))}
        </div>
      </section>

      {/* Danger zone */}
      <section
        className="row wrap"
        style={{ borderTop: "1px solid var(--line)", paddingTop: 16 }}
      >
        {!closed && (
          <>
            <button className="btn danger" onClick={() => setAsk("cancel")}>
              Cancel booking
            </button>
            <button className="btn" onClick={() => setAsk("no_show")}>
              Mark no-show
            </button>
          </>
        )}
        <button className="btn" onClick={() => setAsk("archive")}>
          {b.archived_at ? "Restore from archive" : "Archive"}
        </button>
      </section>

      {ask && (
        <Confirm
          title={
            ask === "cancel"
              ? "Cancel this booking?"
              : ask === "no_show"
                ? "Mark as no-show?"
                : b.archived_at
                  ? "Restore this booking?"
                  : "Archive this booking?"
          }
          body={
            ask === "archive"
              ? b.archived_at
                ? "It will show in lists and reports again."
                : "It disappears from lists and reports but is never deleted. You can restore it any time."
              : "The time slot is freed for other customers. This is recorded in the history."
          }
          yes={
            ask === "cancel"
              ? "Cancel booking"
              : ask === "no_show"
                ? "Mark no-show"
                : "Yes"
          }
          danger={ask !== "archive"}
          onNo={() => setAsk(null)}
          onYes={() => {
            const args =
              ask === "archive"
                ? { archive: !b.archived_at, reason: reason || null }
                : {
                    new_status: ask === "cancel" ? "cancelled" : "no_show",
                    reason: reason || null,
                  };
            setAsk(null);
            setReason("");
            void update(args, ask === "archive" ? "Done" : "Booking updated");
          }}
        >
          <input
            className="input"
            placeholder="Reason (optional)"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
          />
        </Confirm>
      )}
    </Drawer>
  );
}

function describe(
  kind: string,
  d: Record<string, unknown>,
  refData: Reference | null,
) {
  if (kind === "customer_cancelled") return "Cancelled by customer";
  if (kind === "customer_moved")
    return (
      "Customer moved it to " +
      dateLabel(String(d.to)) +
      ", " +
      clock(String(d.to)) +
      " · needs a team again"
    );
  const parts: string[] = [];
  if ("status" in d)
    parts.push("Stage → " + (statusName[String(d.status)] ?? String(d.status)));
  if ("team" in d)
    parts.push(
      d.team
        ? "Team → " +
            (refData?.teams.find((t) => t.id === d.team)?.name ??
              String(d.team))
        : "Team removed",
    );
  if ("to" in d)
    parts.push(
      "Moved to " + dateLabel(String(d.to)) + ", " + clock(String(d.to)),
    );
  if ("note" in d) parts.push(d.note ? "Note updated" : "Note cleared");
  if ("archived" in d) parts.push(d.archived ? "Archived" : "Restored");
  if (d.reason) parts.push("(" + String(d.reason) + ")");
  return parts.join(" · ") || "Updated";
}
