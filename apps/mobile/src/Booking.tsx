import { useState, useEffect, useRef } from "react";
import MapView, { Marker } from "react-native-maps";
import {
  Platform,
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
import { palettes } from "@baywash/ui";
import { createBackend } from "./backend/auth";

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
let instance: Backend | undefined;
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
      <Pressable
        accessibilityRole="button"
        onPress={close}
        style={{ padding: 16 }}
      >
        <Text style={{ color: c.accent }}>
          {ar ? "العودة إلى التفضيلات" : "Back to preferences"}
        </Text>
      </Pressable>
      {!backend ? (
        <Text style={{ padding: 20, color: c.text }}>
          {ar
            ? "يجب إعداد اتصال Supabase لهذا الإصدار."
            : "This build needs the Supabase URL and publishable key."}
        </Text>
      ) : !ready ? (
        <ActivityIndicator />
      ) : (
        <Flow key={user ?? "guest"} {...{ backend, user, ar, dark }} />
      )}
    </SafeAreaView>
  );
}

function Flow({
  backend,
  user,
  ar,
  dark,
}: {
  backend: Backend;
  user: string | null;
  ar: boolean;
  dark: boolean;
}) {
  const db = backend.client,
    c = palettes[dark ? "dark" : "light"];
  const t = (en: string, arabic: string) => (ar ? arabic : en);
  const name = (row: Named) => (ar ? row.name_ar : row.name_en);
  const money = (fils: number) =>
    new Intl.NumberFormat(ar ? "ar-AE" : "en-AE", {
      style: "currency",
      currency: "AED",
    }).format(fils / 100);
  const time = (date: string) =>
    new Intl.DateTimeFormat(ar ? "ar-AE" : "en-GB", {
      timeZone: "Asia/Dubai",
      day: "numeric",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date(date));
  const key = "booking.v1." + user;
  const [d, setDraft] = useState<Draft>(() => {
    try {
      return {
        ...blank(),
        ...JSON.parse(user ? (Storage.getItemSync(key) ?? "{}") : "{}"),
      };
    } catch {
      return blank();
    }
  });
  const [msg, setMsg] = useState(""),
    [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const [fields, setFields] = useState<Record<string, string>>({});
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
    [signed, setSigned] = useState(false),
    [sms, setSms] = useState(false);
  const vehicle = vehicles.find((v) => v.id === d.vehicle),
    address = addresses.find((a) => a.id === d.address),
    service = services.find((s) => s.id === d.service);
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
  async function run(fn: () => void | Promise<void>) {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setMsg("");
    try {
      await fn();
    } catch (e) {
      setMsg(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
      lock.current = false;
    }
  }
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
      disabled={busy}
      onPress={() => void run(fn)}
      style={{
        padding: 14,
        borderWidth: 1,
        borderRadius: 12,
        borderColor: selected ? c.accent : c.border,
        backgroundColor: selected ? c.selected : c.surface,
      }}
    >
      <Text style={{ color: c.text, fontWeight: selected ? "700" : "500" }}>
        {selected ? "✓ " : ""}
        {label}
      </Text>
    </Pressable>
  );
  const note = (label: string) => (
    <Text style={{ color: c.secondary, fontSize: 16 }}>{label}</Text>
  );
  const field = (id: string, label: string, secret = false) => (
    <View key={id}>
      <Text style={{ color: c.text }}>{label}</Text>
      <TextInput
        accessibilityLabel={label}
        testID={id}
        value={fields[id] ?? ""}
        onChangeText={(v) => setFields((f) => ({ ...f, [id]: v }))}
        secureTextEntry={secret}
        autoCapitalize="none"
        style={{
          borderBottomWidth: 1,
          borderColor: c.border,
          color: c.text,
          minHeight: 48,
        }}
      />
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
  }[d.step];
  const pricesFor = (id: string) =>
    prices.filter(
      (p) => p.service_id === id && (!vehicle || p.size === vehicle.size),
    );
  function catalog(select: boolean) {
    return services.map((s) => {
      const ps = pricesFor(s.id);
      if (!ps.length) return null;
      const label =
        name(s) +
        " · " +
        money(Math.min(...ps.map((p) => p.fils))) +
        " · " +
        s.minutes +
        t(" min", " دقيقة");
      return (
        <View key={s.id} style={{ gap: 5 }}>
          {select
            ? button(
                label,
                () => save({ service: s.id, slot: "", request: "" }),
                "service-" + s.id,
                d.service === s.id,
              )
            : note(label)}
          {note((ar ? s.includes_ar : s.includes_en).join(" · "))}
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
  return (
    <ScrollView
      key={d.step}
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={{ padding: 20, gap: 12 }}
    >
      <Text
        accessibilityRole="header"
        style={{ fontSize: 30, color: c.text, fontFamily: "Bricolage" }}
      >
        {title}
      </Text>
      {msg ? (
        <>
          <Text accessibilityRole="alert" style={{ color: c.text }}>
            {msg}
          </Text>
          {button(t("Refresh", "تحديث"), () => reload((n) => n + 1))}
        </>
      ) : null}
      {busy && <ActivityIndicator />}
      {d.step === "browse" && (
        <>
          {catalog(false)}
          {user ? (
            <>
              {button(
                t("Book a wash", "احجز غسيلاً"),
                () => go("garage"),
                "book",
              )}
              {button(t("Booking history", "سجل الحجوزات"), () =>
                go("history"),
              )}
              {button(t("Sign out", "تسجيل الخروج"), async () => {
                const r = await db.auth.signOut();
                if (r.error) throw r.error;
              })}
            </>
          ) : (
            <>
              {button(t("Continue with phone", "المتابعة بالهاتف"), () => {
                setSms(true);
                setSigned(false);
              })}
              {button(
                t("Continue with email", "المتابعة بالبريد الإلكتروني"),
                () => {
                  setSigned(true);
                  setSms(false);
                },
                "email-auth",
              )}
              {sms && (
                <>
                  {field(
                    "phone",
                    t("Phone with country code", "الهاتف مع رمز الدولة"),
                  )}
                  {button(t("Send code", "إرسال الرمز"), async () => {
                    result(await backend.requestPhoneCode(val("phone")));
                    setMsg(t("Check your text messages", "تحقق من رسائلك"));
                  })}
                  {field("otp", t("Six-digit code", "الرمز من ستة أرقام"))}
                  {button(t("Verify", "تحقق"), async () => {
                    result(
                      await backend.verifyPhoneCode(val("phone"), val("otp")),
                    );
                  })}
                </>
              )}
              {signed && (
                <>
                  {field("email", t("Email", "البريد الإلكتروني"))}
                  {field("password", t("Password", "كلمة المرور"), true)}
                  {button(
                    t("Sign in", "دخول"),
                    async () => {
                      const r = await backend.signInEmail(
                        val("email"),
                        fields.password ?? "",
                      );
                      if (r.error) throw r.error;
                    },
                    "sign-in",
                  )}
                  {button(t("Create account", "إنشاء حساب"), async () => {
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
                  })}
                </>
              )}
            </>
          )}
        </>
      )}
      {d.step === "garage" && (
        <>
          {vehicles.map((v) =>
            button(
              v.make + " " + v.model + " · " + v.plate,
              () =>
                save({
                  vehicle: v.id,
                  step: "services",
                  service: "",
                  extras: [],
                  slot: "",
                  request: "",
                }),
              "vehicle-" + v.id,
            ),
          )}
          {field("make", t("Make", "الشركة"))}
          {field("model", t("Model", "الطراز"))}
          {field("colour", t("Colour", "اللون"))}
          {field("plate", t("Plate number", "رقم اللوحة"))}
          {(["sedan", "suv", "large_suv", "bike"] as const).map((size, i) =>
            button(
              t(
                ["Sedan", "SUV", "Large SUV", "Motorbike"][i]!,
                ["سيدان", "دفع رباعي", "دفع رباعي كبير", "دراجة"][i]!,
              ),
              () => setFields((f) => ({ ...f, size })),
              "size-" + size,
              fields.size === size,
            ),
          )}
          {button(
            t("Save vehicle", "حفظ السيارة"),
            async () => {
              const make = val("make"),
                model = val("model"),
                plate = val("plate");
              const size =
                fields.size ??
                models.find(
                  (m) =>
                    m.make.toLowerCase() === make.toLowerCase() &&
                    m.model.toLowerCase() === model.toLowerCase(),
                )?.size;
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
                  .insert({ make, model, plate, size, colour: val("colour") })
                  .select()
                  .single(),
              ) as Vehicle;
              setVehicles((old) => [...old, v]);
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
      {d.step === "services" && (
        <>
          {catalog(true)}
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
            button(
              t("Choose parking", "اختر الموقف"),
              () => go("location"),
              "parking",
            )}
        </>
      )}
      {d.step === "location" && (
        <>
          {addresses.map((a) =>
            button(
              a.building + " · " + a.bay,
              () =>
                save({ address: a.id, step: "time", slot: "", request: "" }),
              "address-" + a.id,
            ),
          )}
          {note(t("Choose a covered community", "اختر منطقة ضمن التغطية"))}
          {communities.map((cm) =>
            button(
              name(cm),
              () => setFields((f) => ({ ...f, community: cm.id })),
              "community-" + cm.id,
              fields.community === cm.id,
            ),
          )}
          {field("building", t("Building", "المبنى"))}
          {field("bay", t("Parking bay", "رقم الموقف"))}
          {field("level", t("Parking level", "الطابق"))}
          {field("notes", t("Access notes", "ملاحظات الدخول"))}
          {(Platform.OS === "ios" ||
            !!process.env.EXPO_PUBLIC_ANDROID_MAPS_KEY) && (
            <>
              {note(
                t(
                  "Tap the map to pin your parking spot",
                  "اضغط على الخريطة لتحديد موقفك",
                ),
              )}
              <MapView
                style={{ height: 220 }}
                initialRegion={{
                  latitude: 25.12,
                  longitude: 55.21,
                  latitudeDelta: 0.35,
                  longitudeDelta: 0.35,
                }}
                onPress={(event) => {
                  const { latitude, longitude } = event.nativeEvent.coordinate;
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
            </>
          )}
          {field("lat", t("Map pin latitude (optional)", "خط العرض (اختياري)"))}
          {field(
            "lng",
            t("Map pin longitude (optional)", "خط الطول (اختياري)"),
          )}
          {button(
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
                  (!Number.isFinite(latitude) || Math.abs(latitude) > 90)) ||
                (longitude !== null &&
                  (!Number.isFinite(longitude) || Math.abs(longitude) > 180))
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
              save({ address: a.id, step: "time", slot: "", request: "" });
            },
            "save-parking",
          )}
        </>
      )}
      {d.step === "time" && (
        <>
          {note(t("All times are in Dubai time.", "جميع المواعيد بتوقيت دبي."))}
          {Array.from({ length: 8 }, (_, i) => dubaiDay(i)).map((day) =>
            button(
              day,
              () => save({ day, slot: "", request: "" }),
              "day-" + day,
              d.day === day,
            ),
          )}
          {quote &&
            !slots.length &&
            note(
              t(
                "No times available. Choose another day.",
                "لا توجد مواعيد. اختر يوماً آخر.",
              ),
            )}
          {quote &&
            slots.map((s) =>
              button(
                time(s.starts_at),
                () =>
                  save({
                    slot: s.id,
                    start: s.starts_at,
                    total: quote.total_fils,
                    request:
                      Date.now().toString(36) +
                      "-" +
                      Math.random().toString(36).slice(2),
                    step: "review",
                  }),
                "slot-" + s.id,
              ),
            )}
        </>
      )}
      {d.step === "review" && (
        <>
          {note(
            [
              vehicle?.plate,
              service && name(service),
              ...addons.filter((a) => d.extras.includes(a.id)).map(name),
              address?.building,
              address?.bay,
              d.start && time(d.start),
            ]
              .filter(Boolean)
              .join(" · "),
          )}
          {address?.latitude != null &&
            button(t("View parking on map", "عرض الموقف على الخريطة"), () =>
              Linking.openURL(
                "https://www.google.com/maps/search/?api=1&query=" +
                  address.latitude +
                  "," +
                  address.longitude,
              ),
            )}
          {quote && (
            <>
              {note(
                t("Subtotal", "المجموع الفرعي") + " " + money(quote.net_fils),
              )}
              {note(t("VAT", "الضريبة") + " " + money(quote.vat_fils))}
              {note(
                t("Cash due on service", "النقد المستحق عند الخدمة") +
                  " " +
                  money(quote.total_fils),
              )}
              {button(
                t("Confirm cash booking", "تأكيد الحجز النقدي"),
                confirm,
                "confirm-cash",
              )}
            </>
          )}
        </>
      )}
      {d.step === "confirmed" && (
        <>
          {note(t("Booking reference", "مرجع الحجز") + " " + d.request)}
          {button(
            t("View my bookings", "عرض حجوزاتي"),
            () => go("history"),
            "view-history",
          )}
        </>
      )}
      {d.step === "history" && (
        <>
          {history.length === 0 &&
            note(t("No bookings yet.", "لا توجد حجوزات بعد."))}
          {history.map((b) => (
            <View key={b.id}>
              {note(
                (services.find((s) => s.id === b.service_id)
                  ? name(services.find((s) => s.id === b.service_id)!)
                  : b.service_id) +
                  " · " +
                  time(b.starts_at) +
                  " · " +
                  money(b.total_fils),
              )}
              {note(b.id)}
            </View>
          ))}
        </>
      )}
      {d.step !== "browse" &&
        button(t("Back", "رجوع"), () =>
          go(
            (
              {
                garage: "browse",
                services: "garage",
                location: "services",
                time: "location",
                review: "time",
                confirmed: "history",
                history: "browse",
              } as const
            )[d.step as Exclude<Step, "browse">],
          ),
        )}
    </ScrollView>
  );
}
