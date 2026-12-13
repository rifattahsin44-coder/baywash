import { useEffect, useMemo, useRef, useState } from "react";
import { db, rows } from "../supabase";
import { Icon, Skeleton, useSaver } from "../ui";

/** What the customer app shows on its first screen. Empty = built-in default. */
type Landing = {
  headline_en?: string;
  headline_ar?: string;
  body_en?: string;
  body_ar?: string;
  perks_en?: string[];
  perks_ar?: string[];
  hero_url?: string;
};
const defaults = {
  headline_en: "A clean car,\nright where you park.",
  headline_ar: "سيارة نظيفة،\nحيث تركنها.",
  body_en: "Our team washes your car at your building's parking bay.",
  body_ar: "يغسل فريقنا سيارتك في موقفها داخل مبناك.",
  perks_en: "At your parking bay\nPay cash on service\nEnglish and Arabic",
  perks_ar: "في موقف سيارتك\nالدفع نقداً عند الخدمة\nالعربية والإنجليزية",
};
const MAX_PHOTO = 6 * 1024 * 1024;

/** Landing page text (English + Arabic) and the cover photo. */
export function Content() {
  const [value, setValue] = useState<Landing | null>(null);
  const [f, setF] = useState({ ...defaults, hero_url: "" });
  const [file, setFile] = useState<File | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const { busy, run } = useSaver();

  useEffect(() => {
    let active = true;
    void db
      .from("app_content")
      .select("value")
      .eq("key", "landing")
      .maybeSingle()
      .then((r) => {
        if (!active) return;
        const v = ((r.data?.value as Landing | undefined) ?? {}) as Landing;
        setValue(v);
        setF({
          headline_en: v.headline_en || defaults.headline_en,
          headline_ar: v.headline_ar || defaults.headline_ar,
          body_en: v.body_en || defaults.body_en,
          body_ar: v.body_ar || defaults.body_ar,
          perks_en: v.perks_en?.length
            ? v.perks_en.join("\n")
            : defaults.perks_en,
          perks_ar: v.perks_ar?.length
            ? v.perks_ar.join("\n")
            : defaults.perks_ar,
          hero_url: v.hero_url ?? "",
        });
      });
    return () => {
      active = false;
    };
  }, []);

  const preview = useMemo(
    () => (file ? URL.createObjectURL(file) : ""),
    [file],
  );
  useEffect(
    () => () => void (preview && URL.revokeObjectURL(preview)),
    [preview],
  );

  const pick = (x: File | undefined) => {
    if (!x) return;
    if (!/^image\/(jpeg|png|webp)$/.test(x.type))
      return alert("Please choose a JPG, PNG or WebP photo.");
    if (x.size > MAX_PHOTO)
      return alert("That photo is over 6 MB. Please choose a smaller one.");
    setFile(x);
  };

  const save = (resetPhoto = false) =>
    run(
      async () => {
        let hero = resetPhoto ? "" : f.hero_url;
        if (file && !resetPhoto) {
          const ext =
            file.type === "image/png"
              ? "png"
              : file.type === "image/webp"
                ? "webp"
                : "jpg";
          const path = `landing/hero-${Date.now()}.${ext}`;
          const up = await db.storage.from("content").upload(path, file, {
            contentType: file.type,
            cacheControl: "31536000",
          });
          if (up.error) throw up.error;
          hero = db.storage.from("content").getPublicUrl(path).data.publicUrl;
        }
        const lines = (s: string) =>
          s
            .split("\n")
            .map((x) => x.trim())
            .filter(Boolean)
            .slice(0, 4);
        const next: Landing = {
          headline_en: f.headline_en.trim(),
          headline_ar: f.headline_ar.trim(),
          body_en: f.body_en.trim(),
          body_ar: f.body_ar.trim(),
          perks_en: lines(f.perks_en),
          perks_ar: lines(f.perks_ar),
          hero_url: hero,
        };
        if (!next.headline_en || !next.headline_ar)
          throw new Error("The headline can't be empty.");
        rows(
          await db
            .from("app_content")
            .upsert({ key: "landing", value: next }, { onConflict: "key" }),
        );
        setF({ ...f, hero_url: hero });
        setValue(next);
        setFile(null);
      },
      resetPhoto
        ? "Original photo restored"
        : "Saved — customers see it next time they open the app",
    );

  if (!value) return <Skeleton n={3} h={120} />;
  const shown = preview || f.hero_url || "/icons/hero-default.jpg";

  return (
    <div className="stack" style={{ gap: 18, maxWidth: 1080 }}>
      <div
        className="grid"
        style={{
          gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))",
          alignItems: "start",
        }}
      >
        <div className="card stack">
          <h2>Cover photo</h2>
          <div
            className="photo-preview"
            style={{ backgroundImage: `url("${shown}")` }}
            aria-label="Cover photo preview"
          >
            <div className="photo-text">
              <b style={{ whiteSpace: "pre-line" }}>{f.headline_en}</b>
              <span>{f.body_en}</span>
            </div>
          </div>
          <input
            ref={input}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            hidden
            onChange={(e) => pick(e.target.files?.[0])}
          />
          <div className="row wrap">
            <button className="btn" onClick={() => input.current?.click()}>
              <Icon name="image" size={16} /> Choose new photo
            </button>
            {(f.hero_url || file) && (
              <button
                className="btn ghost"
                disabled={busy}
                onClick={() => (file ? setFile(null) : void save(true))}
              >
                {file ? "Cancel new photo" : "Use original photo"}
              </button>
            )}
          </div>
          <div className="small muted">
            Best: a tall photo (portrait), at least 1200 px high, JPG under 6
            MB. The top of the photo sits behind the logo, the bottom behind the
            headline.
          </div>
        </div>

        <div className="card stack">
          <h2>Text on the first screen</h2>
          <div
            className="grid"
            style={{
              gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
            }}
          >
            <label className="field">
              Headline (English)
              <textarea
                className="input"
                rows={2}
                maxLength={80}
                value={f.headline_en}
                onChange={(e) => setF({ ...f, headline_en: e.target.value })}
              />
            </label>
            <label className="field">
              Headline (Arabic)
              <textarea
                className="input"
                dir="rtl"
                rows={2}
                maxLength={80}
                value={f.headline_ar}
                onChange={(e) => setF({ ...f, headline_ar: e.target.value })}
              />
            </label>
            <label className="field">
              Line under it (English)
              <textarea
                className="input"
                rows={2}
                maxLength={140}
                value={f.body_en}
                onChange={(e) => setF({ ...f, body_en: e.target.value })}
              />
            </label>
            <label className="field">
              Line under it (Arabic)
              <textarea
                className="input"
                dir="rtl"
                rows={2}
                maxLength={140}
                value={f.body_ar}
                onChange={(e) => setF({ ...f, body_ar: e.target.value })}
              />
            </label>
            <label className="field">
              Ticks list (English, one per line, max 4)
              <textarea
                className="input"
                rows={4}
                value={f.perks_en}
                onChange={(e) => setF({ ...f, perks_en: e.target.value })}
              />
            </label>
            <label className="field">
              Ticks list (Arabic, one per line, max 4)
              <textarea
                className="input"
                dir="rtl"
                rows={4}
                value={f.perks_ar}
                onChange={(e) => setF({ ...f, perks_ar: e.target.value })}
              />
            </label>
          </div>
          <div className="small muted">
            Press Enter in the headline to start a new line.
          </div>
        </div>
      </div>
      <div className="row wrap">
        <button
          className="btn primary"
          disabled={busy}
          onClick={() => void save()}
        >
          {busy ? "Saving…" : "Save and publish to the app"}
        </button>
        <button
          className="btn ghost"
          disabled={busy}
          onClick={() => setF({ ...defaults, hero_url: f.hero_url })}
        >
          Reset text to original
        </button>
      </div>
    </div>
  );
}
