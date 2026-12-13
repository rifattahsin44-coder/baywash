import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";

// ------------------------------------------------------------------ icons
const paths: Record<string, string> = {
  today:
    "M8 2v3M16 2v3M3.5 9h17M5 5h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2Zm4 9 2 2 4-4",
  bookings: "M9 5h10M9 12h10M9 19h10M4.5 5h.01M4.5 12h.01M4.5 19h.01",
  customers:
    "M16 19v-1a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4v1M9.5 10a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM21 19v-1a4 4 0 0 0-3-3.87M15 4.13a3 3 0 0 1 0 5.74",
  reports: "M4 20V10M10 20V4M16 20v-7M22 20H2",
  catalogue: "M3 7l9-4 9 4-9 4-9-4Zm0 5 9 4 9-4M3 17l9 4 9-4",
  areas:
    "M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21Zm0-8.5a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z",
  content: "M4 5h16v14H4zM4 15l4.5-4.5 4 4 2.5-2.5L20 17M15 9h.01",
  staff: "M12 3l7 3v5c0 4.4-3 8.3-7 10-4-1.7-7-5.6-7-10V6l7-3Zm-3 9 2 2 4-4",
  activity: "M3 12h4l3-8 4 16 3-8h4",
  more: "M5 12h.01M12 12h.01M19 12h.01",
  close: "M6 6l12 12M18 6 6 18",
  back: "M15 18l-6-6 6-6",
  search: "M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16Zm10 2-4.35-4.35",
  download: "M12 3v12m0 0 4-4m-4 4-4-4M4 19h16",
  plus: "M12 5v14M5 12h14",
  refresh: "M20 11a8 8 0 1 0-2.3 5.7M20 4v7h-7",
  logout: "M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4M10 17l5-5-5-5M15 12H3",
  image: "M4 5h16v14H4zM4 15l4.5-4.5 4 4 2.5-2.5L20 17M15 9h.01",
  map: "M9 4 3 6v14l6-2 6 2 6-2V4l-6 2-6-2Zm0 0v14m6-12v14",
};
export function Icon({ name, size = 20 }: { name: string; size?: number }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={paths[name] ?? ""} />
    </svg>
  );
}

// ------------------------------------------------------------------ toast
type Toast = { text: string; error?: boolean; id: number };
const ToastContext = createContext<(text: string, error?: boolean) => void>(
  () => undefined,
);
export function ToastProvider({ children }: { children: ReactNode }) {
  const [toast, setToast] = useState<Toast | null>(null);
  const timer = useRef<number | undefined>(undefined);
  const show = useCallback((text: string, error = false) => {
    window.clearTimeout(timer.current);
    setToast({ text, error, id: Date.now() });
    timer.current = window.setTimeout(
      () => setToast(null),
      error ? 5200 : 2600,
    );
  }, []);
  return (
    <ToastContext.Provider value={show}>
      {children}
      {toast && (
        <div
          key={toast.id}
          role="status"
          className={"toast" + (toast.error ? " error" : "")}
        >
          {toast.text}
        </div>
      )}
    </ToastContext.Provider>
  );
}
export const useToast = () => useContext(ToastContext);

/** Turns database messages into plain sentences for staff. */
export function friendly(e: unknown) {
  const m = e instanceof Error ? e.message : String(e);
  if (/Staff only|42501|permission denied|row-level security/i.test(m))
    return "Your account doesn't have permission to do that.";
  if (/Failed to fetch|NetworkError|network/i.test(m))
    return "No connection. Check the internet and try again.";
  if (/duplicate key/i.test(m)) return "That name or code is already used.";
  return m.replace(/^error:\s*/i, "");
}

// ------------------------------------------------------------- small parts
export function Switch({
  on,
  onChange,
  label,
}: {
  on: boolean;
  onChange: (on: boolean) => void;
  label: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={label}
      className={"switch" + (on ? " on" : "")}
      onClick={() => onChange(!on)}
    />
  );
}

export function Skeleton({ h = 72, n = 3 }: { h?: number; n?: number }) {
  return (
    <div className="stack" aria-busy="true" aria-label="Loading">
      {Array.from({ length: n }, (_, i) => (
        <div
          key={i}
          className="skeleton"
          style={{ height: h, opacity: 1 - i * 0.2 }}
        />
      ))}
    </div>
  );
}

export function Empty({
  title,
  children,
}: {
  title: string;
  children?: ReactNode;
}) {
  return (
    <div className="empty">
      <h3 style={{ color: "var(--ink)" }}>{title}</h3>
      {children && <p className="small">{children}</p>}
    </div>
  );
}

export function Drawer({
  title,
  subtitle,
  onClose,
  children,
  actions,
}: {
  title: string;
  subtitle?: string;
  onClose: () => void;
  children: ReactNode;
  actions?: ReactNode;
}) {
  useEffect(() => {
    const key = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", key);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", key);
      document.body.style.overflow = prev;
    };
  }, [onClose]);
  return (
    <>
      <div className="overlay" onClick={onClose} />
      <aside
        className="drawer"
        role="dialog"
        aria-modal="true"
        aria-label={title}
      >
        <header>
          <button
            className="btn ghost small"
            onClick={onClose}
            aria-label="Close"
          >
            <Icon name="close" />
          </button>
          <div className="grow">
            <h2 style={{ fontSize: 18 }}>{title}</h2>
            {subtitle && <div className="muted small">{subtitle}</div>}
          </div>
          {actions}
        </header>
        <div className="body">{children}</div>
      </aside>
    </>
  );
}

/** A yes/no question before anything that is hard to undo. */
export function Confirm({
  title,
  body,
  yes,
  danger,
  onYes,
  onNo,
  children,
}: {
  title: string;
  body: string;
  yes: string;
  danger?: boolean;
  onYes: () => void;
  onNo: () => void;
  children?: ReactNode;
}) {
  return (
    <>
      <div className="overlay modal-overlay" onClick={onNo} />
      <div
        className="modal"
        role="alertdialog"
        aria-modal="true"
        aria-label={title}
      >
        <div className="stack">
          <h2>{title}</h2>
          <p className="muted" style={{ margin: 0 }}>
            {body}
          </p>
          {children}
          <div
            className="row"
            style={{ justifyContent: "flex-end", marginTop: 6 }}
          >
            <button className="btn" onClick={onNo}>
              Keep it
            </button>
            <button
              className={"btn " + (danger ? "danger solid" : "primary")}
              onClick={onYes}
            >
              {yes}
            </button>
          </div>
        </div>
      </div>
    </>
  );
}

/** Runs a save once at a time and reports the result. */
export function useSaver() {
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const run = useCallback(
    async (fn: () => Promise<unknown>, done = "Saved") => {
      if (busy) return false;
      setBusy(true);
      try {
        await fn();
        if (done) toast(done);
        return true;
      } catch (e) {
        toast(friendly(e), true);
        return false;
      } finally {
        setBusy(false);
      }
    },
    [busy, toast],
  );
  return { busy, run };
}
