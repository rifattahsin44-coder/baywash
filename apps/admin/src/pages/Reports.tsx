import { useEffect, useState } from "react";
import { db } from "../supabase";
import {
  addDays,
  dayLabel,
  downloadCsv,
  dubaiDay,
  money,
  statusName,
} from "../format";
import { Icon, Skeleton, friendly } from "../ui";

type Row = {
  name: string;
  bookings: number;
  gross?: number;
  completed?: number;
};
type Report = {
  totals: {
    bookings: number;
    gross: number;
    net: number;
    vat: number;
    average: number;
    customers: number;
  };
  cancelled: number;
  daily: {
    day: string;
    gross: number;
    net: number;
    vat: number;
    bookings: number;
  }[];
  by_service: Row[];
  by_community: Row[];
  by_team: Row[];
  by_status: Row[];
  by_hour: { hour: number; bookings: number }[];
  addons: Row[];
};
const ranges = [
  { id: "7", label: "Last 7 days", from: -6, to: 0 },
  { id: "30", label: "Last 30 days", from: -29, to: 0 },
  { id: "90", label: "Last 90 days", from: -89, to: 0 },
  { id: "next30", label: "Next 30 days (booked)", from: 0, to: 29 },
];

/** Sales, VAT and volume for any date range, with CSV export. */
export function Reports() {
  const [range, setRange] = useState("30");
  const [custom, setCustom] = useState<{ from: string; to: string } | null>(
    null,
  );
  const r = ranges.find((x) => x.id === range)!;
  const from = custom?.from ?? addDays(dubaiDay(0), r.from);
  const to = custom?.to ?? addDays(dubaiDay(0), r.to);
  const [loaded, setLoaded] = useState<{
    key: string;
    data: Report | null;
    error: string;
  } | null>(null);
  const key = from + "|" + to;
  const data = loaded?.key === key ? loaded.data : null;
  const error = loaded?.key === key ? loaded.error : "";

  useEffect(() => {
    let active = true;
    void db.rpc("staff_report", { from_day: from, to_day: to }).then((res) => {
      if (!active) return;
      if (res.error)
        setLoaded({
          key: from + "|" + to,
          data: null,
          error: friendly(res.error),
        });
      else
        setLoaded({
          key: from + "|" + to,
          data: res.data as Report,
          error: "",
        });
    });
    return () => {
      active = false;
    };
  }, [from, to]);

  return (
    <div className="stack" style={{ gap: 18 }}>
      <div className="row wrap">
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
        <input
          className="input"
          type="date"
          style={{ width: 160 }}
          value={from}
          onChange={(e) =>
            e.target.value && setCustom({ from: e.target.value, to })
          }
          aria-label="From"
        />
        <input
          className="input"
          type="date"
          style={{ width: 160 }}
          value={to}
          onChange={(e) =>
            e.target.value && setCustom({ from, to: e.target.value })
          }
          aria-label="To"
        />
        <button
          className="btn small right"
          disabled={!data}
          onClick={() =>
            data &&
            downloadCsv(
              `baywash-vat-${from}-to-${to}.csv`,
              data.daily.map((d) => ({
                date: d.day,
                bookings: d.bookings,
                net_aed: (d.net / 100).toFixed(2),
                vat_5pct_aed: (d.vat / 100).toFixed(2),
                gross_aed: (d.gross / 100).toFixed(2),
              })),
            )
          }
        >
          <Icon name="download" size={16} /> VAT report CSV
        </button>
      </div>

      {error && (
        <div className="card" style={{ color: "var(--danger)" }}>
          {error}
        </div>
      )}
      {!data ? (
        <Skeleton n={3} h={140} />
      ) : (
        <>
          <div className="kpis">
            <div className="kpi accent">
              <div className="label">Revenue (incl. VAT)</div>
              <div className="value">{money(data.totals.gross)}</div>
            </div>
            <div className="kpi">
              <div className="label">Net of VAT</div>
              <div className="value">{money(data.totals.net)}</div>
            </div>
            <div className="kpi">
              <div className="label">VAT 5% collected</div>
              <div className="value">{money(data.totals.vat)}</div>
            </div>
            <div className="kpi">
              <div className="label">Bookings</div>
              <div className="value">{data.totals.bookings}</div>
            </div>
            <div className="kpi">
              <div className="label">Average booking</div>
              <div className="value">{money(data.totals.average)}</div>
            </div>
            <div className="kpi">
              <div className="label">Customers</div>
              <div className="value">{data.totals.customers}</div>
            </div>
          </div>

          <div className="card">
            <div className="row">
              <h2 className="grow">Revenue by day</h2>
              <span className="muted small">
                {dayLabel(from)} – {dayLabel(to)} · {data.cancelled} cancelled
                or no-show not counted
              </span>
            </div>
            <DailyChart rows={data.daily} />
          </div>

          <div
            className="grid"
            style={{
              gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))",
            }}
          >
            <Breakdown title="By package" rows={data.by_service} />
            <Breakdown title="By community" rows={data.by_community} />
            <Breakdown
              title="By team"
              rows={data.by_team}
              extra={(r) => `${r.completed ?? 0} completed`}
            />
            <Breakdown title="Popular add-ons" rows={data.addons} count />
            <Breakdown
              title="Bookings by stage"
              rows={data.by_status.map((s) => ({
                ...s,
                name: statusName[s.name] ?? s.name,
              }))}
              count
            />
            <HourChart rows={data.by_hour} />
          </div>
        </>
      )}
    </div>
  );
}

