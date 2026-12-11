import { useState, useEffect } from "react";
import Animated, { ReduceMotion, ZoomIn } from "react-native-reanimated";
import MapView, { Marker } from "react-native-maps";
import {
  Platform,
  KeyboardAvoidingView,
  ScrollView,
  Text,
  TextInput,
  Pressable,
  Linking,
  View,
  ActivityIndicator,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import Storage from "expo-sqlite/kv-store";
import { Button, Theme, fonts, palettes, tokens } from "@baywash/ui";
import { createBackend, googleWebClientId } from "./backend/auth";

type Backend = ReturnType<typeof createBackend>;
type Vehicle = {
  id: string;
  make: string;
  model: string;
  plate: string;
  size: string;
};
type Address = {
  id: string;
  community_id: string;
  building: string;
  bay: string;
  parking_level: string | null;
  latitude: number | null;
  longitude: number | null;
};
type Named = { id: string; name_en: string; name_ar: string };
type Service = Named & {
  minutes: number;
  includes_en: string[];
  includes_ar: string[];
};
type Slot = { id: string; starts_at: string };
type Quote = {
  total_fils: number;
  vat_fils: number;
  net_fils: number;
  minutes: number;
};
type Receipt = {
  id: string;
  status?: string;
  service_id: string;
  starts_at: string;
  total_fils: number;
};
type Step =
  | "browse"
  | "garage"
  | "services"
  | "location"
  | "time"
  | "review"
  | "confirmed"
  | "history"
  | "auth";
const dubaiDay = (offset: number) =>
  new Date(Date.now() + 4 * 3600000 + offset * 86400000)
    .toISOString()
    .slice(0, 10);
const blank = () => ({
  vehicle: "",
  address: "",
  service: "",
  extras: [] as string[],
  day: dubaiDay(1),
  slot: "",
  start: "",
  total: -1,
  request: "",
  step: "browse" as Step,
});
type Draft = ReturnType<typeof blank>;
const result = <T,>(value: {
  data: T | null;
  error: { message: string } | null;
}): T => {
  if (value.error) throw new Error(value.error.message);
  if (value.data === null) throw new Error("Missing response");
  return value.data;
};
let instance: Backend | undefined;
const resumeKey = "booking.resume";
// Screens with an action in flight; a second tap is ignored until it settles.
const running = new WeakSet<object>();
const journey = ["garage", "services", "location", "time", "review"] as const;
const previous: Record<Exclude<Step, "browse">, Step> = {
  garage: "browse",
  services: "garage",
  location: "services",
  time: "location",
  review: "time",
  confirmed: "history",
  history: "browse",
  auth: "browse",
};
function Tick({ color, ink }: { color: string; ink: string }) {
  return (
    <View
      accessible={false}
      style={{
        width: 24,
        height: 24,
        borderRadius: 12,
        backgroundColor: color,
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <View
        style={{
          width: 10,
          height: 5,
          marginTop: -2,
          borderLeftWidth: 2,
          borderBottomWidth: 2,
          borderColor: ink,
          transform: [{ rotate: "-45deg" }],
        }}
      />
    </View>
  );
}
export function Booking({
  dark,
  ar,
  close,
}: {
  dark: boolean;
  ar: boolean;
  close: () => void;
}) {
  const [backend] = useState(() => {
    try {
      return (instance ??= createBackend(Storage));
    } catch {
      return null;
    }
  });
  const [user, setUser] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    if (!backend) return;
    const sub = backend.client.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user.id ?? null);
      setReady(true);
    });
    return () => sub.data.subscription.unsubscribe();
  }, [backend]);
  const c = palettes[dark ? "dark" : "light"];
  return (
    <SafeAreaView
      style={{
        flex: 1,
        backgroundColor: c.background,
        direction: ar ? "rtl" : "ltr",
      }}
    >
      {!backend ? (
        <Text style={{ padding: 24, color: c.text, fontFamily: fonts.regular }}>
          {ar
            ? "يجب إعداد اتصال Supabase لهذا الإصدار."
            : "This build needs the Supabase URL and publishable key."}
        </Text>
      ) : !ready ? (
        <ActivityIndicator color={c.accent} style={{ marginTop: 48 }} />
      ) : (
        <Theme.Provider value={dark ? "dark" : "light"}>
          <Flow key={user ?? "guest"} {...{ backend, user, ar, dark, close }} />
        </Theme.Provider>
      )}
    </SafeAreaView>
  );
}

