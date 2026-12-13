import { useEffect, useState } from "react";
import { db, rows } from "../supabase";
import { money, sizeName, sizes } from "../format";
import { Confirm, Icon, Skeleton, Switch, useSaver } from "../ui";

type Service = {
  id: string;
  name_en: string;
  name_ar: string;
  tagline_en: string;
  tagline_ar: string;
  includes_en: string[];
  includes_ar: string[];
  minutes: number;
  popular: boolean;
  active: boolean;
  sort: number;
};
type Addon = {
  id: string;
  name_en: string;
  name_ar: string;
  description_en: string;
  description_ar: string;
  unit_en: string;
  unit_ar: string;
  minutes: number;
  active: boolean;
  sort: number;
};
type Price = { size: string; fils: number };
type Data = {
  services: Service[];
  addons: Addon[];
  servicePrices: (Price & { service_id: string })[];
  addonPrices: (Price & { addon_id: string })[];
  included: { service_id: string; addon_id: string }[];
};

const slug = (s: string) =>
  s
    .toLowerCase()
    .replace(/&/g, "and")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 40) || "item";
const toFils = (aed: string) =>
  aed.trim() === "" ? null : Math.round(Number(aed) * 100);
const toAed = (fils: number | undefined) =>
  fils == null ? "" : String(fils / 100);

/** Packages, add-ons and their prices per car size: live in the app on save. */
export function Catalogue() {
  const [data, setData] = useState<Data | null>(null);
  const [tick, setTick] = useState(0);
  const [tab, setTab] = useState<"packages" | "addons">("packages");
  const [open, setOpen] = useState<string | null>(null);
  const reload = () => setTick((n) => n + 1);

  useEffect(() => {
    let active = true;
    Promise.all([
      db.from("services").select("*").order("sort"),
      db.from("addons").select("*").order("sort"),
      db.from("service_prices").select("*"),
      db.from("addon_prices").select("*"),
      db.from("service_included_addons").select("*"),
    ])
      .then(([s, a, sp, ap, inc]) => {
        if (!active) return;
        setData({
          services: rows(s) as Service[],
          addons: rows(a) as Addon[],
          servicePrices: rows(sp) as Data["servicePrices"],
          addonPrices: rows(ap) as Data["addonPrices"],
          included: rows(inc) as Data["included"],
        });
      })
      .then(undefined, () => undefined);
    return () => {
      active = false;
    };
  }, [tick]);

  if (!data) return <Skeleton n={4} h={90} />;
  return (
    <div className="stack" style={{ gap: 16, maxWidth: 980 }}>
      <div className="row wrap">
        <div className="chips">
          <button
            className={"chip" + (tab === "packages" ? " on" : "")}
            onClick={() => setTab("packages")}
          >
            Packages ({data.services.filter((s) => s.active).length} live)
          </button>
          <button
            className={"chip" + (tab === "addons" ? " on" : "")}
            onClick={() => setTab("addons")}
          >
            Add-ons ({data.addons.filter((a) => a.active).length} live)
          </button>
        </div>
        <span className="muted small">
          Changes show in the customer app as soon as you save. Prices include
          5% VAT.
        </span>
      </div>

      {tab === "packages" ? (
        <>
          {data.services.map((s) => (
            <PackageEditor
              key={s.id + tick}
              s={s}
              data={data}
              open={open === s.id}
              toggle={() => setOpen(open === s.id ? null : s.id)}
              saved={reload}
            />
          ))}
          <NewItem
            label="Add a package"
            onCreate={async (name) => {
              const id = slug(name);
              rows(
                await db.from("services").insert({
                  id,
                  name_en: name,
                  name_ar: name,
                  includes_en: [],
                  includes_ar: [],
                  minutes: 45,
                  active: false,
                  sort: (data.services.at(-1)?.sort ?? 0) + 10,
                }),
              );
              setOpen(id);
              reload();
            }}
          />
        </>
      ) : (
        <>
          {data.addons.map((a) => (
            <AddonEditor
              key={a.id + tick}
              a={a}
              data={data}
              open={open === a.id}
              toggle={() => setOpen(open === a.id ? null : a.id)}
              saved={reload}
            />
          ))}
          <NewItem
            label="Add an add-on"
            onCreate={async (name) => {
              const id = slug(name);
              rows(
                await db.from("addons").insert({
                  id,
                  name_en: name,
                  name_ar: name,
                  minutes: 15,
                  active: false,
                  sort: (data.addons.at(-1)?.sort ?? 0) + 10,
                }),
              );
              setOpen(id);
              reload();
            }}
          />
        </>
      )}
    </div>
  );
}