function DailyChart({ rows }: { rows: Report["daily"] }) {
  const max = Math.max(1, ...rows.map((r) => r.gross));
  const every = Math.ceil(rows.length / 10);
  return (
    <div>
      <div className="bars" role="img" aria-label="Revenue by day">
        {rows.map((r) => (
          <div
            key={r.day}
            className="bar"
            style={{ height: `${(r.gross / max) * 100}%` }}
            title={`${dayLabel(r.day)}: ${money(r.gross)} · ${r.bookings} booking${r.bookings === 1 ? "" : "s"}`}
          />
        ))}
      </div>
      <div className="row small muted" style={{ gap: 4, marginTop: 6 }}>
        {rows.map((r, i) => (
          <span
            key={r.day}
            style={{
              flex: 1,
              textAlign: "center",
              overflow: "hidden",
              whiteSpace: "nowrap",
            }}
          >
            {i % every === 0 ? r.day.slice(8) : ""}
          </span>
        ))}
      </div>
      <div className="small muted" style={{ marginTop: 4 }}>
        Highest day: {money(max)}. Hover or tap a bar for the day&apos;s total.
      </div>
    </div>
  );
}

function Breakdown({
  title,
  rows,
  count,
  extra,
}: {
  title: string;
  rows: Row[];
  count?: boolean;
  extra?: (r: Row) => string;
}) {
  const value = (r: Row) => (count ? r.bookings : (r.gross ?? 0));
  const max = Math.max(1, ...rows.map(value));
  return (
    <div className="card">
      <h2 style={{ marginBottom: 8 }}>{title}</h2>
      {rows.length === 0 && (
        <div className="muted small">No bookings in this range.</div>
      )}
      {rows.map((r) => (
        <div key={r.name} className="hbar">
          <span
            style={{
              overflow: "hidden",
              textOverflow: "ellipsis",
              whiteSpace: "nowrap",
            }}
          >
            {r.name}
          </span>
          <div className="track">
            <div
              className="fill"
              style={{ width: `${(value(r) / max) * 100}%` }}
            />
          </div>
          <span className="num" style={{ minWidth: 86 }}>
            <b>{count ? r.bookings : money(r.gross)}</b>
            <div className="small muted">
              {extra ? extra(r) : count ? "" : `${r.bookings} bookings`}
            </div>
          </span>
        </div>
      ))}
    </div>
  );
}

function HourChart({ rows }: { rows: Report["by_hour"] }) {
  const hours = Array.from({ length: 15 }, (_, i) => i + 8);
  const by = new Map(rows.map((r) => [r.hour, r.bookings]));
  const max = Math.max(1, ...rows.map((r) => r.bookings));
  return (
    <div className="card">
      <h2 style={{ marginBottom: 8 }}>Busiest start times</h2>
      <div
        className="bars"
        style={{ height: 140 }}
        role="img"
        aria-label="Bookings by start hour"
      >
        {hours.map((h) => (
          <div
            key={h}
            className="bar"
            style={{ height: `${((by.get(h) ?? 0) / max) * 100}%` }}
            title={`${String(h).padStart(2, "0")}:00 · ${by.get(h) ?? 0} bookings`}
          />
        ))}
      </div>
      <div className="row small muted" style={{ gap: 4, marginTop: 6 }}>
        {hours.map((h) => (
          <span key={h} style={{ flex: 1, textAlign: "center" }}>
            {h % 2 === 0 ? h : ""}
          </span>
        ))}
      </div>
    </div>
  );
}