function Flow({
  backend,
  user,
  ar,
  dark,
  close,
}: {
  backend: Backend;
  user: string | null;
  ar: boolean;
  dark: boolean;
  close: () => void;
}) {
  const db = backend.client,
    c = palettes[dark ? "dark" : "light"];
  const t = (en: string, arabic: string) => (ar ? arabic : en);
  const name = (row: Named) => (ar ? row.name_ar : row.name_en);
  const money = (fils: number) =>
    new Intl.NumberFormat(ar ? "ar-AE" : "en-AE", {
      style: "currency",
      currency: "AED",
      minimumFractionDigits: fils % 100 === 0 ? 0 : 2,
      maximumFractionDigits: 2,
    }).format(fils / 100);
  const time = (date: string) =>
    new Intl.DateTimeFormat(ar ? "ar-AE" : "en-GB", {
      timeZone: "Asia/Dubai",
      day: "numeric",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date(date));
  const sizes = ["sedan", "suv", "large_suv", "bike"] as const;
  const sizeName = (size: string) =>
    ({
      sedan: t("Sedan", "سيدان"),
      suv: t("SUV", "دفع رباعي"),
      large_suv: t("Large SUV", "دفع رباعي كبير"),
      bike: t("Motorbike", "دراجة نارية"),
    })[size] ?? size;
  const sizeHint = (size: string) =>
    ({
      sedan: t("Saloons and hatchbacks", "سيدان وهاتشباك"),
      suv: t("Crossovers and mid-size SUVs", "كروس أوفر ودفع رباعي متوسط"),
      large_suv: t("7-seaters and large 4x4s", "7 مقاعد ودفع رباعي كبير"),
      bike: t("Scooters and motorbikes", "سكوتر ودراجات نارية"),
    })[size] ?? "";
  const statusName = (status: string) =>
    ({
      confirmed: t("Confirmed", "مؤكد"),
      assigned: t("Team assigned", "تم تعيين الفريق"),
      on_the_way: t("On the way", "في الطريق"),
      in_progress: t("In progress", "قيد التنفيذ"),
      completed: t("Completed", "مكتمل"),
      cancelled: t("Cancelled", "ملغي"),
    })[status] ?? status;
  const reference = (id: string) =>
    "BW-" + id.replace(/-/g, "").slice(0, 8).toUpperCase();
  const clock = (date: string) =>
    new Intl.DateTimeFormat(ar ? "ar-AE" : "en-GB", {
      timeZone: "Asia/Dubai",
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date(date));
  const dayPart = (day: string, part: "weekday" | "day") =>
    new Intl.DateTimeFormat(ar ? "ar-AE" : "en-GB", {
      timeZone: "UTC",
      ...(part === "weekday" ? { weekday: "short" } : { day: "numeric" }),
    }).format(new Date(day + "T00:00:00Z"));
  const dayLabel = (day: string) => {
    if (day === dubaiDay(0)) return t("Today", "اليوم");
    if (day === dubaiDay(1)) return t("Tomorrow", "غداً");
    return new Intl.DateTimeFormat(ar ? "ar-AE" : "en-GB", {
      timeZone: "UTC",
      weekday: "long",
      day: "numeric",
      month: "short",
    }).format(new Date(day + "T00:00:00Z"));
  };
  const key = "booking.v1." + user;
  const [d, setDraft] = useState<Draft>(() => {
    try {
      const draft: Draft = {
        ...blank(),
        ...JSON.parse(user ? (Storage.getItemSync(key) ?? "{}") : "{}"),
      };
      // Someone who signed in from "Sign in to book" continues to their garage.
      if (user && Storage.getItemSync(resumeKey) === "garage") {
        Storage.removeItemSync(resumeKey);
        if (draft.step === "browse") draft.step = "garage";
      }
      return draft;
    } catch {
      return blank();
    }
  });
  const [msg, setMsg] = useState(""),
    [busy, setBusy] = useState(false);
  // Identifies this screen in the double-tap guard below.
  const [lock] = useState(() => ({}));
  const [fields, setFields] = useState<Record<string, string>>({});
  const [focus, setFocus] = useState("");
  const [adding, setAdding] = useState(false),
    [addingParking, setAddingParking] = useState(false),
    [showCoords, setShowCoords] = useState(false);
  const [services, setServices] = useState<Service[]>([]),
    [addons, setAddons] = useState<Named[]>([]),
    [communities, setCommunities] = useState<Named[]>([]);
  const [vehicles, setVehicles] = useState<Vehicle[]>([]),
    [addresses, setAddresses] = useState<Address[]>([]);
  const [models, setModels] = useState<
    { make: string; model: string; size: string }[]
  >([]);
  const [prices, setPrices] = useState<
    { service_id: string; size: string; fils: number }[]
  >([]);
  const [slots, setSlots] = useState<Slot[]>([]),
    [quote, setQuote] = useState<Quote | null>(null),
    [history, setHistory] = useState<Receipt[]>([]);
  const [refresh, reload] = useState(0),
    [authMode, setAuthMode] = useState<"login" | "signup">("signup"),
    [codeSent, setCodeSent] = useState(false);
  const vehicle = vehicles.find((v) => v.id === d.vehicle),
    address = addresses.find((a) => a.id === d.address),
    service = services.find((s) => s.id === d.service);
  const communityName = (id: string) => {
    const cm = communities.find((x) => x.id === id);
    return cm ? name(cm) : "";
  };
  // Size suggested from the vehicle catalogue once make and model match.
  const suggested = models.find(
    (m) =>
      m.make.toLowerCase() === (fields.make ?? "").trim().toLowerCase() &&
      m.model.toLowerCase() === (fields.model ?? "").trim().toLowerCase(),
  )?.size;
  useEffect(() => {
    let active = true;
    async function load() {
      const [s, x, cm, v, a, m, p, h] = await Promise.all([
        db.from("services").select("*").eq("active", true).order("minutes"),
        db.from("addons").select("*").eq("active", true),
        db
          .from("communities")
          .select("*,zones!inner(active)")
          .eq("zones.active", true),
        user ? db.from("vehicles").select("*").order("created_at") : null,
        user ? db.from("addresses").select("*").order("created_at") : null,
        db.from("vehicle_catalog").select("*"),
        db.from("service_prices").select("*"),
        user
          ? db
              .from("bookings")
              .select("*")
              .order("created_at", { ascending: false })
          : null,
      ]);
      if (!active) return;
      setServices(result(s));
      setAddons(result(x));
      setCommunities(result(cm));
      setModels(result(m));
      setPrices(result(p));
      if (v) setVehicles(result(v));
      if (a) setAddresses(result(a));
      if (h) setHistory(result(h));
    }
    load().catch((e) => {
      if (active) setMsg(e.message);
    });
    return () => {
      active = false;
    };
  }, [db, user, refresh]);
  useEffect(() => {
    let active = true;
    if (vehicle && service && (d.step === "time" || d.step === "review")) {
      const args = {
        service: service.id,
        size_class: vehicle.size,
        extras: d.extras,
      };
      Promise.all([
        db.rpc("price_quote", args).single(),
        d.step === "time" && address
          ? db.rpc("slot_availability", {
              ...args,
              community: address.community_id,
              day: d.day,
            })
          : null,
      ])
        .then(([q, s]) => {
          if (!active) return;
          setQuote(result(q) as Quote);
          if (s) setSlots(result(s));
        })
        .catch((e) => {
          if (active) setMsg(e.message);
        });
    }
    return () => {
      active = false;
    };
  }, [vehicle, service, address, d.step, d.extras, d.day, db, refresh]);
  function save(patch: Partial<Draft>) {
    const next = { ...d, ...patch };
    if (user) Storage.setItemSync(key, JSON.stringify(next));
    if (next.step !== d.step || next.day !== d.day) {
      setSlots([]);
      setQuote(null);
    }
    setDraft(next);
  }
  // Turns validation and auth errors into one short, human sentence.
  function explain(e: unknown) {
    const issues =
      e && typeof e === "object" && "issues" in e && Array.isArray(e.issues)
        ? (e.issues as { code?: string; format?: string; minimum?: number }[])
        : null;
    if (issues?.length) {
      const issue = issues[0]!;
      if (issue.format === "email")
        return t(
          "Enter a full email address, like name@example.com.",
          "أدخل بريداً إلكترونياً كاملاً، مثل name@example.com.",
        );
      if (issue.code === "too_small")
        return t(
          "Use a password with at least 8 characters.",
          "استخدم كلمة مرور من 8 أحرف على الأقل.",
        );
      return t(
        "Please check what you entered and try again.",
        "يرجى مراجعة ما أدخلته والمحاولة مجدداً.",
      );
    }
    const text = e instanceof Error ? e.message : String(e);
    if (/invalid login credentials/i.test(text))
      return t(
        "That email and password don't match. Try again or create an account.",
        "البريد وكلمة المرور غير متطابقين. حاول مجدداً أو أنشئ حساباً.",
      );
    if (/email not confirmed/i.test(text))
      return t(
        "Confirm your email first: open the link we sent you, then sign in.",
        "أكّد بريدك أولاً: افتح الرابط المرسل إليك ثم سجّل الدخول.",
      );
    if (/already registered|already exists/i.test(text))
      return t(
        "This email already has an account. Sign in instead.",
        "لهذا البريد حساب بالفعل. سجّل الدخول بدلاً من ذلك.",
      );
    if (/network|fetch|timeout|aborted/i.test(text))
      return t(
        "We couldn't reach BayWash. Check your connection and try again.",
        "تعذّر الاتصال بـ BayWash. تحقق من الاتصال وحاول مجدداً.",
      );
    return text;
  }
  async function run(fn: () => void | Promise<void>) {
    if (running.has(lock)) return;
    running.add(lock);
    setBusy(true);
    setMsg("");
    try {
      await fn();
    } catch (e) {
      setMsg(explain(e));
    } finally {
      setBusy(false);
      running.delete(lock);
    }
  }
  // A selectable row: vehicles, communities, add-ons, days and times.
  const button = (
    label: string,
    fn: () => void | Promise<void>,
    id?: string,
    selected = false,
  ) => (
    <Pressable
      key={id ?? label}
      testID={id}
      accessibilityRole="button"
      accessibilityState={{ selected, busy }}
      onPress={() => void run(fn)}
      android_ripple={{ color: c.selected }}
      style={({ pressed }) => ({
        minHeight: 56,
        paddingHorizontal: 16,
        paddingVertical: 14,
        borderRadius: tokens.radius.control,
        borderWidth: selected ? 2 : 1,
        borderColor: selected ? c.accent : c.hairline,
        backgroundColor: selected
          ? c.selected
          : pressed
            ? c.selected
            : c.surface,
        flexDirection: "row",
        alignItems: "center",
        gap: 12,
      })}
    >
      <Text
        style={{
          flex: 1,
          color: c.text,
          fontSize: 16,
          fontFamily: selected ? fonts.semibold : fonts.medium,
        }}
      >
        {label}
      </Text>
      {selected && <Tick color={c.accent} ink={c.onAccent} />}
    </Pressable>
  );
  // The one main action of a step.
  const action = (
    label: string,
    fn: () => void | Promise<void>,
    id?: string,
    variant: "primary" | "secondary" | "ghost" = "primary",
  ) => (
    <Button
      key={id ?? label}
      testID={id}
      label={label}
      variant={variant}
      loading={busy && variant === "primary"}
      onPress={() => void run(fn)}
    />
  );
  const note = (label: string) => (
    <Text
      style={{
        color: c.secondary,
        fontSize: 15,
        lineHeight: 21,
        fontFamily: fonts.regular,
      }}
    >
      {label}
    </Text>
  );
  const section = (label: string) => (
    <Text
      accessibilityRole="header"
      style={{
        color: c.text,
        fontSize: 17,
        fontFamily: fonts.semibold,
        marginTop: 8,
      }}
    >
      {label}
    </Text>
  );
  const field = (
    id: string,
    label: string,
    secret = false,
    options: {
      keyboard?: "default" | "email-address" | "phone-pad" | "number-pad";
      prefix?: string;
      autoComplete?: "email" | "password" | "tel-national" | "one-time-code";
      placeholder?: string;
    } = {},
  ) => (
    <View key={id} style={{ gap: 6 }}>
      <Text style={{ color: c.text, fontSize: 14, fontFamily: fonts.medium }}>
        {label}
      </Text>
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          minHeight: 56,
          borderRadius: tokens.radius.control,
          borderWidth: focus === id ? 2 : 1,
          borderColor: focus === id ? c.accent : c.border,
          backgroundColor: c.background,
          paddingHorizontal: 16,
          gap: 10,
          direction: "ltr",
        }}
      >
        {options.prefix && (
          <Text
            style={{ color: c.text, fontSize: 17, fontFamily: fonts.semibold }}
          >
            {options.prefix}
          </Text>
        )}
        <TextInput
          accessibilityLabel={label}
          testID={id}
          value={fields[id] ?? ""}
          onChangeText={(v) => setFields((f) => ({ ...f, [id]: v }))}
          onFocus={() => setFocus(id)}
          onBlur={() => setFocus("")}
          secureTextEntry={secret}
          autoCapitalize="none"
          keyboardType={options.keyboard ?? "default"}
          autoComplete={options.autoComplete}
          textContentType={
            options.autoComplete === "one-time-code" ? "oneTimeCode" : undefined
          }
          placeholder={options.placeholder}
          placeholderTextColor={c.secondary}
          style={{
            flex: 1,
            minHeight: 54,
            color: c.text,
            fontSize: 17,
            fontFamily: fonts.regular,
            textAlign: ar && !options.prefix ? "right" : "left",
          }}
        />
      </View>
    </View>
  );
  const val = (id: string) => (fields[id] ?? "").trim();
  const go = (step: Step) => save({ step });
  const title = {
    browse: t("Wash services", "خدمات الغسيل"),
    garage: t("Your garage", "سياراتك"),
    services: t("Choose your wash", "اختر الغسيل"),
    location: t("Parking location", "موقع الموقف"),
    time: t("Choose a time", "اختر الوقت"),
    review: t("Review booking", "مراجعة الحجز"),
    confirmed: t("Booking confirmed", "تم تأكيد الحجز"),
    history: t("Your bookings", "حجوزاتك"),
    auth: t("Sign in", "تسجيل الدخول"),
  }[d.step];
  const pricesFor = (id: string) =>
    prices.filter(
      (p) => p.service_id === id && (!vehicle || p.size === vehicle.size),
    );
  function catalog(select: boolean) {
    if (!services.length && !msg)
      return [0, 1, 2].map((i) => (
        <View
          key={"skeleton-" + i}
          accessible
          accessibilityLabel={t("Loading services", "جارٍ تحميل الخدمات")}
          accessibilityState={{ busy: true }}
          style={{
            height: 132,
            borderRadius: tokens.radius.card,
            backgroundColor: c.surface,
          }}
        />
      ));
    return services.map((s) => {
      const ps = pricesFor(s.id);
      if (!ps.length) return null;
      const from = Math.min(...ps.map((p) => p.fils));
      const varies = new Set(ps.map((p) => p.fils)).size > 1;
      const selected = select && d.service === s.id;
      const includes = (ar ? s.includes_ar : s.includes_en).slice(0, 4);
      const body = (
        <>
          <View
            style={{ flexDirection: "row", alignItems: "flex-start", gap: 12 }}
          >
            <View style={{ flex: 1, gap: 8 }}>
              <Text
                style={{ color: c.text, fontSize: 19, fontFamily: fonts.bold }}
              >
                {name(s)}
              </Text>
              <View
                style={{
                  alignSelf: "flex-start",
                  borderRadius: 999,
                  paddingHorizontal: 10,
                  paddingVertical: 4,
                  backgroundColor: c.selected,
                }}
              >
                <Text
                  style={{
                    color: c.accent,
                    fontSize: 13,
                    fontFamily: fonts.semibold,
                  }}
                >
                  {s.minutes + t(" min", " دقيقة")}
                </Text>
              </View>
            </View>
            <View style={{ alignItems: "flex-end", gap: 2 }}>
              {varies && (
                <Text
                  style={{
                    color: c.secondary,
                    fontSize: 12,
                    fontFamily: fonts.medium,
                  }}
                >
                  {t("from", "يبدأ من")}
                </Text>
              )}
              <Text
                style={{
                  color: c.accent,
                  fontSize: 21,
                  fontFamily: fonts.bold,
                }}
              >
                {money(from)}
              </Text>
            </View>
          </View>
          {includes.length > 0 && (
            <View style={{ gap: 6 }}>
              {includes.map((item) => (
                <View
                  key={item}
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    gap: 10,
                  }}
                >
                  <View
                    style={{
                      width: 6,
                      height: 6,
                      borderRadius: 3,
                      backgroundColor: c.highlight,
                    }}
                  />
                  <Text
                    style={{
                      flex: 1,
                      color: c.secondary,
                      fontSize: 14,
                      fontFamily: fonts.regular,
                    }}
                  >
                    {item}
                  </Text>
                </View>
              ))}
            </View>
          )}
        </>
      );
      const card = {
        borderRadius: tokens.radius.card,
        padding: 18,
        gap: 14,
        borderWidth: selected ? 2 : 1,
        borderColor: selected ? c.accent : c.hairline,
        backgroundColor: selected ? c.selected : c.surface,
      } as const;
      return select ? (
        <Pressable
          key={s.id}
          testID={"service-" + s.id}
          accessibilityRole="radio"
          accessibilityState={{ checked: selected }}
          accessibilityLabel={
            name(s) +
            ", " +
            s.minutes +
            t(" minutes, ", " دقيقة، ") +
            money(from)
          }
          onPress={() => save({ service: s.id, slot: "", request: "" })}
          style={card}
        >
          {body}
        </Pressable>
      ) : (
        <View key={s.id} accessible style={card}>
          {body}
        </View>
      );
    });
  }
  const localPhone = () => {
    const digits = val("phone")
      .replace(/[^0-9]/g, "")
      .replace(/^0/, "");
    if (!/^5[0-9]{8}$/.test(digits))
      throw Error(
        t(
          "Enter a UAE mobile number, for example 50 123 4567.",
          "أدخل رقم جوال إماراتي، مثل 50 123 4567.",
        ),
      );
    return "+971" + digits;
  };
  const friendly = (e: { message: string }) =>
    /sms|provider|phone/i.test(e.message)
      ? Error(
          t(
            "Phone sign-in isn't switched on yet. Please use email for now.",
            "تسجيل الدخول بالهاتف غير مفعّل بعد. يرجى استخدام البريد الإلكتروني حالياً.",
          ),
        )
      : Error(e.message);
  async function confirm() {
    if (!vehicle || !address || !quote || !user || !d.request)
      throw Error(t("Review your selections again", "راجع اختياراتك"));
    if (quote.total_fils !== d.total)
      throw Error(
        t(
          "Price changed. Choose the slot again.",
          "تغير السعر. اختر الموعد مجدداً.",
        ),
      );
    const receipt = result(
      await db
        .rpc("book_cash", {
          request_key: d.request,
          vehicle: d.vehicle,
          address: d.address,
          service: d.service,
          extras: d.extras,
          slot: d.slot,
          expected_total: d.total,
        })
        .single(),
    ) as Receipt;
    setHistory((h) => [receipt, ...h.filter((b) => b.id !== receipt.id)]);
    save({ ...blank(), step: "confirmed", request: receipt.id });
    reload((n) => n + 1);
  }
  const position = (journey as readonly string[]).indexOf(d.step);
  const footer =
    d.step === "browse"
      ? user
        ? action(t("Book a wash", "احجز غسيلاً"), () => go("garage"), "book")
        : action(
            t("Sign in to book", "سجّل الدخول للحجز"),
            () => go("auth"),
            "start-sign-in",
          )
      : null;
  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding">
      <ScrollView
        key={d.step}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        contentContainerStyle={{
          paddingHorizontal: 24,
          paddingTop: 4,
          paddingBottom: 40,
          gap: 14,
        }}
      >
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
            minHeight: 48,
          }}
        >
          <Pressable
            testID="booking-back"
            accessibilityRole="button"
            accessibilityLabel={t("Back", "رجوع")}
            onPress={() =>
              d.step === "browse"
                ? close()
                : go(previous[d.step as Exclude<Step, "browse">])
            }
            hitSlop={8}
            style={({ pressed }) => ({
              width: 44,
              height: 44,
              borderRadius: 22,
              alignItems: "center",
              justifyContent: "center",
              backgroundColor: pressed ? c.selected : c.surface,
            })}
          >
            <Text
              accessible={false}
              style={{
                color: c.text,
                fontSize: 20,
                fontFamily: fonts.semibold,
              }}
            >
              {ar ? "→" : "←"}
            </Text>
          </Pressable>
          {position >= 0 && (
            <View
              accessible
              accessibilityLabel={t(
                "Step " + (position + 1) + " of " + journey.length,
                "الخطوة " + (position + 1) + " من " + journey.length,
              )}
              style={{ flexDirection: "row", gap: 6 }}
            >
              {journey.map((step, i) => (
                <View
                  key={step}
                  style={{
                    width: i === position ? 22 : 8,
                    height: 8,
                    borderRadius: 4,
                    backgroundColor: i <= position ? c.accent : c.hairline,
                  }}
                />
              ))}
            </View>
          )}
        </View>
        <Text
          accessibilityRole="header"
          style={{
            fontSize: tokens.type.title,
            lineHeight: tokens.type.title * 1.15,
            color: c.text,
            fontFamily: fonts.bold,
            letterSpacing: ar ? 0 : -0.6,
            marginBottom: 4,
          }}
        >
          {title}
        </Text>
        {msg ? (
          <View
            accessibilityRole="alert"
            style={{
              borderRadius: tokens.radius.control,
              backgroundColor: c.surface,
              borderWidth: 1,
              borderColor: c.hairline,
              padding: 16,
              gap: 10,
            }}
          >
            <Text
              style={{ color: c.text, fontSize: 15, fontFamily: fonts.regular }}
            >
              {msg}
            </Text>
            {action(
              t("Try again", "إعادة المحاولة"),
              () => reload((n) => n + 1),
              undefined,
              "secondary",
            )}
          </View>
        ) : null}
        {d.step === "browse" && (
          <>
            {note(
              t(
                "Prices include 5% VAT. You pay cash when the team arrives.",
                "الأسعار تشمل ضريبة 5٪. تدفع نقداً عند وصول الفريق.",
              ),
            )}
            {catalog(false)}
            {user && (
              <View style={{ gap: 12, marginTop: 8 }}>
                {action(
                  t("My bookings", "حجوزاتي"),
                  () => go("history"),
                  "history",
                  "secondary",
                )}
                {action(
                  t("Sign out", "تسجيل الخروج"),
                  async () => {
                    const r = await db.auth.signOut();
                    if (r.error) throw r.error;
                  },
                  "sign-out",
                  "ghost",
                )}
              </View>
            )}
          </>
        )}
        {d.step === "auth" && !user && (
          <>
            <View
              accessibilityRole="tablist"
              style={{
                flexDirection: "row",
                backgroundColor: c.surface,
                borderRadius: tokens.radius.control,
                padding: 4,
              }}
            >
              {(["login", "signup"] as const).map((mode) => {
                const selected = authMode === mode;
                return (
                  <Pressable
                    key={mode}
                    testID={"auth-" + mode}
                    accessibilityRole="tab"
                    accessibilityState={{ selected }}
                    onPress={() => {
                      setAuthMode(mode);
                      setMsg("");
                    }}
                    style={{
                      flex: 1,
                      minHeight: 44,
                      borderRadius: 12,
                      alignItems: "center",
                      justifyContent: "center",
                      backgroundColor: selected ? c.background : "transparent",
                    }}
                  >
                    <Text
                      style={{
                        color: selected ? c.text : c.secondary,
                        fontSize: 15,
                        fontFamily: selected ? fonts.semibold : fonts.medium,
                      }}
                    >
                      {mode === "login"
                        ? t("Log in", "تسجيل الدخول")
                        : t("Sign up", "إنشاء حساب")}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
            {note(
              authMode === "login"
                ? t(
                    "Welcome back. Pick your Google account or use your email.",
                    "أهلاً بعودتك. اختر حساب Google أو استخدم بريدك.",
                  )
                : t(
                    "Create your account in seconds. With Google there's nothing to type.",
                    "أنشئ حسابك في ثوانٍ. مع Google لا حاجة للكتابة.",
                  ),
            )}
            <Pressable
              testID="google-auth"
              accessibilityRole="button"
              accessibilityLabel={t(
                "Continue with Google",
                "المتابعة مع Google",
              )}
              onPress={() =>
                void run(async () => {
                  if (!googleWebClientId)
                    throw Error(
                      t(
                        "Google sign-in is being connected. Use email for now.",
                        "يجري ربط تسجيل الدخول عبر Google. استخدم البريد حالياً.",
                      ),
                    );
                  Storage.setItemSync(resumeKey, "garage");
                  const outcome = await backend.continueWithGoogle();
                  if (outcome.cancelled) Storage.removeItemSync(resumeKey);
                })
              }
              style={({ pressed }) => ({
                minHeight: 56,
                borderRadius: tokens.radius.control,
                borderWidth: 1.5,
                borderColor: c.text,
                backgroundColor: pressed ? c.surface : c.background,
                alignItems: "center",
                justifyContent: "center",
              })}
            >
              <Text
                style={{
                  color: c.text,
                  fontSize: 17,
                  fontFamily: fonts.semibold,
                }}
              >
                {t("Continue with Google", "المتابعة مع Google")}
              </Text>
            </Pressable>
            <View
              style={{ flexDirection: "row", alignItems: "center", gap: 12 }}
            >
              <View
                style={{ flex: 1, height: 1, backgroundColor: c.hairline }}
              />
              <Text
                style={{
                  color: c.secondary,
                  fontSize: 13,
                  fontFamily: fonts.medium,
                }}
              >
                {t("or with email", "أو بالبريد الإلكتروني")}
              </Text>
              <View
                style={{ flex: 1, height: 1, backgroundColor: c.hairline }}
              />
            </View>
            {field("email", t("Email", "البريد الإلكتروني"), false, {
              keyboard: "email-address",
              autoComplete: "email",
              placeholder: "name@example.com",
            })}
            {field("password", t("Password", "كلمة المرور"), true, {
              autoComplete: "password",
              placeholder: t("At least 8 characters", "8 أحرف على الأقل"),
            })}
            {authMode === "login"
              ? action(
                  t("Log in", "تسجيل الدخول"),
                  async () => {
                    Storage.setItemSync(resumeKey, "garage");
                    const r = await backend.signInEmail(
                      val("email"),
                      fields.password ?? "",
                    );
                    if (r.error) throw r.error;
                  },
                  "sign-in",
                )
              : action(
                  t("Create account", "إنشاء الحساب"),
                  async () => {
                    Storage.setItemSync(resumeKey, "garage");
                    const data = result(
                      await backend.signUpEmail(
                        val("email"),
                        fields.password ?? "",
                      ),
                    );
                    if (!data.session)
                      setMsg(
                        t(
                          "Check your email to confirm your account.",
                          "راجع بريدك لتأكيد الحساب.",
                        ),
                      );
                  },
                  "create-account",
                )}
            {action(
              authMode === "login"
                ? t("New to BayWash? Sign up", "جديد على BayWash؟ أنشئ حساباً")
                : t("Already have an account? Log in", "لديك حساب؟ سجّل الدخول"),
              () => {
                setAuthMode(authMode === "login" ? "signup" : "login");
                setMsg("");
              },
              "switch-auth",
              "ghost",
            )}
            {process.env.EXPO_PUBLIC_PHONE_AUTH === "1" && (
              <>
                {section(t("Or use your mobile", "أو استخدم جوالك"))}
                {field("phone", t("Mobile number", "رقم الجوال"), false, {
                  keyboard: "phone-pad",
                  prefix: "+971",
                  autoComplete: "tel-national",
                  placeholder: "50 123 4567",
                })}
                {codeSent &&
                  field("otp", t("6-digit code", "الرمز من 6 أرقام"), false, {
                    keyboard: "number-pad",
                    autoComplete: "one-time-code",
                  })}
                {codeSent
                  ? action(
                      t("Verify and continue", "تحقق وتابع"),
                      async () => {
                        Storage.setItemSync(resumeKey, "garage");
                        const r = await backend.verifyPhoneCode(
                          localPhone(),
                          val("otp"),
                        );
                        if (r.error) throw friendly(r.error);
                      },
                      "verify-code",
                    )
                  : action(
                      t("Send code", "إرسال الرمز"),
                      async () => {
                        const r = await backend.requestPhoneCode(localPhone());
                        if (r.error) throw friendly(r.error);
                        setCodeSent(true);
                      },
                      "send-code",
                      "secondary",
                    )}
              </>
            )}
          </>
        )}
        {d.step === "garage" && (
          <>
            {vehicles.length > 0 && section(t("Your vehicles", "سياراتك"))}
            {vehicles.map((v) => (
              <Pressable
                key={v.id}
                testID={"vehicle-" + v.id}
                accessibilityRole="button"
                accessibilityLabel={v.make + " " + v.model + ", " + v.plate}
                onPress={() =>
                  save({
                    vehicle: v.id,
                    step: "services",
                    service: "",
                    extras: [],
                    slot: "",
                    request: "",
                  })
                }
                style={({ pressed }) => ({
                  minHeight: 72,
                  borderRadius: tokens.radius.card,
                  padding: 16,
                  backgroundColor: pressed ? c.selected : c.surface,
                  borderWidth: d.vehicle === v.id ? 2 : 1,
                  borderColor: d.vehicle === v.id ? c.accent : c.hairline,
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 12,
                })}
              >
                <View style={{ flex: 1, gap: 4 }}>
                  <Text
                    style={{
                      color: c.text,
                      fontSize: 17,
                      fontFamily: fonts.bold,
                    }}
                  >
                    {v.make + " " + v.model}
                  </Text>
                  <Text
                    style={{
                      color: c.secondary,
                      fontSize: 14,
                      fontFamily: fonts.regular,
                    }}
                  >
                    {sizeName(v.size)}
                  </Text>
                </View>
                <View
                  style={{
                    borderWidth: 1.5,
                    borderColor: c.text,
                    borderRadius: 6,
                    paddingHorizontal: 10,
                    paddingVertical: 4,
                    backgroundColor: c.background,
                  }}
                >
                  <Text
                    style={{
                      color: c.text,
                      fontSize: 15,
                      fontFamily: fonts.bold,
                      letterSpacing: 1,
                    }}
                  >
                    {v.plate.toUpperCase()}
                  </Text>
                </View>
              </Pressable>
            ))}
            {vehicles.length > 0 && !adding ? (
              action(
                t("Add another vehicle", "أضف سيارة أخرى"),
                () => setAdding(true),
                "add-vehicle",
                "secondary",
              )
            ) : (
              <>
                {section(t("Add a vehicle", "أضف سيارة"))}
                <View style={{ flexDirection: "row", gap: 12 }}>
                  <View style={{ flex: 1 }}>
                    {field("make", t("Make", "الشركة"), false, {
                      placeholder: "Toyota",
                    })}
                  </View>
                  <View style={{ flex: 1 }}>
                    {field("model", t("Model", "الطراز"), false, {
                      placeholder: "Corolla",
                    })}
                  </View>
                </View>
                <View style={{ flexDirection: "row", gap: 12 }}>
                  <View style={{ flex: 1 }}>
                    {field("plate", t("Plate", "اللوحة"), false, {
                      placeholder: "A 12345",
                    })}
                  </View>
                  <View style={{ flex: 1 }}>
                    {field("colour", t("Colour", "اللون"), false, {
                      placeholder: t("White", "أبيض"),
                    })}
                  </View>
                </View>
                {section(t("Vehicle size", "فئة السيارة"))}
                {note(
                  suggested && !fields.size
                    ? t(
                        "We picked " +
                          sizeName(suggested) +
                          " from your model. Change it if it's wrong.",
                        "اخترنا " +
                          sizeName(suggested) +
                          " حسب الطراز. غيّرها إن لم تكن صحيحة.",
                      )
                    : t(
                        "The price depends on the size of the vehicle.",
                        "يعتمد السعر على فئة السيارة.",
                      ),
                )}
                <View
                  style={{ flexDirection: "row", flexWrap: "wrap", gap: 12 }}
                >
                  {sizes.map((size) => {
                    const selected = (fields.size ?? suggested) === size;
                    return (
                      <Pressable
                        key={size}
                        testID={"size-" + size}
                        accessibilityRole="radio"
                        accessibilityState={{ checked: selected }}
                        onPress={() => setFields((f) => ({ ...f, size }))}
                        style={{
                          width: "47%",
                          flexGrow: 1,
                          minHeight: 84,
                          borderRadius: tokens.radius.control,
                          padding: 14,
                          gap: 4,
                          borderWidth: selected ? 2 : 1,
                          borderColor: selected ? c.accent : c.hairline,
                          backgroundColor: selected ? c.selected : c.surface,
                        }}
                      >
                        <Text
                          style={{
                            color: c.text,
                            fontSize: 16,
                            fontFamily: fonts.bold,
                          }}
                        >
                          {sizeName(size)}
                        </Text>
                        <Text
                          style={{
                            color: c.secondary,
                            fontSize: 13,
                            lineHeight: 17,
                            fontFamily: fonts.regular,
                          }}
                        >
                          {sizeHint(size)}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
                {action(
                  t("Save vehicle", "حفظ السيارة"),
                  async () => {
                    const make = val("make"),
                      model = val("model"),
                      plate = val("plate");
                    const size = fields.size ?? suggested;
                    if (!make || !model || !plate || !size)
                      throw Error(
                        t(
                          "Enter make, model, plate and size.",
                          "أدخل الشركة والطراز واللوحة والفئة.",
                        ),
                      );
                    const v = result(
                      await db
                        .from("vehicles")
                        .insert({
                          make,
                          model,
                          plate,
                          size,
                          colour: val("colour"),
                        })
                        .select()
                        .single(),
                    ) as Vehicle;
                    setVehicles((old) => [...old, v]);
                    setAdding(false);
                    save({
                      vehicle: v.id,
                      step: "services",
                      service: "",
                      extras: [],
                      slot: "",
                      request: "",
                    });
                  },
                  "save-vehicle",
                )}
              </>
            )}
          </>
        )}
        {d.step === "services" && (
          <>
            {vehicle &&
              note(
                t(
                  "Prices for your " +
                    sizeName(vehicle.size) +
                    ", VAT included.",
                  "أسعار فئة " + sizeName(vehicle.size) + "، شاملة الضريبة.",
                ),
              )}
            {catalog(true)}
            {addons.length > 0 && section(t("Add-ons", "إضافات"))}
            {addons.map((x) =>
              button(
                name(x),
                () =>
                  save({
                    extras: d.extras.includes(x.id)
                      ? d.extras.filter((id) => id !== x.id)
                      : [...d.extras, x.id],
                    request: "",
                  }),
                "extra-" + x.id,
                d.extras.includes(x.id),
              ),
            )}
            {service &&
              action(
                t("Continue to parking", "التالي: الموقف"),
                () => go("location"),
                "parking",
              )}
          </>
        )}
        {d.step === "location" && (
          <>
            {addresses.length > 0 &&
              section(t("Saved parking", "المواقف المحفوظة"))}
            {addresses.map((a) => (
              <Pressable
                key={a.id}
                testID={"address-" + a.id}
                accessibilityRole="button"
                onPress={() =>
                  save({ address: a.id, step: "time", slot: "", request: "" })
                }
                style={({ pressed }) => ({
                  minHeight: 72,
                  borderRadius: tokens.radius.card,
                  padding: 16,
                  gap: 4,
                  backgroundColor: pressed ? c.selected : c.surface,
                  borderWidth: d.address === a.id ? 2 : 1,
                  borderColor: d.address === a.id ? c.accent : c.hairline,
                })}
              >
                <Text
                  style={{
                    color: c.text,
                    fontSize: 17,
                    fontFamily: fonts.bold,
                  }}
                >
                  {a.building}
                </Text>
                <Text
                  style={{
                    color: c.secondary,
                    fontSize: 14,
                    fontFamily: fonts.regular,
                  }}
                >
                  {[
                    communityName(a.community_id),
                    a.parking_level && t("Level ", "الطابق ") + a.parking_level,
                    t("Bay ", "الموقف ") + a.bay,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </Text>
              </Pressable>
            ))}
            {addresses.length > 0 && !addingParking ? (
              action(
                t("Add another parking spot", "أضف موقفاً آخر"),
                () => setAddingParking(true),
                "add-parking",
                "secondary",
              )
            ) : (
              <>
                {section(t("Community", "المنطقة"))}
                {note(
                  t(
                    "We currently wash in these communities.",
                    "نخدم حالياً هذه المناطق.",
                  ),
                )}
                <View
                  style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}
                >
                  {communities.map((cm) => {
                    const selected = fields.community === cm.id;
                    return (
                      <Pressable
                        key={cm.id}
                        testID={"community-" + cm.id}
                        accessibilityRole="radio"
                        accessibilityState={{ checked: selected }}
                        onPress={() =>
                          setFields((f) => ({ ...f, community: cm.id }))
                        }
                        style={{
                          minHeight: 44,
                          paddingHorizontal: 16,
                          borderRadius: 999,
                          justifyContent: "center",
                          borderWidth: selected ? 2 : 1,
                          borderColor: selected ? c.accent : c.hairline,
                          backgroundColor: selected ? c.selected : c.surface,
                        }}
                      >
                        <Text
                          style={{
                            color: selected ? c.accent : c.text,
                            fontSize: 15,
                            fontFamily: selected
                              ? fonts.semibold
                              : fonts.medium,
                          }}
                        >
                          {name(cm)}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
                {section(t("Where is the car parked?", "أين تقف السيارة؟"))}
                {field(
                  "building",
                  t("Building or tower", "المبنى أو البرج"),
                  false,
                  {
                    placeholder: t("Marina Heights", "مارينا هايتس"),
                  },
                )}
                <View style={{ flexDirection: "row", gap: 12 }}>
                  <View style={{ flex: 1 }}>
                    {field("level", t("Parking level", "الطابق"), false, {
                      placeholder: "B2",
                    })}
                  </View>
                  <View style={{ flex: 1 }}>
                    {field("bay", t("Bay number", "رقم الموقف"), false, {
                      placeholder: "114",
                    })}
                  </View>
                </View>
                {field(
                  "notes",
                  t("Access notes (optional)", "ملاحظات الدخول (اختياري)"),
                  false,
                  {
                    placeholder: t(
                      "Gate code, ask security…",
                      "رمز البوابة، اسأل الأمن…",
                    ),
                  },
                )}
                {(Platform.OS === "ios" ||
                  !!process.env.EXPO_PUBLIC_ANDROID_MAPS_KEY) && (
                  <>
                    {note(
                      t(
                        "Tap the map to pin your parking spot",
                        "اضغط على الخريطة لتحديد موقفك",
                      ),
                    )}
                    <View
                      style={{
                        borderRadius: tokens.radius.card,
                        overflow: "hidden",
                      }}
                    >
                      <MapView
                        style={{ height: 220 }}
                        initialRegion={{
                          latitude: 25.12,
                          longitude: 55.21,
                          latitudeDelta: 0.35,
                          longitudeDelta: 0.35,
                        }}
                        onPress={(event) => {
                          const { latitude, longitude } =
                            event.nativeEvent.coordinate;
                          setFields((old) => ({
                            ...old,
                            lat: String(latitude),
                            lng: String(longitude),
                          }));
                        }}
                      >
                        {val("lat") &&
                        val("lng") &&
                        Math.abs(Number(val("lat"))) <= 90 &&
                        Math.abs(Number(val("lng"))) <= 180 ? (
                          <Marker
                            coordinate={{
                              latitude: Number(val("lat")),
                              longitude: Number(val("lng")),
                            }}
                          />
                        ) : null}
                      </MapView>
                    </View>
                  </>
                )}
                {action(
                  showCoords
                    ? t("Hide map coordinates", "إخفاء الإحداثيات")
                    : t(
                        "Add map coordinates (optional)",
                        "أضف إحداثيات (اختياري)",
                      ),
                  () => setShowCoords((v) => !v),
                  "toggle-coordinates",
                  "ghost",
                )}
                {showCoords && (
                  <View style={{ flexDirection: "row", gap: 12 }}>
                    <View style={{ flex: 1 }}>
                      {field("lat", t("Latitude", "خط العرض"), false, {
                        keyboard: "number-pad",
                      })}
                    </View>
                    <View style={{ flex: 1 }}>
                      {field("lng", t("Longitude", "خط الطول"), false, {
                        keyboard: "number-pad",
                      })}
                    </View>
                  </View>
                )}
                {action(
                  t("Save parking", "حفظ الموقف"),
                  async () => {
                    const building = val("building"),
                      bay = val("bay"),
                      community_id = fields.community;
                    if (!building || !bay || !community_id)
                      throw Error(
                        t(
                          "Choose a community and enter building and bay.",
                          "اختر المنطقة وأدخل المبنى والموقف.",
                        ),
                      );
                    const latitude = val("lat") ? Number(val("lat")) : null,
                      longitude = val("lng") ? Number(val("lng")) : null;
                    if (
                      (latitude === null) !== (longitude === null) ||
                      (latitude !== null &&
                        (!Number.isFinite(latitude) ||
                          Math.abs(latitude) > 90)) ||
                      (longitude !== null &&
                        (!Number.isFinite(longitude) ||
                          Math.abs(longitude) > 180))
                    )
                      throw Error(
                        t("Enter valid coordinates.", "أدخل إحداثيات صحيحة."),
                      );
                    const a = result(
                      await db
                        .from("addresses")
                        .insert({
                          building,
                          bay,
                          community_id,
                          parking_level: val("level"),
                          access_notes: val("notes"),
                          latitude,
                          longitude,
                        })
                        .select()
                        .single(),
                    ) as Address;
                    setAddresses((old) => [...old, a]);
                    setAddingParking(false);
                    save({
                      address: a.id,
                      step: "time",
                      slot: "",
                      request: "",
                    });
                  },
                  "save-parking",
                )}
              </>
            )}
          </>
        )}
        {d.step === "time" && (
          <>
            {note(t("All times are Dubai time.", "جميع المواعيد بتوقيت دبي."))}
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{ gap: 8, paddingVertical: 4 }}
            >
              {Array.from({ length: 8 }, (_, i) => dubaiDay(i)).map((day) => {
                const selected = d.day === day;
                return (
                  <Pressable
                    key={day}
                    testID={"day-" + day}
                    accessibilityRole="radio"
                    accessibilityState={{ checked: selected }}
                    accessibilityLabel={dayLabel(day)}
                    onPress={() => save({ day, slot: "", request: "" })}
                    style={{
                      width: 64,
                      height: 76,
                      borderRadius: tokens.radius.control,
                      alignItems: "center",
                      justifyContent: "center",
                      gap: 2,
                      backgroundColor: selected ? c.accent : c.surface,
                      borderWidth: selected ? 0 : 1,
                      borderColor: c.hairline,
                    }}
                  >
                    <Text
                      style={{
                        color: selected ? c.onAccent : c.secondary,
                        fontSize: 13,
                        fontFamily: fonts.medium,
                      }}
                    >
                      {dayPart(day, "weekday")}
                    </Text>
                    <Text
                      style={{
                        color: selected ? c.onAccent : c.text,
                        fontSize: 22,
                        fontFamily: fonts.bold,
                      }}
                    >
                      {dayPart(day, "day")}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>
            {section(dayLabel(d.day))}
            {!quote && !msg && (
              <ActivityIndicator color={c.accent} style={{ marginTop: 16 }} />
            )}
            {quote &&
              !slots.length &&
              note(
                t(
                  "No times left on this day. Choose another day.",
                  "لا توجد مواعيد متاحة في هذا اليوم. اختر يوماً آخر.",
                ),
              )}
            {quote && slots.length > 0 && (
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10 }}>
                {slots.map((s) => (
                  <Pressable
                    key={s.id}
                    testID={"slot-" + s.id}
                    accessibilityRole="button"
                    accessibilityLabel={clock(s.starts_at)}
                    onPress={() =>
                      save({
                        slot: s.id,
                        start: s.starts_at,
                        total: quote.total_fils,
                        request:
                          Date.now().toString(36) +
                          "-" +
                          Math.random().toString(36).slice(2),
                        step: "review",
                      })
                    }
                    style={({ pressed }) => ({
                      width: "30%",
                      flexGrow: 1,
                      minHeight: 52,
                      borderRadius: tokens.radius.control,
                      alignItems: "center",
                      justifyContent: "center",
                      borderWidth: 1,
                      borderColor: pressed ? c.accent : c.hairline,
                      backgroundColor: pressed ? c.selected : c.surface,
                    })}
                  >
                    <Text
                      style={{
                        color: c.text,
                        fontSize: 17,
                        fontFamily: fonts.semibold,
                      }}
                    >
                      {clock(s.starts_at)}
                    </Text>
                  </Pressable>
                ))}
              </View>
            )}
          </>
        )}
        {d.step === "review" && (
          <>
            <View
              style={{
                borderRadius: tokens.radius.card,
                backgroundColor: c.surface,
                padding: 18,
                gap: 14,
              }}
            >
              {(
                [
                  [
                    t("Vehicle", "السيارة"),
                    vehicle &&
                      vehicle.make +
                        " " +
                        vehicle.model +
                        " · " +
                        vehicle.plate.toUpperCase(),
                  ],
                  [
                    t("Wash", "الغسيل"),
                    [
                      service && name(service),
                      ...addons
                        .filter((a) => d.extras.includes(a.id))
                        .map(name),
                    ]
                      .filter(Boolean)
                      .join(" + "),
                  ],
                  [
                    t("Parking", "الموقف"),
                    address &&
                      [
                        address.building,
                        address.parking_level &&
                          t("Level ", "الطابق ") + address.parking_level,
                        t("Bay ", "الموقف ") + address.bay,
                      ]
                        .filter(Boolean)
                        .join(" · "),
                  ],
                  [
                    t("Time", "الموعد"),
                    d.start && dayLabel(d.day) + " · " + clock(d.start),
                  ],
                ] as const
              ).map(([label, value]) => (
                <View key={label} style={{ gap: 2 }}>
                  <Text
                    style={{
                      color: c.secondary,
                      fontSize: 13,
                      fontFamily: fonts.medium,
                    }}
                  >
                    {label}
                  </Text>
                  <Text
                    style={{
                      color: c.text,
                      fontSize: 16,
                      fontFamily: fonts.semibold,
                    }}
                  >
                    {value || "—"}
                  </Text>
                </View>
              ))}
            </View>
            {address?.latitude != null &&
              action(
                t("View parking on map", "عرض الموقف على الخريطة"),
                () =>
                  Linking.openURL(
                    "https://www.google.com/maps/search/?api=1&query=" +
                      address.latitude +
                      "," +
                      address.longitude,
                  ),
                "open-map",
                "ghost",
              )}
            {!quote && !msg && <ActivityIndicator color={c.accent} />}
            {quote && (
              <>
                <View
                  style={{
                    borderRadius: tokens.radius.card,
                    borderWidth: 1,
                    borderColor: c.hairline,
                    padding: 18,
                    gap: 10,
                  }}
                >
                  {(
                    [
                      [t("Subtotal", "المجموع الفرعي"), money(quote.net_fils)],
                      [
                        t("VAT 5%", "ضريبة القيمة المضافة 5٪"),
                        money(quote.vat_fils),
                      ],
                    ] as const
                  ).map(([label, value]) => (
                    <View
                      key={label}
                      style={{
                        flexDirection: "row",
                        justifyContent: "space-between",
                      }}
                    >
                      <Text
                        style={{
                          color: c.secondary,
                          fontSize: 15,
                          fontFamily: fonts.regular,
                        }}
                      >
                        {label}
                      </Text>
                      <Text
                        style={{
                          color: c.text,
                          fontSize: 15,
                          fontFamily: fonts.medium,
                        }}
                      >
                        {value}
                      </Text>
                    </View>
                  ))}
                  <View style={{ height: 1, backgroundColor: c.hairline }} />
                  <View
                    style={{
                      flexDirection: "row",
                      justifyContent: "space-between",
                      alignItems: "baseline",
                    }}
                  >
                    <Text
                      style={{
                        color: c.text,
                        fontSize: 17,
                        fontFamily: fonts.bold,
                      }}
                    >
                      {t("Total", "الإجمالي")}
                    </Text>
                    <Text
                      style={{
                        color: c.accent,
                        fontSize: 26,
                        fontFamily: fonts.bold,
                      }}
                    >
                      {money(quote.total_fils)}
                    </Text>
                  </View>
                  <Text
                    style={{
                      color: c.secondary,
                      fontSize: 14,
                      fontFamily: fonts.regular,
                    }}
                  >
                    {t(
                      "Paid in cash to the team on the day.",
                      "يُدفع نقداً للفريق يوم الخدمة.",
                    )}
                  </Text>
                </View>
                {action(
                  t("Confirm booking", "تأكيد الحجز"),
                  confirm,
                  "confirm-cash",
                )}
              </>
            )}
          </>
        )}
        {d.step === "confirmed" && (
          <>
            <Animated.View
              entering={ZoomIn.springify()
                .damping(14)
                .reduceMotion(ReduceMotion.System)}
              style={{ alignItems: "center", paddingVertical: 12 }}
            >
              <View
                style={{
                  width: 96,
                  height: 96,
                  borderRadius: 48,
                  backgroundColor: c.accent,
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <View
                  style={{
                    width: 40,
                    height: 20,
                    marginTop: -8,
                    borderLeftWidth: 6,
                    borderBottomWidth: 6,
                    borderColor: c.onAccent,
                    transform: [{ rotate: "-45deg" }],
                  }}
                />
              </View>
            </Animated.View>
            <Text
              style={{
                color: c.text,
                fontSize: 17,
                lineHeight: 24,
                textAlign: "center",
                fontFamily: fonts.regular,
              }}
            >
              {t(
                "Your wash is booked. Pay the team in cash when they arrive.",
                "تم حجز الغسيل. ادفع للفريق نقداً عند وصوله.",
              )}
            </Text>
            <View
              accessible
              style={{
                alignSelf: "center",
                borderRadius: tokens.radius.control,
                backgroundColor: c.surface,
                paddingHorizontal: 18,
                paddingVertical: 12,
                alignItems: "center",
                gap: 2,
              }}
            >
              <Text
                style={{
                  color: c.secondary,
                  fontSize: 13,
                  fontFamily: fonts.medium,
                }}
              >
                {t("Booking reference", "مرجع الحجز")}
              </Text>
              <Text
                selectable
                style={{
                  color: c.text,
                  fontSize: 20,
                  fontFamily: fonts.bold,
                  letterSpacing: 1.5,
                }}
              >
                {reference(d.request)}
              </Text>
            </View>
            {action(
              t("View my bookings", "عرض حجوزاتي"),
              () => go("history"),
              "view-history",
            )}
            {action(
              t("Back to home", "العودة للرئيسية"),
              close,
              "home",
              "ghost",
            )}
          </>
        )}
        {d.step === "history" && (
          <>
            {history.length === 0 && (
              <View
                style={{
                  borderRadius: tokens.radius.card,
                  backgroundColor: c.surface,
                  padding: 24,
                  gap: 14,
                  alignItems: "center",
                }}
              >
                <Text
                  style={{
                    color: c.text,
                    fontSize: 17,
                    fontFamily: fonts.semibold,
                  }}
                >
                  {t("No bookings yet", "لا توجد حجوزات بعد")}
                </Text>
                {action(
                  t("Book a wash", "احجز غسيلاً"),
                  () => go("garage"),
                  "history-book",
                )}
              </View>
            )}
            {history.map((b) => {
              const s = services.find((x) => x.id === b.service_id);
              return (
                <View
                  key={b.id}
                  accessible
                  style={{
                    borderRadius: tokens.radius.card,
                    backgroundColor: c.surface,
                    padding: 16,
                    gap: 6,
                  }}
                >
                  <View
                    style={{
                      flexDirection: "row",
                      justifyContent: "space-between",
                      gap: 12,
                    }}
                  >
                    <Text
                      style={{
                        flex: 1,
                        color: c.text,
                        fontSize: 17,
                        fontFamily: fonts.bold,
                      }}
                    >
                      {s ? name(s) : b.service_id}
                    </Text>
                    <Text
                      style={{
                        color: c.accent,
                        fontSize: 17,
                        fontFamily: fonts.bold,
                      }}
                    >
                      {money(b.total_fils)}
                    </Text>
                  </View>
                  <Text
                    style={{
                      color: c.secondary,
                      fontSize: 14,
                      fontFamily: fonts.regular,
                    }}
                  >
                    {time(b.starts_at)}
                  </Text>
                  <View
                    style={{
                      flexDirection: "row",
                      gap: 8,
                      alignItems: "center",
                    }}
                  >
                    {b.status && (
                      <View
                        style={{
                          borderRadius: 999,
                          paddingHorizontal: 10,
                          paddingVertical: 3,
                          backgroundColor: c.selected,
                        }}
                      >
                        <Text
                          style={{
                            color: c.accent,
                            fontSize: 12,
                            fontFamily: fonts.semibold,
                          }}
                        >
                          {statusName(b.status)}
                        </Text>
                      </View>
                    )}
                    <Text
                      style={{
                        color: c.secondary,
                        fontSize: 13,
                        fontFamily: fonts.medium,
                      }}
                    >
                      {reference(b.id)}
                    </Text>
                  </View>
                </View>
              );
            })}
          </>
        )}
      </ScrollView>
      {footer && (
        <View
          style={{
            paddingHorizontal: 24,
            paddingTop: 12,
            paddingBottom: 16,
            borderTopWidth: 1,
            borderTopColor: c.hairline,
            backgroundColor: c.background,
          }}
        >
          {footer}
        </View>
      )}
    </KeyboardAvoidingView>
  );
}
