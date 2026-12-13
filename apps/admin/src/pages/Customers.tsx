import { useEffect, useMemo, useState } from "react";
import { db } from "../supabase";
import { dateLabel, downloadCsv, money } from "../format";
import { Empty, Icon, Skeleton, friendly } from "../ui";

type Customer = {
  id: string;
  name: string;
  email: string | null;
  joined: string;
  bookings: number;
  spent_fils: number;
  last_booking: string | null;
  role: string;
};

/** Everyone with an account: bookings, spend and last visit. */
export function Customers() {
  const [data, setData] = useState<Customer[] | null>(null);
  const [error, setError] = useState("");
  const [q, setQ] = useState("");
  const [sort, setSort] = useState<"recent" | "spend" | "bookings">("recent");

  useEffect(() => {
    let active = true;
    void db.rpc("staff_customers").then((r) => {
      if (!active) return;
      if (r.error) setError(friendly(r.error));
      else setData(r.data as Customer[]);
    });
    return () => {
      active = false;
    };
  }, []);

  const list = useMemo(() => {
    const s = q.trim().toLowerCase();
    const rows = (data ?? []).filter(
      (c) => !s || (c.name + " " + (c.email ?? "")).toLowerCase().includes(s),
    );
    return [...rows].sort((a, b) =>
      sort === "spend"
        ? b.spent_fils - a.spent_fils
        : sort === "bookings"
          ? b.bookings - a.bookings
          : b.joined.localeCompare(a.joined),
    );
  }, [data, q, sort]);
  const total = (data ?? []).reduce((s, c) => s + c.spent_fils, 0);
  const repeat = (data ?? []).filter((c) => c.bookings > 1).length;

  return (
    <div className="stack" style={{ gap: 16 }}>
      <div className="kpis">
        <div className="kpi accent">
          <div className="label">Accounts</div>
          <div className="value">{data?.length ?? "–"}</div>
        </div>
        <div className="kpi">
          <div className="label">Booked at least once</div>
          <div className="value">
            {(data ?? []).filter((c) => c.bookings > 0).length}
          </div>
        </div>
        <div className="kpi">
          <div className="label">Repeat customers</div>
          <div className="value">{repeat}</div>
        </div>
        <div className="kpi">
          <div className="label">Lifetime revenue</div>
          <div className="value">{money(total)}</div>
        </div>
      </div>
      <div className="row wrap">
        <input
          className="input grow"
          style={{ minWidth: 220 }}
          type="search"
          placeholder="Search name or email"
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
        <select
          className="input"
          style={{ width: 200 }}
          value={sort}
          onChange={(e) => setSort(e.target.value as typeof sort)}
          aria-label="Sort"
        >
          <option value="recent">Newest first</option>
          <option value="spend">Highest spend</option>
          <option value="bookings">Most bookings</option>
        </select>
        <button
          className="btn small"
          disabled={!list.length}
          onClick={() =>
            downloadCsv(
              "baywash-customers.csv",
              list.map((c) => ({
                name: c.name,
                email: c.email,
                joined: dateLabel(c.joined, true),
                bookings: c.bookings,
                spent_aed: (c.spent_fils / 100).toFixed(2),
                last_booking: c.last_booking
                  ? dateLabel(c.last_booking, true)
                  : "",
              })),
            )
          }
        >
          <Icon name="download" size={16} /> Export CSV
        </button>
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
          <Empty title="No customers found" />
        </div>
      ) : (
        <div className="table-wrap">
          <table className="data">
            <thead>
              <tr>
                <th>Customer</th>
                <th className="hide-mobile">Joined</th>
                <th className="num">Bookings</th>
                <th className="num">Spent</th>
                <th className="hide-mobile">Last booking</th>
              </tr>
            </thead>
            <tbody>
              {list.map((c) => (
                <tr key={c.id}>
                  <td>
                    <b>{c.name}</b>
                    {c.role !== "customer" && (
                      <span className="badge grey" style={{ marginLeft: 6 }}>
                        {c.role === "admin"
                          ? "Owner"
                          : c.role === "manager"
                            ? "Manager"
                            : "Washer"}
                      </span>
                    )}
                    <div className="small muted">{c.email}</div>
                  </td>
                  <td className="hide-mobile">{dateLabel(c.joined, true)}</td>
                  <td className="num">{c.bookings}</td>
                  <td className="num">
                    <b>{money(c.spent_fils)}</b>
                  </td>
                  <td className="hide-mobile">
                    {c.last_booking ? dateLabel(c.last_booking, true) : "–"}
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