function NewItem({
  label,
  onCreate,
}: {
  label: string;
  onCreate: (name: string) => Promise<void>;
}) {
  const [name, setName] = useState("");
  const { busy, run } = useSaver();
  return (
    <div className="card flat row wrap">
      <input
        className="input grow"
        style={{ minWidth: 220 }}
        placeholder="Name in English, e.g. Interior Deep Clean"
        value={name}
        onChange={(e) => setName(e.target.value)}
      />
      <button
        className="btn primary"
        disabled={busy || name.trim().length < 3}
        onClick={() =>
          void run(
            () => onCreate(name.trim()),
            "Created (switched off until you finish it)",
          ).then((ok) => ok && setName(""))
        }
      >
        <Icon name="plus" size={16} /> {label}
      </button>
    </div>
  );
}

function Header({
  title,
  sub,
  active,
  open,
  toggle,
}: {
  title: string;
  sub: string;
  active: boolean;
  open: boolean;
  toggle: () => void;
}) {
  return (
    <button
      className="row"
      style={{
        width: "100%",
        border: 0,
        background: "none",
        cursor: "pointer",
        textAlign: "left",
        padding: 0,
      }}
      onClick={toggle}
      aria-expanded={open}
    >
      <div className="grow">
        <h3>{title}</h3>
        <div className="small muted">{sub}</div>
      </div>
      <span className={"badge" + (active ? " completed" : " grey")}>
        {active ? "Live" : "Off"}
      </span>
      <span
        className="muted"
        style={{ fontSize: 20, transform: open ? "rotate(90deg)" : "none" }}
      >
        ›
      </span>
    </button>
  );
}

function PriceGrid({
  prices,
  setPrices,
}: {
  prices: Record<string, string>;
  setPrices: (p: Record<string, string>) => void;
}) {
  return (
    <div
      className="grid"
      style={{ gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))" }}
    >
      {sizes.map((z) => (
        <label key={z} className="field">
          {sizeName[z]} (AED)
          <input
            className="input"
            inputMode="decimal"
            placeholder="Not offered"
            value={prices[z] ?? ""}
            onChange={(e) =>
              setPrices({
                ...prices,
                [z]: e.target.value.replace(/[^0-9.]/g, ""),
              })
            }
          />
        </label>
      ))}
    </div>
  );
}

