import { useEffect, useState } from "react";
import { db } from "../supabase";
import { reference, stamp } from "../format";
import { Empty, Skeleton } from "../ui";

type Entry = {
  at: string;
  actor_name: string;
  area: string;
  row_key: string | null;
  action: string;
  before: Record<string, unknown> | null;
  after: Record<string, unknown> | null;
};
const areaName: Record<string, string> = {
  bookings: "Booking",
  services: "Package",
  service_prices: "Package price",
  addons: "Add-on",
  addon_prices: "Add-on price",
  service_included_addons: "Included add-on",
  communities: "Community",
  zones: "Region",
  teams: "Team",
  opening_hours: "Opening hours",
  closed_days: "Closed day",
  app_config: "Booking rules",
  app_content: "App content",
  roles: "Staff access",
};

/** Every change anyone made in the console: who, what, when. */
export function Activity() {
  const [list, setList] = useState<Entry[] | null>(null);
  const [area, setArea] = useState("all");
  useEffect(() => {
    let active = true;
    void db
      .rpc("staff_audit", { max_rows: 500 })
      .then((r) => active && setList((r.data as Entry[]) ?? []));
    return () => {
      active = false;
    };
  }, []);
  const shown = (list ?? []).filter((e) => area === "all" || e.area === area);

  return (
    <div className="stack" style={{ gap: 16 }}>
      <div className="row wrap">
        <select
          className="input"
          style={{ width: 220 }}
          value={area}
          onChange={(e) => setArea(e.target.value)}
          aria-label="Filter"
        >
          <option value="all">Everything</option>
          {Object.entries(areaName).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </select>
        <span className="muted small">
          Latest 500 changes. Nothing here can be edited or deleted.
        </span>
      </div>
      {!list ? (
        <Skeleton n={6} h={48} />
      ) : shown.length === 0 ? (
        <div className="card">
          <Empty title="No changes yet" />
        </div>
      ) : (
        <div className="table-wrap">
          <table className="data">
            <thead>
              <tr>
                <th>When</th>
                <th>Who</th>
                <th>What</th>
                <th className="hide-mobile">Details</th>
              </tr>
            </thead>
            <tbody>
              {shown.map((e, i) => (
                <tr key={i}>
                  <td style={{ whiteSpace: "nowrap" }}>{stamp(e.at)}</td>
                  <td>{e.actor_name}</td>
                  <td>
                    <b>{areaName[e.area] ?? e.area}</b>{" "}
                    <span className="muted">
                      {e.action === "customer_cancelled"
                        ? "cancelled by customer"
                        : e.action === "customer_moved"
                          ? "time changed by customer"
                          : e.action === "insert"
                            ? "added"
                            : e.action === "delete"
                              ? "removed"
                              : e.action === "update"
                                ? "changed"
                                : e.action.replace("_", " ")}
                    </span>
                    <div className="small muted">
                      {e.area === "bookings" && e.row_key
                        ? reference(e.row_key)
                        : e.row_key}
                    </div>
                  </td>
                  <td
                    className="hide-mobile small muted"
                    style={{ maxWidth: 420 }}
                  >
                    {summary(e)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

function summary(e: Entry) {
  if (e.before && e.after) {
    const changed = Object.keys(e.after).filter(
      (k) =>
        k !== "updated_at" &&
        JSON.stringify(e.before?.[k]) !== JSON.stringify(e.after?.[k]),
    );
    return changed
      .slice(0, 4)
      .map((k) => `${k}: ${short(e.before?.[k])} → ${short(e.after?.[k])}`)
      .join(" · ");
  }
  const v = e.after ?? e.before;
  return v
    ? Object.entries(v)
        .slice(0, 4)
        .map(([k, x]) => `${k}: ${short(x)}`)
        .join(" · ")
    : "";
}
const short = (v: unknown) => {
  const s = typeof v === "string" ? v : JSON.stringify(v);
  return s && s.length > 40 ? s.slice(0, 40) + "…" : (s ?? "–");
};
