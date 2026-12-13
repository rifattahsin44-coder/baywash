import { useEffect, useState, type ReactNode } from "react";
import type { Session } from "@supabase/supabase-js";
import { configured, db } from "./supabase";
import { Icon, Skeleton, friendly } from "./ui";
import { Today } from "./pages/Today";
import { Bookings } from "./pages/Bookings";
import { Customers } from "./pages/Customers";
import { Reports } from "./pages/Reports";
import { Catalogue } from "./pages/Catalogue";
import { Areas } from "./pages/Areas";
import { Content } from "./pages/Content";
import { Staff } from "./pages/Staff";
import { Activity } from "./pages/Activity";

export type Me = { id: string; name: string; email: string; role: string };
type Page =
  | "today"
  | "bookings"
  | "customers"
  | "reports"
  | "catalogue"
  | "areas"
  | "content"
  | "staff"
  | "activity";
const pages: { id: Page; label: string; icon: string; group: string }[] = [
  { id: "today", label: "Today", icon: "today", group: "Operations" },
  { id: "bookings", label: "Bookings", icon: "bookings", group: "Operations" },
  {
    id: "customers",
    label: "Customers",
    icon: "customers",
    group: "Operations",
  },
  { id: "reports", label: "Reports", icon: "reports", group: "Business" },
  {
    id: "catalogue",
    label: "Packages & prices",
    icon: "catalogue",
    group: "Edit the app",
  },
  {
    id: "areas",
    label: "Areas, teams & hours",
    icon: "areas",
    group: "Edit the app",
  },
  {
    id: "content",
    label: "App content",
    icon: "content",
    group: "Edit the app",
  },
  { id: "staff", label: "Staff access", icon: "staff", group: "Admin" },
  { id: "activity", label: "Activity log", icon: "activity", group: "Admin" },
];
const phoneTabs: Page[] = ["today", "bookings", "reports", "catalogue"];

const fromHash = (): Page => {
  const h = window.location.hash.replace("#/", "") as Page;
  return pages.some((p) => p.id === h) ? h : "today";
};

export function App() {
  const [session, setSession] = useState<Session | null | undefined>(undefined);
  const [me, setMe] = useState<Me | null | undefined>(undefined);
  const [page, setPage] = useState<Page>(fromHash);
  const [more, setMore] = useState(false);

  useEffect(() => {
    void db.auth.getSession().then(({ data }) => setSession(data.session));
    const { data } = db.auth.onAuthStateChange((_e, s) => setSession(s));
    const hash = () => setPage(fromHash());
    window.addEventListener("hashchange", hash);
    return () => {
      data.subscription.unsubscribe();
      window.removeEventListener("hashchange", hash);
    };
  }, []);

  const userId = session?.user.id;
  useEffect(() => {
    if (!userId) return;
    let active = true;
    void db.rpc("staff_me").then((r) => {
      if (!active) return;
      const row = (r.data as Me[] | null)?.[0];
      setMe(
        row && (row.role === "admin" || row.role === "manager") ? row : null,
      );
    });
    return () => {
      active = false;
    };
  }, [userId]);

  const go = (p: Page) => {
    window.history.pushState(null, "", "#/" + p);
    setPage(p);
    setMore(false);
  };

  if (!configured)
    return (
      <Centered>
        <h2>Console not configured</h2>
        <p className="muted">
          Add VITE_SUPABASE_PUBLISHABLE_KEY in Netlify, then redeploy.
        </p>
      </Centered>
    );
  if (session === undefined || (session && me === undefined))
    return (
      <Centered>
        <Skeleton n={2} h={56} />
      </Centered>
    );
  if (!session) return <SignIn />;
  if (!me)
    return (
      <Centered>
        <h2>No console access</h2>
        <p className="muted">
          {session.user.email} is a customer account. Ask the owner to give it
          Manager access in Staff access, then sign in again.
        </p>
        <button className="btn" onClick={() => void db.auth.signOut()}>
          Sign out
        </button>
      </Centered>
    );

  const current = pages.find((p) => p.id === page)!;
  const view: Record<Page, ReactNode> = {
    today: <Today />,
    bookings: <Bookings />,
    customers: <Customers />,
    reports: <Reports />,
    catalogue: <Catalogue />,
    areas: <Areas />,
    content: <Content />,
    staff: <Staff me={me} />,
    activity: <Activity />,
  };

  return (
    <div className="shell">
      <nav className="sidebar" aria-label="Console">
        <div className="brand">
          <img src="/icons/icon-192.png" alt="" />
          <div>
            <b>BayWash</b>
            <span>Console</span>
          </div>
        </div>
        {pages.map((p, i) => (
          <div key={p.id}>
            {(i === 0 || pages[i - 1]!.group !== p.group) && (
              <div className="nav-group">{p.group}</div>
            )}
            <button
              className={"nav-item" + (p.id === page ? " on" : "")}
              aria-current={p.id === page ? "page" : undefined}
              onClick={() => go(p.id)}
            >
              <Icon name={p.icon} />
              {p.label}
            </button>
          </div>
        ))}
        <div className="me">
          <div style={{ fontWeight: 600 }}>{me.name}</div>
          <div className="muted small">
            {me.role === "admin" ? "Owner" : "Manager"} · {me.email}
          </div>
          <button
            className="btn small ghost"
            style={{ marginTop: 8, paddingLeft: 0 }}
            onClick={() => void db.auth.signOut()}
          >
            <Icon name="logout" size={16} /> Sign out
          </button>
        </div>
      </nav>

      <div className="main">
        <header className="topbar">
          <img
            className="hide-desktop"
            src="/icons/icon-192.png"
            alt=""
            style={{ width: 30, height: 30, borderRadius: 9 }}
          />
          <h1 className="grow">{current.label}</h1>
          <span className="row small muted" title="Updates live">
            <span className="live-dot" />{" "}
            <span className="hide-mobile">Live</span>
          </span>
        </header>
        <main className="content" key={page}>
          {view[page]}
        </main>
      </div>

      <nav className="tabbar hide-desktop" aria-label="Console">
        {phoneTabs.map((id) => {
          const p = pages.find((x) => x.id === id)!;
          return (
            <button
              key={id}
              className={"tab" + (id === page ? " on" : "")}
              onClick={() => go(id)}
            >
              <Icon name={p.icon} />
              {id === "catalogue" ? "Prices" : p.label}
            </button>
          );
        })}
        <button
          className={"tab" + (!phoneTabs.includes(page) ? " on" : "")}
          onClick={() => setMore(true)}
        >
          <Icon name="more" />
          More
        </button>
      </nav>
      {more && (
        <>
          <div className="overlay" onClick={() => setMore(false)} />
          <div
            className="card"
            style={{
              position: "fixed",
              left: 12,
              right: 12,
              bottom: "calc(84px + var(--safe-bottom))",
              zIndex: 41,
              padding: 8,
            }}
          >
            {pages
              .filter((p) => !phoneTabs.includes(p.id))
              .map((p) => (
                <button
                  key={p.id}
                  className={"nav-item" + (p.id === page ? " on" : "")}
                  onClick={() => go(p.id)}
                >
                  <Icon name={p.icon} />
                  {p.label}
                </button>
              ))}
            <button className="nav-item" onClick={() => void db.auth.signOut()}>
              <Icon name="logout" />
              Sign out ({me.email})
            </button>
          </div>
        </>
      )}
    </div>
  );
}

