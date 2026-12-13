import { useEffect, useState } from "react";
import type { Me } from "../App";
import { db, rows } from "../supabase";
import { dateLabel } from "../format";
import { Confirm, Skeleton, useSaver } from "../ui";

type Member = {
  id: string;
  name: string;
  email: string;
  role: string;
  since: string;
};
const roleName: Record<string, string> = {
  admin: "Owner",
  manager: "Manager",
  washer: "Washer",
  customer: "Customer",
};

/** Who can sign in to the console. Only owners can change this. */
export function Staff({ me }: { me: Me }) {
  const owner = me.role === "admin";
  const [list, setList] = useState<Member[] | null>(null);
  const [tick, setTick] = useState(0);
  const [email, setEmail] = useState("");
  const [role, setRole] = useState("manager");
  const [remove, setRemove] = useState<Member | null>(null);
  const { busy, run } = useSaver();

  useEffect(() => {
    let active = true;
    void db
      .rpc("staff_members")
      .then((r) => active && setList((r.data as Member[]) ?? []));
    return () => {
      active = false;
    };
  }, [tick]);

  const setAccess = (who: string, to: string, done: string) =>
    run(async () => {
      rows(await db.rpc("owner_set_role", { email: who, new_role: to }));
      setTick((n) => n + 1);
    }, done);

  return (
    <div className="stack" style={{ gap: 18, maxWidth: 900 }}>
      <div className="card stack">
        <h2>Give someone access</h2>
        <p className="muted small" style={{ margin: 0 }}>
          They first create a normal BayWash account (in the app or website)
          with their email. Then add that email here. Owners and managers can
          run everything in the console; only owners can change who has access.
        </p>
        <div className="row wrap">
          <input
            className="input grow"
            style={{ minWidth: 240 }}
            type="email"
            placeholder="name@example.com"
            value={email}
            disabled={!owner}
            onChange={(e) => setEmail(e.target.value)}
          />
          <select
            className="input"
            style={{ width: 160 }}
            value={role}
            disabled={!owner}
            onChange={(e) => setRole(e.target.value)}
            aria-label="Role"
          >
            <option value="manager">Manager</option>
            <option value="admin">Owner</option>
            <option value="washer">Washer</option>
          </select>
          <button
            className="btn primary"
            disabled={!owner || busy || !email.includes("@")}
            onClick={() =>
              void setAccess(
                email,
                role,
                roleName[role] + " access given",
              ).then((ok) => ok && setEmail(""))
            }
          >
            Give access
          </button>
        </div>
        {!owner && (
          <div className="small muted">
            Only an owner can change staff access.
          </div>
        )}
      </div>

      {!list ? (
        <Skeleton n={3} h={52} />
      ) : (
        <div className="table-wrap">
          <table className="data">
            <thead>
              <tr>
                <th>Person</th>
                <th>Access</th>
                <th className="hide-mobile">Since</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {list.map((m) => (
                <tr key={m.id}>
                  <td>
                    <b>{m.name}</b>
                    {m.id === me.id && (
                      <span className="badge grey" style={{ marginLeft: 6 }}>
                        You
                      </span>
                    )}
                    <div className="small muted">{m.email}</div>
                  </td>
                  <td>
                    {owner && m.id !== me.id ? (
                      <select
                        className="input"
                        style={{ width: 140, minHeight: 38 }}
                        value={m.role}
                        disabled={busy}
                        onChange={(e) =>
                          void setAccess(
                            m.email,
                            e.target.value,
                            "Access changed",
                          )
                        }
                        aria-label={"Access for " + m.email}
                      >
                        <option value="admin">Owner</option>
                        <option value="manager">Manager</option>
                        <option value="washer">Washer</option>
                      </select>
                    ) : (
                      <span className="badge">{roleName[m.role]}</span>
                    )}
                  </td>
                  <td className="hide-mobile">{dateLabel(m.since, true)}</td>
                  <td className="num">
                    {owner && m.id !== me.id && (
                      <button
                        className="btn small danger"
                        onClick={() => setRemove(m)}
                      >
                        Remove
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {remove && (
        <Confirm
          title={"Remove " + remove.name + "?"}
          body="They become a normal customer account and can no longer open the console."
          yes="Remove access"
          danger
          onNo={() => setRemove(null)}
          onYes={() => {
            const who = remove.email;
            setRemove(null);
            void setAccess(who, "customer", "Access removed");
          }}
        />
      )}
    </div>
  );
}