function PackageEditor({
  s,
  data,
  open,
  toggle,
  saved,
}: {
  s: Service;
  data: Data;
  open: boolean;
  toggle: () => void;
  saved: () => void;
}) {
  const [f, setF] = useState({
    ...s,
    tagline_en: s.tagline_en ?? "",
    tagline_ar: s.tagline_ar ?? "",
    inc_en: (s.includes_en ?? []).join("\n"),
    inc_ar: (s.includes_ar ?? []).join("\n"),
  });
  const start = Object.fromEntries(
    data.servicePrices
      .filter((p) => p.service_id === s.id)
      .map((p) => [p.size, toAed(p.fils)]),
  );
  const [prices, setPrices] = useState<Record<string, string>>(start);
  const [inc, setInc] = useState(
    data.included.filter((i) => i.service_id === s.id).map((i) => i.addon_id),
  );
  const { busy, run } = useSaver();
  const from = Math.min(
    ...data.servicePrices
      .filter((p) => p.service_id === s.id)
      .map((p) => p.fils),
  );

  const save = () =>
    run(async () => {
      if (!f.name_en.trim()) throw new Error("Give the package a name.");
      if (!(f.minutes >= 5 && f.minutes <= 600))
        throw new Error("Duration must be 5–600 minutes.");
      rows(
        await db
          .from("services")
          .update({
            name_en: f.name_en.trim(),
            name_ar: f.name_ar.trim() || f.name_en.trim(),
            tagline_en: f.tagline_en.trim(),
            tagline_ar: f.tagline_ar.trim(),
            includes_en: f.inc_en
              .split("\n")
              .map((x) => x.trim())
              .filter(Boolean),
            includes_ar: f.inc_ar
              .split("\n")
              .map((x) => x.trim())
              .filter(Boolean),
            minutes: f.minutes,
            popular: f.popular,
            active: f.active,
            sort: f.sort,
          })
          .eq("id", s.id),
      );
      for (const z of sizes) {
        const fils = toFils(prices[z] ?? "");
        if (fils != null && !(fils > 0 && fils < 10000000))
          throw new Error(sizeName[z] + " price is not valid.");
        if (fils == null)
          rows(
            await db
              .from("service_prices")
              .delete()
              .eq("service_id", s.id)
              .eq("size", z),
          );
        else
          rows(
            await db
              .from("service_prices")
              .upsert(
                { service_id: s.id, size: z, fils },
                { onConflict: "service_id,size" },
              ),
          );
      }
      const was = data.included
        .filter((i) => i.service_id === s.id)
        .map((i) => i.addon_id);
      for (const a of was.filter((x) => !inc.includes(x)))
        rows(
          await db
            .from("service_included_addons")
            .delete()
            .eq("service_id", s.id)
            .eq("addon_id", a),
        );
      for (const a of inc.filter((x) => !was.includes(x)))
        rows(
          await db
            .from("service_included_addons")
            .insert({ service_id: s.id, addon_id: a }),
        );
      saved();
    }, f.name_en + " saved — live in the app");

  return (
    <div className="card">
      <Header
        title={s.name_en + (s.popular ? "  ★" : "")}
        sub={`${s.minutes} min · from ${Number.isFinite(from) ? money(from) : "no price yet"}`}
        active={s.active}
        open={open}
        toggle={toggle}
      />
      {open && (
        <div className="stack" style={{ marginTop: 16 }}>
          <div className="row wrap">
            <span className="row small">
              <Switch
                on={f.active}
                onChange={(v) => setF({ ...f, active: v })}
                label="Live in app"
              />{" "}
              Live in app
            </span>
            <span className="row small">
              <Switch
                on={f.popular}
                onChange={(v) => setF({ ...f, popular: v })}
                label="Popular badge"
              />{" "}
              “Popular” badge
            </span>
            <label className="field" style={{ width: 130 }}>
              Duration (min)
              <input
                className="input"
                type="number"
                min={5}
                max={600}
                value={f.minutes}
                onChange={(e) =>
                  setF({ ...f, minutes: Number(e.target.value) })
                }
              />
            </label>
            <label className="field" style={{ width: 110 }}>
              Order
              <input
                className="input"
                type="number"
                value={f.sort}
                onChange={(e) => setF({ ...f, sort: Number(e.target.value) })}
              />
            </label>
          </div>
          <div
            className="grid"
            style={{
              gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))",
            }}
          >
            <label className="field">
              Name (English)
              <input
                className="input"
                value={f.name_en}
                onChange={(e) => setF({ ...f, name_en: e.target.value })}
              />
            </label>
            <label className="field">
              Name (Arabic)
              <input
                className="input"
                dir="rtl"
                value={f.name_ar}
                onChange={(e) => setF({ ...f, name_ar: e.target.value })}
              />
            </label>
            <label className="field">
              Tagline (English)
              <input
                className="input"
                value={f.tagline_en}
                onChange={(e) => setF({ ...f, tagline_en: e.target.value })}
              />
            </label>
            <label className="field">
              Tagline (Arabic)
              <input
                className="input"
                dir="rtl"
                value={f.tagline_ar}
                onChange={(e) => setF({ ...f, tagline_ar: e.target.value })}
              />
            </label>
            <label className="field">
              What&apos;s included (English, one per line)
              <textarea
                className="input"
                value={f.inc_en}
                onChange={(e) => setF({ ...f, inc_en: e.target.value })}
              />
            </label>
            <label className="field">
              What&apos;s included (Arabic, one per line)
              <textarea
                className="input"
                dir="rtl"
                value={f.inc_ar}
                onChange={(e) => setF({ ...f, inc_ar: e.target.value })}
              />
            </label>
          </div>
          <div>
            <div className="section-title">
              Price per car size (incl. VAT) — leave empty if not offered
            </div>
            <PriceGrid prices={prices} setPrices={setPrices} />
          </div>
          <div>
            <div className="section-title">
              Add-ons already included in this package (shown as “Included”,
              never charged)
            </div>
            <div className="chips">
              {data.addons.map((a) => (
                <button
                  key={a.id}
                  className={"chip" + (inc.includes(a.id) ? " on" : "")}
                  onClick={() =>
                    setInc(
                      inc.includes(a.id)
                        ? inc.filter((x) => x !== a.id)
                        : [...inc, a.id],
                    )
                  }
                >
                  {a.name_en}
                </button>
              ))}
            </div>
          </div>
          <div className="row">
            <button
              className="btn primary"
              disabled={busy}
              onClick={() => void save()}
            >
              {busy ? "Saving…" : "Save package"}
            </button>
            <span className="small muted">
              Existing bookings keep the price they were booked at.
            </span>
          </div>
        </div>
      )}
    </div>
  );
}