function Centered({ children }: { children: ReactNode }) {
  return (
    <div
      style={{
        minHeight: "100%",
        display: "grid",
        placeItems: "center",
        padding: 24,
      }}
    >
      <div
        className="card stack"
        style={{ width: "min(420px, 100%)", padding: 28 }}
      >
        {children}
      </div>
    </div>
  );
}

function SignIn() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const submit = async () => {
    if (busy) return;
    setBusy(true);
    setError("");
    const { error: e } = await db.auth.signInWithPassword({
      email: email.trim(),
      password,
    });
    setBusy(false);
    if (e)
      setError(
        /invalid/i.test(e.message)
          ? "Email or password is not right."
          : /confirm/i.test(e.message)
            ? "Confirm your email first, then sign in."
            : friendly(e),
      );
  };
  const google = async () => {
    setError("");
    const { error: e } = await db.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: window.location.origin + "/" },
    });
    if (e) setError(friendly(e));
  };
  return (
    <Centered>
      <div className="row">
        <img
          src="/icons/icon-192.png"
          alt=""
          style={{ width: 44, height: 44, borderRadius: 12 }}
        />
        <div>
          <h2>BayWash Console</h2>
          <div className="muted small">For owners and managers</div>
        </div>
      </div>
      <button
        className="btn"
        style={{ minHeight: 48 }}
        onClick={() => void google()}
      >
        <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
          <path
            fill="#FFC107"
            d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"
          />
          <path
            fill="#FF3D00"
            d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"
          />
          <path
            fill="#4CAF50"
            d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z"
          />
          <path
            fill="#1976D2"
            d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"
          />
        </svg>
        Continue with Google
      </button>
      <div className="row muted small">
        <span
          className="grow"
          style={{ height: 1, background: "var(--line)" }}
        />
        or with email
        <span
          className="grow"
          style={{ height: 1, background: "var(--line)" }}
        />
      </div>
      <form
        className="stack"
        onSubmit={(e) => {
          e.preventDefault();
          void submit();
        }}
      >
        <label className="field">
          Email
          <input
            className="input"
            type="email"
            autoComplete="username"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
        </label>
        <label className="field">
          Password
          <input
            className="input"
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
        </label>
        {error && (
          <div
            role="alert"
            className="small"
            style={{ color: "var(--danger)" }}
          >
            {error}
          </div>
        )}
        <button
          className="btn primary"
          style={{ minHeight: 48 }}
          disabled={busy}
        >
          {busy ? "Signing in…" : "Sign in"}
        </button>
      </form>
      <p className="muted small" style={{ margin: 0 }}>
        Staff accounts only. Every change is recorded in the activity log.
      </p>
    </Centered>
  );
}
