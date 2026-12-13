import { useMemo, useState } from "react";
import { BookingDrawer } from "../BookingDrawer";
import { useBookings, useReference } from "../data";
import {
  addDays,
  clock,
  dateLabel,
  downloadCsv,
  dubaiDay,
  money,
  reference,
  statusName,
  statuses,
} from "../format";
import { Empty, Icon, Skeleton } from "../ui";

const ranges = [
  { id: "today", label: "Today", from: 0, to: 0 },
  { id: "next7", label: "Next 7 days", from: 0, to: 6 },
  { id: "past7", label: "Last 7 days", from: -6, to: 0 },
  { id: "past30", label: "Last 30 days", from: -29, to: 0 },
  { id: "all", label: "All (±1 year)", from: -365, to: 365 },
];

/** Every booking, searchable and filterable; click one to manage it. */
export function Bookings() {
  const [range, setRange] = useState("next7");
  const [custom, setCustom] = useState<{ from: string; to: string } | null>(
    null,
  );
  const r = ranges.find((x) => x.id === range)!;
  const from = custom?.from ?? addDays(dubaiDay(0), r.from);
  const to = custom?.to ?? addDays(dubaiDay(0), r.to);
  const [archived, setArchived] = useState(false);
  const { data, error, reload } = useBookings(from, to, archived);
  const { ref } = useReference();
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("all");
  const [team, setTeam] = useState("all");
  const [zone, setZone] = useState("all");
  const [open, setOpen] = useState<string | null>(null);

  const list = useMemo(() => {
    const s = q.trim().toLowerCase();
    return (data ?? []).filter(
      (b) =>
        (status === "all" || b.status === status) &&
        (team === "all" ||
          (team === "none" ? !b.team_id : b.team_id === team)) &&
        (zone === "all" || b.zone_id === zone) &&
        (!s ||
          [
            b.customer_name,
            b.customer_email,
            b.plate,
            b.vehicle,
            reference(b.id),
            b.community_name,
            b.building,
          ]
            .join(" ")
            .toLowerCase()
            .includes(s)),
    );
  }, [data, q, status, team, zone]);
  const selected = open ? (data ?? []).find((b) => b.id === open) : undefined;

  const exportCsv = () =>
    downloadCsv(
      `baywash-bookings-${from}-to-${to}.csv`,
      list.map((b) => ({
        reference: reference(b.id),
        date: dateLabel(b.starts_at, true),
        time: clock(b.starts_at),
        status: statusName[b.status],
        package: b.service_name,
        add_ons: b.extras.join(" "),
        customer: b.customer_name,
        email: b.customer_email,
        car: b.vehicle,
        plate: b.plate,
        community: b.community_name,
        building: b.building,
        bay: b.bay,
        team: b.team_name ?? "",
        net_aed: (b.net_fils / 100).toFixed(2),
        vat_aed: (b.vat_fils / 100).toFixed(2),
        total_aed: (b.total_fils / 100).toFixed(2),
        payment: b.payment_method,
      })),
    );

  return (
    <div className="stack" style={{ gap: 16 }}>
      <div className="chips">
        {ranges.map((x) => (
          <button
            key={x.id}
            className={"chip" + (!custom && range === x.id ? " on" : "")}
            onClick={() => {
              setCustom(null);
              setRange(x.id);
            }}
          >
            {x.label}
          </button>
        ))}
      </div>
      <div className="row wrap">
        <label className="field">
          From
          <input
            className="input"
            type="date"
            value={from}
            onChange={(e) =>
              e.target.value && setCustom({ from: e.target.value, to })
            }
          />
        </label>
        <label className="field">
          To
          <input
            className="input"
            type="date"
            value={to}
            onChange={(e) =>
              e.target.value && setCustom({ from, to: e.target.value })
            }
          />
        </label>
        <label className="field grow" style={{ minWidth: 220 }}>
          Search
          <input
            className="input"
            type="search"
            placeholder="Name, email, plate, BW- reference, building"
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
        </label>
      </div>
      <div className="row wrap">
        <select
          className="input"
          style={{ width: 170 }}
          value={status}
          onChange={(e) => setStatus(e.target.value)}
          aria-label="Status"
        >
          <option value="all">All stages</option>
          {statuses.map((s) => (
            <option key={s} value={s}>
              {statusName[s]}
            </option>
          ))}
        </select>
        <select
          className="input"
          style={{ width: 190 }}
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
        <select
          className="input"
          style={{ width: 190 }}
          value={team}
          onChange={(e) => setTeam(e.target.value)}
          aria-label="Team"
        >
          <option value="all">All teams</option>
          <option value="none">Needs a team</option>
          {(ref?.teams ?? []).map((t) => (
            <option key={t.id} value={t.id}>
              {t.name}
            </option>
          ))}
        </select>
        <label className="row small" style={{ cursor: "pointer" }}>
          <input
            type="checkbox"
            checked={archived}
            onChange={(e) => setArchived(e.target.checked)}
          />
          Show archived
        </label>
        <div className="row right">
          <button className="btn small" onClick={reload} aria-label="Refresh">
            <Icon name="refresh" size={16} />
          </button>
          <button
            className="btn small"
            onClick={exportCsv}
            disabled={!list.length}
          >
            <Icon name="download" size={16} /> Export CSV
          </button>
        </div>
      </div>

      <div className="muted small">
        {data
          ? `${list.length} booking${list.length === 1 ? "" : "s"} · ${money(list.filter((b) => b.status !== "cancelled" && b.status !== "no_show").reduce((s, b) => s + b.total_fils, 0))}`
          : " "}
      </div>
      {error && (
        <div className="card" style={{ color: "var(--danger)" }}>
          {error}
        </div>
      )}

      {!data ? (
        <Skeleton n={5} h={52} />
      ) : list.length === 0 ? (
        <div className="card">
          <Empty title="No bookings match">
            Try another date range or clear the filters.
          </Empty>
        </div>
      ) : (
        <>
          <div className="table-wrap hide-mobile">
            <table className="data">
              <thead>
                <tr>
                  <th>When</th>
                  <th>Customer</th>
                  <th>Package</th>
                  <th>Car</th>
                  <th>Place</th>
                  <th>Team</th>
                  <th>Stage</th>
                  <th className="num">Total</th>
                </tr>
              </thead>
              <tbody>
                {list.map((b) => (
                  <tr
                    key={b.id}
                    className="click"
                    onClick={() => setOpen(b.id)}
                  >
                    <td>
                      <b>{dateLabel(b.starts_at)}</b>
                      <div className="small muted">
                        {clock(b.starts_at)} · {reference(b.id)}
                      </div>
                    </td>
                    <td>
                      {b.customer_name}
                      <div className="small muted">{b.customer_email}</div>
                    </td>
                    <td>
                      {b.service_name}
                      {b.extras.length > 0 && (
                        <div className="small muted">
                          +{b.extras.length} add-on
                          {b.extras.length > 1 ? "s" : ""}
                        </div>
                      )}
                    </td>
                    <td>
                      {b.vehicle}
                      <div className="small muted">{b.plate}</div>
                    </td>
                    <td>
                      {b.community_name}
                      <div className="small muted">
                        {b.building}
                        {b.bay ? " · Bay " + b.bay : ""}
                      </div>
                    </td>
                    <td>
                      {b.team_name ?? (
                        <span className="badge on_the_way">Needs a team</span>
                      )}
                    </td>
                    <td>
                      <span className={"badge " + b.status}>
                        {statusName[b.status]}
                      </span>
                      {b.archived_at && (
                        <span className="badge grey" style={{ marginLeft: 6 }}>
                          Archived
                        </span>
                      )}
                    </td>
                    <td className="num">
                      <b>{money(b.total_fils)}</b>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="stack hide-desktop">
            {list.map((b) => (
              <button
                key={b.id}
                className="list-card"
                style={{ textAlign: "left", font: "inherit" }}
                onClick={() => setOpen(b.id)}
              >
                <div className="row">
                  <b className="grow">
                    {dateLabel(b.starts_at)} · {clock(b.starts_at)}
                  </b>
                  <span className={"badge " + b.status}>
                    {statusName[b.status]}
                  </span>
                </div>
                <div style={{ fontWeight: 600, marginTop: 4 }}>
                  {b.service_name}
                </div>
                <div className="small muted">
                  {b.customer_name} · {b.vehicle} · {b.plate}
                </div>
                <div className="small muted">
                  {b.community_name} · {b.team_name ?? "Needs a team"}
                </div>
                <div className="row small" style={{ marginTop: 4 }}>
                  <span className="grow muted">{reference(b.id)}</span>
                  <b>{money(b.total_fils)}</b>
                </div>
              </button>
            ))}
          </div>
        </>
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