function AddonEditor({
  a,
  data,
  open,
  toggle,
  saved,
}: {
  a: Addon;
  data: Data;
  open: boolean;
  toggle: () => void;
  saved: () => void;
}) {
  const [f, setF] = useState({
    ...a,
    description_en: a.description_en ?? "",
    description_ar: a.description_ar ?? "",
    unit_en: a.unit_en ?? "",
    unit_ar: a.unit_ar ?? "",
  });
  const [prices, setPrices] = useState<Record<string, string>>(
    Object.fromEntries(
      data.addonPrices
        .filter((p) => p.addon_id === a.id)
        .map((p) => [p.size, toAed(p.fils)]),
    ),
  );
  const [ask, setAsk] = useState(false);
  const { busy, run } = useSaver();
  const from = Math.min(
    ...data.addonPrices.filter((p) => p.addon_id === a.id).map((p) => p.fils),
  );

  const save = () =>
    run(async () => {
      if (!f.name_en.trim()) throw new Error("Give the add-on a name.");
      rows(
        await db
          .from("addons")
          .update({
            name_en: f.name_en.trim(),
            name_ar: f.name_ar.trim() || f.name_en.trim(),
            description_en: f.description_en.trim(),
            description_ar: f.description_ar.trim(),
            unit_en: f.unit_en.trim(),
            unit_ar: f.unit_ar.trim(),
            minutes: f.minutes,
            active: f.active,
            sort: f.sort,
          })
          .eq("id", a.id),
      );
      for (const z of sizes) {
        const fils = toFils(prices[z] ?? "");
        if (fils == null)
          rows(
            await db
              .from("addon_prices")
              .delete()
              .eq("addon_id", a.id)
              .eq("size", z),
          );
        else
          rows(
            await db
              .from("addon_prices")
              .upsert(
                { addon_id: a.id, size: z, fils },
                { onConflict: "addon_id,size" },
              ),
          );
      }
      saved();
    }, f.name_en + " saved — live in the app");

  return (
    <div className="card">
      <Header
        title={a.name_en}
        sub={`+${a.minutes} min · from ${Number.isFinite(from) ? money(from) : "no price yet"}`}
        active={a.active}
        open={open}
        toggle={toggle}
      />
      {open && (
        <div className="stack" style={{ marginTop: 16 }}>
          <div className="row wrap">
            <span className="row small">
              <Switch
                on={f.active}
                onChange={(v) => (v ? setF({ ...f, active: v }) : setAsk(true))}
                label="Live in app"
              />{" "}
              Live in app
            </span>
            <label className="field" style={{ width: 130 }}>
              Extra time (min)
              <input
                className="input"
                type="number"
                min={0}
                max={300}
                value={f.minutes}
                onChange={(e) =>
                  setF({ ...f, minutes: Number(e.target.value) })
                }
              />
            </label>
            <label className="field" style={{ width: 110 }}>
              Order
              <input
                className="input"
                type="number"
                value={f.sort}
                onChange={(e) => setF({ ...f, sort: Number(e.target.value) })}
              />
            </label>
          </div>
          <div
            className="grid"
            style={{
              gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))",
            }}
          >
            <label className="field">
              Name (English)
              <input
                className="input"
                value={f.name_en}
                onChange={(e) => setF({ ...f, name_en: e.target.value })}
              />
            </label>
            <label className="field">
              Name (Arabic)
              <input
                className="input"
                dir="rtl"
                value={f.name_ar}
                onChange={(e) => setF({ ...f, name_ar: e.target.value })}
              />
            </label>
            <label className="field">
              Description (English)
              <textarea
                className="input"
                value={f.description_en}
                onChange={(e) => setF({ ...f, description_en: e.target.value })}
              />
            </label>
            <label className="field">
              Description (Arabic)
              <textarea
                className="input"
                dir="rtl"
                value={f.description_ar}
                onChange={(e) => setF({ ...f, description_ar: e.target.value })}
              />
            </label>
            <label className="field">
              Price note (English), e.g. “per area”
              <input
                className="input"
                value={f.unit_en}
                onChange={(e) => setF({ ...f, unit_en: e.target.value })}
              />
            </label>
            <label className="field">
              Price note (Arabic)
              <input
                className="input"
                dir="rtl"
                value={f.unit_ar}
                onChange={(e) => setF({ ...f, unit_ar: e.target.value })}
              />
            </label>
          </div>
          <div>
            <div className="section-title">
              Price per car size (incl. VAT) — leave empty if not offered
            </div>
            <PriceGrid prices={prices} setPrices={setPrices} />
          </div>
          <button
            className="btn primary"
            style={{ alignSelf: "flex-start" }}
            disabled={busy}
            onClick={() => void save()}
          >
            {busy ? "Saving…" : "Save add-on"}
          </button>
        </div>
      )}
      {ask && (
        <Confirm
          title={"Switch off " + a.name_en + "?"}
          body="Customers won't see it after you save. Past bookings keep it."
          yes="Switch off"
          onNo={() => setAsk(false)}
          onYes={() => {
            setAsk(false);
            setF({ ...f, active: false });
          }}
        />
      )}
    </div>
  );
}
