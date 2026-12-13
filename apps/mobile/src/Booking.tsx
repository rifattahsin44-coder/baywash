import { useState, useEffect } from "react";
import Animated, {
  FadeInDown,
  ReduceMotion,
  ZoomIn,
} from "react-native-reanimated";
import { ParkingMap, prefetchMapStyle } from "./ParkingMap";
import { LocateCard } from "./LocateCard";
import { BookingDetail, type DetailBooking } from "./BookingDetail";
import { ChangeBooking } from "./ChangeBooking";
import { PageScroll } from "./PageScroll";
import { SpecialistCard } from "./SpecialistCard";
import { Calendar, type CalendarDay, type TimeOption } from "./Calendar";
import {
  BackHandler,
  Platform,
  StatusBar,
  Text,
  TextInput,
  Pressable,
  Linking,
  View,
  ActivityIndicator,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import Storage from "@/storage";
import { Button, Theme, fonts, palettes, tokens } from "@baywash/ui";
import { getBackend, type Backend } from "./backend";
import { VehicleForm } from "./VehicleForm";
import { parsePlate, vehicleColours } from "@baywash/shared";

type Vehicle = {
  id: string;
  make: string;
  model: string;
  plate: string;
  colour: string | null;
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
  popular: boolean;
  includes_en: string[];
  includes_ar: string[];
  tagline_en?: string;
  tagline_ar?: string;
};
type Addon = Named & {
  minutes: number;
  description_en?: string;
  description_ar?: string;
  unit_en?: string;
  unit_ar?: string;
};
type Included = { service_id: string; addon_id: string };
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
  // Present on rows loaded from the bookings table.
  ends_at?: string | null;
  net_fils?: number;
  vat_fils?: number;
  minutes?: number;
  extras?: string[];
  vehicle_id?: string;
  address_id?: string;
  created_at?: string;
  // Last moment the customer may still change or cancel it.
  changeable_until?: string | null;
};
type Step =
  | "browse"
  | "garage"
  | "services"
  | "location"
  | "time"
  | "review"
  | "confirmed"
  | "history";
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
const resumeKey = "booking.resume";
// Last data seen per account, so reopening booking shows it instantly while a
// fresh copy loads in the background (no "empty" flash).
type Loaded = {
  services: Service[];
  addons: Addon[];
  communities: Named[];
  vehicles: Vehicle[];
  addresses: Address[];
  prices: { service_id: string; size: string; fils: number }[];
  addonPrices: { addon_id: string; size: string; fils: number }[];
  history: Receipt[];
  included: Included[];
  // Every package and add-on ever offered, so old bookings keep their names.
  names: Named[];
};
let lastLoaded: { user: string | null; data: Loaded } | null = null;
// Screens with an action in flight; a second tap is ignored until it settles.
const running = new WeakSet<object>();
const journey = ["garage", "services", "location", "time", "review"] as const;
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
/** Ask the booking flow to open on a given step after the next sign-in or visit. */
export function resumeBookingAt(step: "browse" | "garage" | "history") {
  Storage.setItemSync(resumeKey, step);
}
export function Booking({
  dark,
  ar,
  close,
  openAuth,
}: {
  dark: boolean;
  ar: boolean;
  close: () => void;
  openAuth: () => void;
}) {
  const backend = getBackend();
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
      <StatusBar barStyle={dark ? "light-content" : "dark-content"} />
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
          <Flow
            key={user ?? "guest"}
            {...{ backend, user, ar, dark, close, openAuth }}
          />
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
  openAuth,
}: {
  backend: Backend;
  user: string | null;
  ar: boolean;
  dark: boolean;
  close: () => void;
  openAuth: () => void;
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
  // "35 min", "1 h 35 min"
  const duration = (minutes: number) =>
    minutes < 60
      ? minutes + t(" min", " د")
      : Math.floor(minutes / 60) +
        t(" h", " س") +
        (minutes % 60 ? " " + (minutes % 60) + t(" min", " د") : "");
  const time = (date: string) =>
    new Intl.DateTimeFormat(ar ? "ar-AE" : "en-GB", {
      timeZone: "Asia/Dubai",
      day: "numeric",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date(date));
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
      // The screen that opened booking can ask for a starting step.
      const resume = Storage.getItemSync(resumeKey);
      if (resume) {
        Storage.removeItemSync(resumeKey);
        if (resume === "browse") return { ...draft, step: "browse" };
        if (user && resume === "history") return { ...draft, step: "history" };
        if (user && resume === "garage") {
          // "Book a wash" always starts a booking at the garage. After a
          // finished booking it starts fresh; otherwise earlier choices stay
          // ticked, but a chosen time must be picked again.
          const finished =
            draft.step === "confirmed" || draft.step === "history";
          return {
            ...(finished ? blank() : draft),
            start: "",
            total: -1,
            request: "",
            step: "garage",
          };
        }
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
    [pinning, setPinning] = useState(false),
    [opened, setOpened] = useState<string | null>(null),
    // The screens the customer came through in this visit, newest last.
    // Back retraces them; with nothing left, Back returns to the home page.
    [trail, setTrail] = useState<Step[]>([]);
  const [cached] = useState(() =>
    lastLoaded?.user === user ? lastLoaded.data : null,
  );
  // False until this account's data has arrived at least once.
  const [loaded, setLoaded] = useState(!!cached);
  const [services, setServices] = useState<Service[]>(cached?.services ?? []),
    [addons, setAddons] = useState<Addon[]>(cached?.addons ?? []),
    [communities, setCommunities] = useState<Named[]>(
      cached?.communities ?? [],
    );
  const [vehicles, setVehicles] = useState<Vehicle[]>(cached?.vehicles ?? []),
    [addresses, setAddresses] = useState<Address[]>(cached?.addresses ?? []);
  const [prices, setPrices] = useState<
    { service_id: string; size: string; fils: number }[]
  >(cached?.prices ?? []);
  const [addonPrices, setAddonPrices] = useState<
    { addon_id: string; size: string; fils: number }[]
  >(cached?.addonPrices ?? []);
  const [calendar, setCalendar] = useState<CalendarDay[] | null>(null),
    // Times are stored with the request they answer, so a new day shows the
    // loading state without clearing anything inside an effect.
    [loadedTimes, setLoadedTimes] = useState<{
      key: string;
      list: TimeOption[];
    } | null>(null);
  const [quote, setQuote] = useState<Quote | null>(null),
    [history, setHistory] = useState<Receipt[]>(cached?.history ?? []);
  const [included, setIncluded] = useState<Included[]>(cached?.included ?? []);
  const [names, setNames] = useState<Named[]>(cached?.names ?? []);
  const nameOf = (id: string) => {
    const x = names.find((n) => n.id === id);
    return x ? name(x) : id;
  };
  const includedIn = (serviceId: string, addonId: string) =>
    included.some((i) => i.service_id === serviceId && i.addon_id === addonId);
  const [refresh, reload] = useState(0);
  const vehicle = vehicles.find((v) => v.id === d.vehicle),
    address = addresses.find((a) => a.id === d.address),
    service = services.find((s) => s.id === d.service);
  const timesKey = [
    address?.community_id,
    service?.id,
    vehicle?.size,
    d.extras.join(","),
    d.day,
    refresh,
  ].join("|");
  const times = loadedTimes?.key === timesKey ? loadedTimes.list : null;
  const communityName = (id: string) => {
    const cm = communities.find((x) => x.id === id);
    return cm ? name(cm) : "";
  };
  useEffect(() => {
    let active = true;
    async function load() {
      const [s, x, cm, v, a, p, h, ap, inc, sn, an] = await Promise.all([
        db.from("services").select("*").eq("active", true).order("sort"),
        db.from("addons").select("*").eq("active", true).order("sort"),
        db
          .from("communities")
          .select("*,zones!inner(active)")
          .eq("zones.active", true),
        user ? db.from("vehicles").select("*").order("created_at") : null,
        user ? db.from("addresses").select("*").order("created_at") : null,
        db.from("service_prices").select("*"),
        user
          ? db
              .from("bookings")
              .select("*")
              .order("created_at", { ascending: false })
          : null,
        db.from("addon_prices").select("*"),
        // Optional table: older databases simply have nothing included.
        db
          .from("service_included_addons")
          .select("*")
          .then((r) => (r.error ? { data: [], error: null } : r)),
        user ? db.from("services").select("id,name_en,name_ar") : null,
        user ? db.from("addons").select("id,name_en,name_ar") : null,
      ]);
      if (!active) return;
      const data: Loaded = {
        services: result(s),
        addons: result(x),
        communities: result(cm),
        prices: result(p),
        addonPrices: result(ap),
        vehicles: v ? result(v) : [],
        addresses: a ? result(a) : [],
        history: h ? result(h) : [],
        included: result(inc) as Included[],
        names: [
          ...(sn ? (result(sn) as Named[]) : []),
          ...(an ? (result(an) as Named[]) : []),
        ],
      };
      setServices(data.services);
      setAddons(data.addons);
      setCommunities(data.communities);
      setPrices(data.prices);
      setAddonPrices(data.addonPrices);
      setVehicles(data.vehicles);
      setAddresses(data.addresses);
      setHistory(data.history);
      setIncluded(data.included);
      setNames(data.names);
      lastLoaded = { user, data };
      setLoaded(true);
    }
    load().catch((e) => {
      if (!active) return;
      setMsg(e.message);
      setLoaded(true);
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
      db.rpc("price_quote", args)
        .single()
        .then((q) => {
          if (active) setQuote(result(q) as Quote);
        })
        .then(undefined, (e: Error) => {
          if (active) setMsg(e.message);
        });
      if (d.step === "time" && address)
        db.rpc("calendar_days", {
          ...args,
          community: address.community_id,
          first_day: dubaiDay(0),
          days: 31,
        })
          .then((r) => {
            if (!active) return;
            const list = result(r) as CalendarDay[];
            setCalendar(list);
            // Keep the chosen day if it still works, else the first free day.
            const current = list.find((x) => x.day === d.day);
            if (!current || !current.open || current.free === 0) {
              const next = list.find((x) => x.open && x.free > 0);
              if (next && next.day !== d.day)
                save({ day: next.day, start: "", request: "" });
            }
          })
          .then(undefined, (e: Error) => {
            if (active) setMsg(e.message);
          });
    }
    return () => {
      active = false;
    };
    // save is stable enough here; it only writes the draft.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [vehicle, service, address, d.step, d.extras, db, refresh]);
  useEffect(() => {
    let active = true;
    if (d.step === "time" && vehicle && service && address) {
      const request = timesKey;
      db.rpc("day_times", {
        service: service.id,
        size_class: vehicle.size,
        extras: d.extras,
        community: address.community_id,
        day: d.day,
      })
        .then((r) => {
          if (!active) return;
          const list = result(r) as TimeOption[];
          setLoadedTimes({ key: request, list });
          // A time chosen earlier may have been taken meanwhile.
          if (
            d.start &&
            !list.some((x) => x.starts_at === d.start && x.available)
          )
            save({ start: "", request: "" });
        })
        .then(undefined, (e: Error) => {
          if (active) setMsg(e.message);
        });
    }
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [timesKey, d.step, db]);
  function save(patch: Partial<Draft>) {
    const next = { ...d, ...patch };
    if (user) Storage.setItemSync(key, JSON.stringify(next));
    if (next.step !== d.step) {
      setQuote(null);
      const from = d.step;
      const to = next.step;
      setTrail((path) =>
        // A finished booking starts a fresh path: Back then goes home.
        to === "confirmed"
          ? []
          : // Returning to the screen we came from: step back along the path.
            path.at(-1) === to
            ? path.slice(0, -1)
            : // Never step back into a confirmation.
              from === "confirmed"
              ? path
              : [...path, from],
      );
    }
    setDraft(next);
  }
  function back() {
    const to = trail.at(-1);
    if (to) save({ step: to });
    else close();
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
  // Get the map ready while the customer is still on the parking form.
  useEffect(() => {
    if (d.step === "location") void prefetchMapStyle();
  }, [d.step]);
  // Android back button: step back through booking instead of leaving the app.
  useEffect(() => {
    // The map screen handles its own back press; browsers have no Back key.
    if (pinning || Platform.OS === "web") return;
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      back();
      return true;
    });
    return () => sub.remove();
  });
  const title = {
    browse: t("Wash services", "خدمات الغسيل"),
    garage: t("Your garage", "سياراتك"),
    services: t("Choose your wash", "اختر الغسيل"),
    location: t("Parking location", "موقع الموقف"),
    time: t("Choose a time", "اختر الوقت"),
    review: t("Review booking", "مراجعة الحجز"),
    confirmed: t("Booking confirmed", "تم تأكيد الحجز"),
    history: t("Your bookings", "حجوزاتك"),
  }[d.step];
  const pricesFor = (id: string) =>
    prices.filter(
      (p) => p.service_id === id && (!vehicle || p.size === vehicle.size),
    );
  // Everything the booking detail page shows, in the customer's language.
  const longDate = (date: string) =>
    new Intl.DateTimeFormat(ar ? "ar-AE" : "en-GB", {
      timeZone: "Asia/Dubai",
      weekday: "long",
      day: "numeric",
      month: "long",
    }).format(new Date(date));
  const shortDate = (date: string, part: "day" | "month" | "weekday") =>
    new Intl.DateTimeFormat(ar ? "ar-AE" : "en-GB", {
      timeZone: "Asia/Dubai",
      ...(part === "day"
        ? { day: "numeric" }
        : part === "month"
          ? { month: "short" }
          : { weekday: "short" }),
    }).format(new Date(date));
  const endOf = (b: Receipt) =>
    b.ends_at ??
    new Date(
      new Date(b.starts_at).getTime() + (b.minutes ?? 0) * 60000,
    ).toISOString();
  const isUpcoming = (b: Receipt) =>
    new Date(endOf(b)).getTime() > Date.now() &&
    b.status !== "cancelled" &&
    b.status !== "completed";
  // Customers may change or cancel a booking until shortly before it starts.
  const canChange = (b: Receipt) =>
    !!b.changeable_until &&
    (b.status === "confirmed" || b.status === "assigned") &&
    new Date(b.changeable_until).getTime() > Date.now() &&
    new Date(b.starts_at).getTime() > Date.now();
  // "09:00" on the wash day, else "Today 11:40" / "Tomorrow 18:00" / "Tue 09:00".
  const untilShort = (b: Receipt) => {
    const at = b.changeable_until!;
    const day = (iso: string) =>
      new Date(Date.parse(iso) + 4 * 3600000).toISOString().slice(0, 10);
    const d0 = day(at);
    if (d0 === day(b.starts_at)) return clock(at);
    if (d0 === dubaiDay(0)) return t("Today ", "اليوم ") + clock(at);
    if (d0 === dubaiDay(1)) return t("Tomorrow ", "غداً ") + clock(at);
    return shortDate(at, "weekday") + " " + clock(at);
  };
  function changeError(e: unknown) {
    const text = e instanceof Error ? e.message : String(e);
    if (/just booked/i.test(text))
      return t(
        "That time was just taken. Please pick another time.",
        "تم حجز هذا الوقت للتو. يرجى اختيار وقت آخر.",
      );
    if (/has passed|no longer/i.test(text))
      return t(
        "This booking can no longer be changed. Contact us if you need help.",
        "لم يعد بالإمكان تغيير هذا الحجز. تواصل معنا إذا احتجت المساعدة.",
      );
    return explain(e);
  }
  function describe(b: Receipt): DetailBooking {
    const car = vehicles.find((v) => v.id === b.vehicle_id);
    const place = addresses.find((a) => a.id === b.address_id);
    const pack = services.find((s) => s.id === b.service_id);
    const extras = (b.extras ?? []).filter((x) => !includedIn(b.service_id, x));
    return {
      id: b.id,
      status: b.status ?? "confirmed",
      reference: reference(b.id),
      service: nameOf(b.service_id),
      includes: pack ? (ar ? pack.includes_ar : pack.includes_en) : [],
      addons: extras.map(nameOf),
      date: longDate(b.starts_at),
      window: clock(b.starts_at) + " – " + clock(endOf(b)),
      duration: duration(b.minutes ?? 0),
      bookedOn: b.created_at ? time(b.created_at) : "",
      car: car
        ? {
            name: car.make + " " + car.model,
            plate: car.plate,
            size: sizeName(car.size),
            colour: car.colour,
          }
        : null,
      place: place
        ? {
            area: communityName(place.community_id),
            detail: [
              place.building,
              place.parking_level
                ? t("Level ", "الطابق ") + place.parking_level
                : "",
              place.bay ? t("Bay ", "الموقف ") + place.bay : "",
            ]
              .filter(Boolean)
              .join(" · "),
          }
        : null,
      net: money(b.net_fils ?? Math.round((b.total_fils * 10000) / 10500)),
      vat: money(
        b.vat_fils ?? b.total_fils - Math.round((b.total_fils * 10000) / 10500),
      ),
      total: money(b.total_fils),
      upcoming: isUpcoming(b),
    };
  }
  // Same car, place, package and add-ons; the customer only picks a time.
  function bookAgain(b: Receipt) {
    const active = services.some((s) => s.id === b.service_id);
    const carOk = vehicles.some((v) => v.id === b.vehicle_id);
    const placeOk = addresses.some((a) => a.id === b.address_id);
    save({
      vehicle: carOk ? (b.vehicle_id ?? "") : d.vehicle,
      address: placeOk ? (b.address_id ?? "") : d.address,
      service: active ? b.service_id : "",
      extras: active
        ? (b.extras ?? []).filter(
            (x) =>
              addons.some((a) => a.id === x) && !includedIn(b.service_id, x),
          )
        : [],
      start: "",
      request: "",
      step: !carOk
        ? "garage"
        : !active
          ? "services"
          : !placeOk
            ? "location"
            : "time",
    });
  }
  const skeleton = (count: number, height: number, label: string) =>
    Array.from({ length: count }, (_, i) => (
      <View
        key={"skeleton-" + i}
        accessible={i === 0}
        accessibilityLabel={label}
        accessibilityState={{ busy: true }}
        style={{
          height,
          borderRadius: tokens.radius.card,
          backgroundColor: c.surface,
          opacity: 1 - i * 0.25,
        }}
      />
    ));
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
              <View
                style={{ flexDirection: "row", alignItems: "center", gap: 8 }}
              >
                <Text
                  style={{
                    color: c.text,
                    fontSize: 19,
                    fontFamily: fonts.bold,
                  }}
                >
                  {name(s)}
                </Text>
                {s.popular && (
                  <View
                    style={{
                      borderRadius: 999,
                      paddingHorizontal: 8,
                      paddingVertical: 3,
                      backgroundColor: c.accent,
                    }}
                  >
                    <Text
                      style={{
                        color: c.onAccent,
                        fontSize: 11,
                        fontFamily: fonts.bold,
                      }}
                    >
                      {t("Popular", "الأكثر طلباً")}
                    </Text>
                  </View>
                )}
                {selected && <Tick color={c.accent} ink={c.onAccent} />}
              </View>
              {(ar ? s.tagline_ar : s.tagline_en) ? (
                <Text
                  style={{
                    color: c.secondary,
                    fontSize: 14,
                    lineHeight: 19,
                    fontFamily: fonts.regular,
                  }}
                >
                  {ar ? s.tagline_ar : s.tagline_en}
                </Text>
              ) : null}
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
                  {duration(s.minutes)}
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
          onPress={() =>
            save({
              service: s.id,
              // Anything this package already includes is no longer extra.
              extras: d.extras.filter((id) => !includedIn(s.id, id)),
              slot: "",
              request: "",
            })
          }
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
    const response = await db
      .rpc("book_at", {
        request_key: d.request,
        vehicle: d.vehicle,
        address: d.address,
        service: d.service,
        extras: d.extras,
        start_time: d.start,
        expected_total: d.total,
      })
      .single();
    if (response.error && /just booked/i.test(response.error.message)) {
      // Someone took this time a moment ago: go back and show fresh times.
      save({ step: "time", start: "", request: "" });
      reload((n) => n + 1);
      throw Error(
        t(
          "Sorry, someone just booked that time. Please choose another.",
          "عذراً، تم حجز هذا الموعد للتو. يرجى اختيار موعد آخر.",
        ),
      );
    }
    const receipt = result(response) as Receipt;
    setHistory((h) => [receipt, ...h.filter((b) => b.id !== receipt.id)]);
    save({ ...blank(), step: "confirmed", request: receipt.id });
    reload((n) => n + 1);
  }
  const addonPrice = (id: string) =>
    vehicle
      ? addonPrices.find((p) => p.addon_id === id && p.size === vehicle.size)
          ?.fils
      : undefined;
  const servicePrice = service ? pricesFor(service.id)[0]?.fils : undefined;
  // Shown while choosing; the server's quote on the review screen is final.
  const estimate =
    servicePrice === undefined
      ? undefined
      : servicePrice +
        d.extras.reduce((sum, id) => sum + (addonPrice(id) ?? 0), 0);
  const position = (journey as readonly string[]).indexOf(d.step);
  const footer =
    d.step === "services" && service ? (
      <View style={{ gap: 10 }}>
        <View
          style={{
            flexDirection: "row",
            alignItems: "baseline",
            justifyContent: "space-between",
            gap: 12,
          }}
        >
          <Text
            numberOfLines={1}
            style={{
              flex: 1,
              color: c.secondary,
              fontSize: 14,
              fontFamily: fonts.medium,
            }}
          >
            {name(service) +
              (d.extras.length
                ? " + " +
                  d.extras.length +
                  t(d.extras.length === 1 ? " add-on" : " add-ons", " إضافة")
                : "")}
          </Text>
          {estimate !== undefined && (
            <Text
              style={{
                color: c.text,
                fontSize: 22,
                fontFamily: fonts.bold,
              }}
            >
              {money(estimate)}
            </Text>
          )}
        </View>
        {action(
          t("Continue to parking", "التالي: الموقف"),
          () => go("location"),
          "parking",
        )}
      </View>
    ) : d.step === "time" ? (
      action(
        d.start
          ? t("Continue", "متابعة") +
              " · " +
              dayLabel(d.day) +
              ", " +
              clock(d.start)
          : t("Choose a time", "اختر موعداً"),
        () => {
          if (!d.start)
            throw Error(t("Choose a time first.", "اختر موعداً أولاً."));
          go("review");
        },
        "continue-time",
      )
    ) : d.step === "browse" ? (
      user ? (
        action(t("Book a wash", "احجز غسيلاً"), () => go("garage"), "book")
      ) : (
        action(
          t("Sign in to book", "سجّل الدخول للحجز"),
          () => {
            resumeBookingAt("garage");
            openAuth();
          },
          "start-sign-in",
        )
      )
    ) : null;
  const openedBooking = opened ? history.find((b) => b.id === opened) : null;
  if (openedBooking && d.step === "history")
    return (
      <BookingDetail
        c={c}
        ar={ar}
        b={describe(openedBooking)}
        statusName={statusName}
        close={() => setOpened(null)}
        bookAgain={() => {
          setOpened(null);
          bookAgain(openedBooking);
        }}
        change={
          canChange(openedBooking) ? (
            <ChangeBooking
              key={openedBooking.id + openedBooking.starts_at}
              c={c}
              ar={ar}
              clock={clock}
              dayLabel={dayLabel}
              api={{
                until: new Date(openedBooking.changeable_until!).getTime(),
                current: openedBooking.starts_at,
                days: Array.from({ length: 14 }, (_, i) => dubaiDay(i)),
                times: async (day) =>
                  result(
                    await db.rpc("my_day_times", {
                      booking: openedBooking.id,
                      day,
                    }),
                  ) as TimeOption[],
                move: async (start) => {
                  try {
                    result(
                      await db.rpc("move_my_booking", {
                        booking: openedBooking.id,
                        start_time: start,
                      }),
                    );
                  } catch (e) {
                    throw new Error(changeError(e));
                  }
                  reload((n) => n + 1);
                },
                cancel: async () => {
                  try {
                    result(
                      await db.rpc("cancel_my_booking", {
                        booking: openedBooking.id,
                      }),
                    );
                  } catch (e) {
                    throw new Error(changeError(e));
                  }
                  reload((n) => n + 1);
                },
              }}
            />
          ) : null
        }
      />
    );
  if (pinning)
    return (
      <ParkingMap
        c={c}
        ar={ar}
        communityName={communityName}
        initial={
          val("lat") && val("lng")
            ? { latitude: Number(val("lat")), longitude: Number(val("lng")) }
            : null
        }
        back={() => setPinning(false)}
        done={(point, communityId) => {
          const known = communities.some((cm) => cm.id === communityId);
          setFields((old) => ({
            ...old,
            lat: point.latitude.toFixed(6),
            lng: point.longitude.toFixed(6),
            ...(known ? { community: communityId } : {}),
          }));
          setPinning(false);
        }}
      />
    );
  return (
    <View style={{ flex: 1 }}>
      <PageScroll
        key={d.step}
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
            onPress={back}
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
        {d.step === "garage" &&
          !loaded &&
          skeleton(3, 88, t("Loading your vehicles", "جارٍ تحميل سياراتك"))}
        {d.step === "garage" && loaded && (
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
                    {[
                      sizeName(v.size),
                      vehicleColours.find((x) => x.id === v.colour)?.[
                        ar ? "ar" : "en"
                      ],
                    ]
                      .filter(Boolean)
                      .join(" · ")}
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
                    {[
                      parsePlate(v.plate).emirate?.id,
                      parsePlate(v.plate).code,
                      parsePlate(v.plate).number,
                    ]
                      .filter(Boolean)
                      .join(" ")}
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
              <VehicleForm
                c={c}
                ar={ar}
                busy={busy}
                sizeName={sizeName}
                sizeHint={sizeHint}
                save={(vehicle) =>
                  void run(async () => {
                    const v = result(
                      await db
                        .from("vehicles")
                        .insert(vehicle)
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
                  })
                }
              />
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
            {vehicle && addons.some((x) => addonPrice(x.id) !== undefined) && (
              <View style={{ gap: 4, marginTop: 8 }}>
                {section(t("Make it even better", "أضف لمسة إضافية"))}
                {note(
                  t(
                    "Optional extras, done during the same visit.",
                    "إضافات اختيارية تُنجز في الزيارة نفسها.",
                  ),
                )}
              </View>
            )}
            {vehicle &&
              addons.map((x) => {
                const price = addonPrice(x.id);
                if (price === undefined) return null;
                const inPackage = !!service && includedIn(service.id, x.id);
                const selected = inPackage || d.extras.includes(x.id);
                const description = ar ? x.description_ar : x.description_en;
                const unit = ar ? x.unit_ar : x.unit_en;
                return (
                  <Pressable
                    key={x.id}
                    testID={"extra-" + x.id}
                    accessibilityRole="checkbox"
                    accessibilityState={{
                      checked: selected,
                      disabled: inPackage,
                    }}
                    accessibilityLabel={
                      name(x) +
                      ", " +
                      (inPackage
                        ? t("included in your package", "مشمول في باقتك")
                        : money(price))
                    }
                    accessibilityHint={description || undefined}
                    onPress={() => {
                      if (inPackage) return;
                      save({
                        extras: selected
                          ? d.extras.filter((id) => id !== x.id)
                          : [...d.extras, x.id],
                        request: "",
                      });
                    }}
                    style={({ pressed }) => ({
                      minHeight: 72,
                      borderRadius: tokens.radius.control,
                      paddingHorizontal: 16,
                      paddingVertical: 14,
                      flexDirection: "row",
                      alignItems: "flex-start",
                      gap: 14,
                      borderWidth: selected && !inPackage ? 2 : 1,
                      borderColor:
                        selected && !inPackage ? c.accent : c.hairline,
                      backgroundColor:
                        selected || (pressed && !inPackage)
                          ? c.selected
                          : c.surface,
                    })}
                  >
                    <View
                      style={{
                        width: 24,
                        height: 24,
                        marginTop: 1,
                        borderRadius: 7,
                        borderWidth: 2,
                        borderColor: inPackage
                          ? c.highlight
                          : selected
                            ? c.accent
                            : c.border,
                        backgroundColor: inPackage
                          ? c.highlight
                          : selected
                            ? c.accent
                            : "transparent",
                        alignItems: "center",
                        justifyContent: "center",
                      }}
                    >
                      {selected && (
                        <View
                          style={{
                            width: 10,
                            height: 5,
                            marginTop: -2,
                            borderLeftWidth: 2,
                            borderBottomWidth: 2,
                            borderColor: c.onAccent,
                            transform: [{ rotate: "-45deg" }],
                          }}
                        />
                      )}
                    </View>
                    <View style={{ flex: 1, gap: 3 }}>
                      <Text
                        style={{
                          color: c.text,
                          fontSize: 16,
                          fontFamily: fonts.semibold,
                        }}
                      >
                        {name(x)}
                      </Text>
                      {description ? (
                        <Text
                          style={{
                            color: c.secondary,
                            fontSize: 13,
                            lineHeight: 18,
                            fontFamily: fonts.regular,
                          }}
                        >
                          {description}
                        </Text>
                      ) : null}
                      {!inPackage && (
                        <Text
                          style={{
                            color: c.secondary,
                            fontSize: 12,
                            fontFamily: fonts.medium,
                          }}
                        >
                          {"+" +
                            duration(x.minutes) +
                            (unit ? " · " + unit : "")}
                        </Text>
                      )}
                    </View>
                    {inPackage ? (
                      <View
                        style={{
                          borderRadius: 999,
                          paddingHorizontal: 10,
                          paddingVertical: 4,
                          backgroundColor: c.background,
                          borderWidth: 1,
                          borderColor: c.highlight,
                        }}
                      >
                        <Text
                          style={{
                            color: c.accent,
                            fontSize: 12,
                            fontFamily: fonts.bold,
                          }}
                        >
                          {t("Included", "مشمول")}
                        </Text>
                      </View>
                    ) : (
                      <Text
                        style={{
                          color: c.accent,
                          fontSize: 16,
                          fontFamily: fonts.bold,
                        }}
                      >
                        {"+" + money(price)}
                      </Text>
                    )}
                  </Pressable>
                );
              })}
            {vehicle && vehicle.size !== "bike" && (
              <SpecialistCard c={c} ar={ar} />
            )}
          </>
        )}
        {d.step === "location" &&
          !loaded &&
          skeleton(3, 88, t("Loading your parking spots", "جارٍ تحميل مواقفك"))}
        {d.step === "location" && loaded && (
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
                <LocateCard
                  c={c}
                  ar={ar}
                  communityName={communityName}
                  onFound={(point, areaId, building) =>
                    setFields((old) => ({
                      ...old,
                      lat: point.latitude.toFixed(6),
                      lng: point.longitude.toFixed(6),
                      ...(areaId && communities.some((cm) => cm.id === areaId)
                        ? { community: areaId }
                        : {}),
                      // Never overwrite what the customer typed.
                      ...(building && !old.building?.trim()
                        ? { building }
                        : {}),
                    }))
                  }
                  onAdjust={() => setPinning(true)}
                />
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
                {
                  <Pressable
                    testID="open-map"
                    accessibilityRole="button"
                    onPress={() => setPinning(true)}
                    style={({ pressed }) => ({
                      flexDirection: "row",
                      alignItems: "center",
                      gap: 14,
                      minHeight: 76,
                      padding: 16,
                      borderRadius: tokens.radius.card,
                      borderWidth: val("lat") ? 2 : 1,
                      borderColor: val("lat") ? c.accent : c.hairline,
                      backgroundColor: pressed
                        ? c.selected
                        : val("lat")
                          ? c.selected
                          : c.surface,
                    })}
                  >
                    <View
                      style={{
                        width: 44,
                        height: 44,
                        borderRadius: 22,
                        backgroundColor: c.accent,
                        alignItems: "center",
                        justifyContent: "center",
                      }}
                    >
                      <View
                        style={{
                          width: 14,
                          height: 14,
                          borderRadius: 7,
                          borderWidth: 3,
                          borderColor: c.onAccent,
                        }}
                      />
                    </View>
                    <View style={{ flex: 1, gap: 2 }}>
                      <Text
                        style={{
                          color: c.text,
                          fontSize: 16,
                          fontFamily: fonts.semibold,
                        }}
                      >
                        {val("lat")
                          ? t(
                              "Spot pinned on the map",
                              "تم تحديد الموقع على الخريطة",
                            )
                          : t(
                              "Or pin your spot on the map",
                              "أو حدّد موقعك على الخريطة",
                            )}
                      </Text>
                      <Text
                        style={{
                          color: c.secondary,
                          fontSize: 14,
                          fontFamily: fonts.regular,
                        }}
                      >
                        {val("lat")
                          ? t("Tap to adjust", "اضغط للتعديل")
                          : t(
                              "Helps your washer find the car faster",
                              "يساعد فريق الغسيل على إيجاد السيارة أسرع",
                            )}
                      </Text>
                    </View>
                    <Text
                      accessible={false}
                      style={{
                        color: c.accent,
                        fontSize: 20,
                        fontFamily: fonts.semibold,
                      }}
                    >
                      {ar ? "‹" : "›"}
                    </Text>
                  </Pressable>
                }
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
          <Calendar
            key={d.day.slice(0, 7)}
            c={c}
            dark={dark}
            ar={ar}
            days={calendar}
            times={times}
            day={d.day}
            start={d.start}
            minutes={quote?.minutes ?? null}
            today={dubaiDay(0)}
            onDay={(day) => save({ day, start: "", request: "" })}
            onTime={(start) =>
              quote &&
              save({
                start,
                total: quote.total_fils,
                request:
                  Date.now().toString(36) +
                  "-" +
                  Math.random().toString(36).slice(2),
              })
            }
          />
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
        {d.step === "history" &&
          !loaded &&
          skeleton(3, 112, t("Loading your bookings", "جارٍ تحميل حجوزاتك"))}
        {d.step === "history" && loaded && (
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
            {history.length > 0 && (
              <View
                style={{
                  flexDirection: "row",
                  borderRadius: tokens.radius.card,
                  backgroundColor: c.accent,
                  padding: 18,
                  gap: 12,
                }}
              >
                {[
                  {
                    label: t("Washes booked", "غسلات محجوزة"),
                    value: String(
                      history.filter((x) => x.status !== "cancelled").length,
                    ),
                  },
                  {
                    label: t("Total spent", "إجمالي الإنفاق"),
                    value: money(
                      history
                        .filter((x) => x.status !== "cancelled")
                        .reduce((sum, x) => sum + x.total_fils, 0),
                    ),
                  },
                ].map((k) => (
                  <View key={k.label} style={{ flex: 1, gap: 2 }}>
                    <Text
                      style={{
                        color: c.onAccent,
                        opacity: 0.85,
                        fontSize: 13,
                        fontFamily: fonts.medium,
                      }}
                    >
                      {k.label}
                    </Text>
                    <Text
                      maxFontSizeMultiplier={1.3}
                      style={{
                        color: c.onAccent,
                        fontSize: 24,
                        fontFamily: fonts.bold,
                      }}
                    >
                      {k.value}
                    </Text>
                  </View>
                ))}
              </View>
            )}
            {[
              {
                id: "upcoming",
                title: t("Upcoming", "القادمة"),
                rows: history
                  .filter(isUpcoming)
                  .sort((x, y) => x.starts_at.localeCompare(y.starts_at)),
              },
              {
                id: "past",
                title: t("Past", "السابقة"),
                rows: history
                  .filter((x) => !isUpcoming(x))
                  .sort((x, y) => y.starts_at.localeCompare(x.starts_at)),
              },
            ]
              .filter((g) => g.rows.length > 0)
              .map((g) => (
                <View key={g.id} style={{ gap: 12 }}>
                  {section(g.title)}
                  {g.rows.map((b, i) => {
                    const car = vehicles.find((v) => v.id === b.vehicle_id);
                    const place = addresses.find((x) => x.id === b.address_id);
                    const cancelled = b.status === "cancelled";
                    return (
                      <Animated.View
                        key={b.id}
                        entering={FadeInDown.delay(
                          Math.min(i, 6) * 50,
                        ).duration(240)}
                      >
                        <Pressable
                          testID={"booking-" + b.id}
                          accessibilityRole="button"
                          accessibilityLabel={
                            nameOf(b.service_id) +
                            ", " +
                            longDate(b.starts_at) +
                            " " +
                            clock(b.starts_at) +
                            ", " +
                            money(b.total_fils) +
                            ", " +
                            statusName(b.status ?? "confirmed")
                          }
                          accessibilityHint={t(
                            "Opens the booking details",
                            "يفتح تفاصيل الحجز",
                          )}
                          onPress={() => setOpened(b.id)}
                          style={({ pressed }) => ({
                            flexDirection: "row",
                            gap: 14,
                            borderRadius: tokens.radius.card,
                            borderWidth: 1,
                            borderColor: c.hairline,
                            backgroundColor: pressed
                              ? c.selected
                              : c.background,
                            padding: 14,
                            opacity: cancelled ? 0.7 : 1,
                            transform: [{ scale: pressed ? 0.985 : 1 }],
                            shadowColor: "#000",
                            shadowOpacity: dark ? 0 : 0.05,
                            shadowRadius: 10,
                            shadowOffset: { width: 0, height: 3 },
                            elevation: dark ? 0 : 1,
                          })}
                        >
                          {/* Date badge */}
                          <View
                            style={{
                              width: 58,
                              borderRadius: 16,
                              paddingVertical: 8,
                              alignItems: "center",
                              justifyContent: "center",
                              backgroundColor:
                                g.id === "upcoming" ? c.accent : c.surface,
                            }}
                          >
                            <Text
                              style={{
                                color:
                                  g.id === "upcoming"
                                    ? c.onAccent
                                    : c.secondary,
                                fontSize: 12,
                                fontFamily: fonts.semibold,
                              }}
                            >
                              {shortDate(b.starts_at, "weekday")}
                            </Text>
                            <Text
                              maxFontSizeMultiplier={1.2}
                              style={{
                                color:
                                  g.id === "upcoming" ? c.onAccent : c.text,
                                fontSize: 22,
                                lineHeight: 26,
                                fontFamily: fonts.bold,
                              }}
                            >
                              {shortDate(b.starts_at, "day")}
                            </Text>
                            <Text
                              style={{
                                color:
                                  g.id === "upcoming"
                                    ? c.onAccent
                                    : c.secondary,
                                fontSize: 12,
                                fontFamily: fonts.medium,
                              }}
                            >
                              {shortDate(b.starts_at, "month")}
                            </Text>
                          </View>
                          <View style={{ flex: 1, gap: 4 }}>
                            <View
                              style={{
                                flexDirection: "row",
                                alignItems: "flex-start",
                                gap: 8,
                              }}
                            >
                              <Text
                                numberOfLines={2}
                                style={{
                                  flex: 1,
                                  color: c.text,
                                  fontSize: 16,
                                  lineHeight: 21,
                                  fontFamily: fonts.bold,
                                }}
                              >
                                {nameOf(b.service_id)}
                              </Text>
                              <View
                                style={{
                                  borderRadius: 999,
                                  paddingHorizontal: 9,
                                  paddingVertical: 3,
                                  backgroundColor: cancelled
                                    ? c.surface
                                    : c.selected,
                                }}
                              >
                                <Text
                                  style={{
                                    color: cancelled ? c.secondary : c.accent,
                                    fontSize: 11,
                                    fontFamily: fonts.semibold,
                                  }}
                                >
                                  {statusName(b.status ?? "confirmed")}
                                </Text>
                              </View>
                            </View>
                            <Text
                              numberOfLines={1}
                              style={{
                                color: c.secondary,
                                fontSize: 13,
                                fontFamily: fonts.regular,
                              }}
                            >
                              {clock(b.starts_at) +
                                (place
                                  ? " · " + communityName(place.community_id)
                                  : "")}
                            </Text>
                            {car && (
                              <Text
                                numberOfLines={1}
                                style={{
                                  color: c.secondary,
                                  fontSize: 13,
                                  fontFamily: fonts.regular,
                                }}
                              >
                                {car.make + " " + car.model + " · " + car.plate}
                              </Text>
                            )}
                            {canChange(b) && (
                              <Text
                                numberOfLines={1}
                                style={{
                                  color: c.accent,
                                  fontSize: 13,
                                  fontFamily: fonts.semibold,
                                }}
                              >
                                {t(
                                  "Change or cancel until ",
                                  "التغيير أو الإلغاء حتى ",
                                ) + untilShort(b)}
                              </Text>
                            )}
                            <View
                              style={{
                                flexDirection: "row",
                                justifyContent: "space-between",
                                alignItems: "center",
                                marginTop: 4,
                              }}
                            >
                              <Text
                                style={{
                                  color: c.accent,
                                  fontSize: 16,
                                  fontFamily: fonts.bold,
                                }}
                              >
                                {money(b.total_fils)}
                              </Text>
                              <Text
                                style={{
                                  color: c.accent,
                                  fontSize: 13,
                                  fontFamily: fonts.semibold,
                                }}
                              >
                                {t("Details", "التفاصيل") + (ar ? " ‹" : " ›")}
                              </Text>
                            </View>
                          </View>
                        </Pressable>
                      </Animated.View>
                    );
                  })}
                </View>
              ))}
          </>
        )}
      </PageScroll>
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
    </View>
  );
}
