import { useState } from "react";
import {
  KeyboardAvoidingView,
  Pressable,
  ScrollView,
  StatusBar,
  Text,
  TextInput,
  View,
  type TextInputProps,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Button, Theme, fonts, palettes, tokens } from "@baywash/ui";
import { getBackend } from "./backend";
import type { PreferencesApi } from "./usePreferences";

export type AuthMode = "signup" | "login";

// One action at a time per screen; a second tap is ignored until it settles.
const running = new WeakSet<object>();

export function Auth({
  prefs,
  mode,
  setMode,
  back,
  done,
}: {
  prefs: PreferencesApi;
  mode: AuthMode;
  setMode: (mode: AuthMode) => void;
  back: () => void;
  done: () => void;
}) {
  const { dark, rtl } = prefs;
  const c = palettes[dark ? "dark" : "light"];
  const t = (en: string, ar: string) => (rtl ? ar : en);
  const backend = getBackend();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState<"" | "email" | "google">("");
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");
  const [focus, setFocus] = useState("");
  const [token] = useState(() => ({}));
  const signup = mode === "signup";

  function explain(e: unknown) {
    const issues =
      e && typeof e === "object" && "issues" in e && Array.isArray(e.issues)
        ? (e.issues as { code?: string; format?: string }[])
        : null;
    if (issues?.length)
      return issues[0]!.format === "email"
        ? t(
            "Enter a full email address, like name@example.com.",
            "أدخل بريداً إلكترونياً كاملاً، مثل name@example.com.",
          )
        : t(
            "Use a password with at least 8 characters.",
            "استخدم كلمة مرور من 8 أحرف على الأقل.",
          );
    const code =
      e && typeof e === "object" && "code" in e ? String(e.code) : "";
    const text = e instanceof Error ? e.message : String(e);
    if (code === "10" || /DEVELOPER_ERROR/i.test(text))
      return t(
        "Google sign-in isn't set up for this version of the app yet. Please use email for now.",
        "تسجيل الدخول عبر Google غير مُعدّ لهذه النسخة بعد. استخدم البريد حالياً.",
      );
    if (/play.?services/i.test(code + text))
      return t(
        "This phone needs Google Play services to continue with Google.",
        "يحتاج هذا الهاتف إلى خدمات Google Play للمتابعة عبر Google.",
      );
    if (/provider is not enabled|unsupported provider/i.test(text))
      return t(
        "Google sign-in is switched off on our side. Please use email for now.",
        "تسجيل الدخول عبر Google غير مفعّل لدينا. استخدم البريد حالياً.",
      );
    if (/invalid login credentials/i.test(text))
      return t(
        "That email and password don't match. Check them, or sign up if you're new.",
        "البريد وكلمة المرور غير متطابقين. تحقق منهما أو أنشئ حساباً إن كنت جديداً.",
      );
    if (/email not confirmed/i.test(text))
      return t(
        "This account is waiting for email confirmation. Continue with Google instead, or contact us.",
        "هذا الحساب بانتظار تأكيد البريد. تابع عبر Google أو تواصل معنا.",
      );
    if (/already registered|already exists/i.test(text))
      return t(
        "This email already has an account. Log in instead.",
        "لهذا البريد حساب بالفعل. سجّل الدخول بدلاً من ذلك.",
      );
    if (/network|fetch|timeout|aborted/i.test(text))
      return t(
        "We couldn't reach BayWash. Check your connection and try again.",
        "تعذّر الاتصال بـ BayWash. تحقق من الاتصال وحاول مجدداً.",
      );
    return t(
      "Something went wrong. Please try again.",
      "حدث خطأ ما. حاول مجدداً.",
    );
  }

  async function run(kind: "email" | "google", fn: () => Promise<boolean>) {
    if (running.has(token)) return;
    running.add(token);
    setBusy(kind);
    setError("");
    setInfo("");
    try {
      if (await fn()) done();
    } catch (e) {
      setError(explain(e));
    } finally {
      running.delete(token);
      setBusy("");
    }
  }

  const google = () =>
    run("google", async () => {
      if (!backend) throw new Error("backend");
      const outcome = await backend.continueWithGoogle();
      return !outcome.cancelled;
    });

  const submit = () =>
    run("email", async () => {
      if (!backend) throw new Error("backend");
      if (signup) {
        if (!name.trim()) throw new Error(t("Enter your name.", "أدخل اسمك."));
        const r = await backend.signUpEmail(
          email.trim(),
          password,
          name.trim(),
        );
        if (r.error) throw r.error;
        if (!r.data.session) {
          setInfo(
            t(
              "Your account is created. Email confirmation is still switched on for this test server, so continue with Google for now.",
              "تم إنشاء حسابك. تأكيد البريد ما زال مفعّلاً على خادم الاختبار، فتابع عبر Google حالياً.",
            ),
          );
          return false;
        }
        return true;
      }
      const r = await backend.signInEmail(email.trim(), password);
      if (r.error) throw r.error;
      return true;
    });

  const input = (
    id: string,
    label: string,
    value: string,
    onChange: (v: string) => void,
    props: TextInputProps = {},
    trailing?: React.ReactNode,
  ) => (
    <View style={{ gap: 6 }}>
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
          gap: 8,
        }}
      >
        <TextInput
          testID={id}
          accessibilityLabel={label}
          value={value}
          onChangeText={(v) => {
            onChange(v);
            if (error) setError("");
          }}
          onFocus={() => setFocus(id)}
          onBlur={() => setFocus("")}
          placeholderTextColor={c.secondary}
          style={{
            flex: 1,
            minHeight: 54,
            color: c.text,
            fontSize: 17,
            fontFamily: fonts.regular,
            textAlign: rtl ? "right" : "left",
          }}
          {...props}
        />
        {trailing}
      </View>
    </View>
  );

  return (
    <SafeAreaView
      style={{
        flex: 1,
        backgroundColor: c.background,
        direction: rtl ? "rtl" : "ltr",
      }}
    >
      <StatusBar barStyle={dark ? "light-content" : "dark-content"} />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding">
        <ScrollView
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          contentContainerStyle={{
            paddingHorizontal: 24,
            paddingTop: 4,
            paddingBottom: 32,
            gap: 18,
          }}
        >
          <Pressable
            testID="auth-back"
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
              {rtl ? "→" : "←"}
            </Text>
          </Pressable>

          <View style={{ gap: 8 }}>
            <Text
              accessibilityRole="header"
              style={{
                color: c.text,
                fontSize: tokens.type.title,
                lineHeight: tokens.type.title * 1.15,
                fontFamily: fonts.bold,
                letterSpacing: rtl ? 0 : -0.6,
              }}
            >
              {signup
                ? t("Create your account", "أنشئ حسابك")
                : t("Welcome back", "أهلاً بعودتك")}
            </Text>
            <Text
              style={{
                color: c.secondary,
                fontSize: 16,
                lineHeight: 22,
                fontFamily: fonts.regular,
              }}
            >
              {signup
                ? t(
                    "Book your first wash in under a minute.",
                    "احجز أول غسيل لك في أقل من دقيقة.",
                  )
                : t(
                    "Log in to book and track your washes.",
                    "سجّل الدخول لحجز غسيلك ومتابعته.",
                  )}
            </Text>
          </View>

          <Pressable
            testID={signup ? "google-signup" : "google-login"}
            accessibilityRole="button"
            accessibilityState={{ busy: busy === "google" }}
            onPress={() => void google()}
            style={({ pressed }) => ({
              minHeight: 56,
              borderRadius: tokens.radius.control,
              borderWidth: 1,
              borderColor: dark ? c.border : "#DADCE0",
              backgroundColor: pressed
                ? c.surface
                : dark
                  ? c.surface
                  : "#FFFFFF",
              alignItems: "center",
              justifyContent: "center",
              flexDirection: "row",
              gap: 10,
            })}
          >
            <Text
              style={{
                color: dark ? c.text : "#1F1F1F",
                fontSize: 17,
                fontFamily: fonts.semibold,
              }}
            >
              {busy === "google"
                ? t("Opening Google…", "جارٍ فتح Google…")
                : signup
                  ? t("Sign up with Google", "إنشاء حساب عبر Google")
                  : t("Log in with Google", "تسجيل الدخول عبر Google")}
            </Text>
          </Pressable>

          <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
            <View style={{ flex: 1, height: 1, backgroundColor: c.hairline }} />
            <Text
              style={{
                color: c.secondary,
                fontSize: 13,
                fontFamily: fonts.medium,
              }}
            >
              {t("or with email", "أو بالبريد الإلكتروني")}
            </Text>
            <View style={{ flex: 1, height: 1, backgroundColor: c.hairline }} />
          </View>

          {signup &&
            input("name", t("Full name", "الاسم الكامل"), name, setName, {
              autoComplete: "name",
              textContentType: "name",
              autoCapitalize: "words",
              returnKeyType: "next",
            })}
          {input("email", t("Email", "البريد الإلكتروني"), email, setEmail, {
            autoComplete: "email",
            textContentType: "emailAddress",
            keyboardType: "email-address",
            autoCapitalize: "none",
            autoCorrect: false,
            placeholder: "name@example.com",
            returnKeyType: "next",
          })}
          {input(
            "password",
            t("Password", "كلمة المرور"),
            password,
            setPassword,
            {
              autoComplete: signup ? "new-password" : "current-password",
              textContentType: signup ? "newPassword" : "password",
              secureTextEntry: !showPassword,
              autoCapitalize: "none",
              autoCorrect: false,
              placeholder: signup
                ? t("At least 8 characters", "8 أحرف على الأقل")
                : undefined,
              returnKeyType: "go",
              onSubmitEditing: () => void submit(),
            },
            <Pressable
              testID="toggle-password"
              accessibilityRole="button"
              accessibilityLabel={
                showPassword
                  ? t("Hide password", "إخفاء كلمة المرور")
                  : t("Show password", "إظهار كلمة المرور")
              }
              onPress={() => setShowPassword((v) => !v)}
              hitSlop={8}
              style={{ minHeight: 44, justifyContent: "center" }}
            >
              <Text
                style={{
                  color: c.accent,
                  fontSize: 14,
                  fontFamily: fonts.semibold,
                }}
              >
                {showPassword ? t("Hide", "إخفاء") : t("Show", "إظهار")}
              </Text>
            </Pressable>,
          )}

          {(error || info) && (
            <View
              accessibilityRole="alert"
              accessibilityLiveRegion="polite"
              style={{
                borderRadius: tokens.radius.control,
                padding: 14,
                backgroundColor: error ? "#FBEFF1" : c.selected,
              }}
            >
              <Text
                style={{
                  color: error ? "#8A1F2E" : c.text,
                  fontSize: 15,
                  lineHeight: 21,
                  fontFamily: fonts.regular,
                }}
              >
                {error || info}
              </Text>
            </View>
          )}

          <Theme.Provider value={dark ? "dark" : "light"}>
            <Button
              testID={signup ? "create-account" : "sign-in"}
              label={
                signup
                  ? t("Create account", "إنشاء الحساب")
                  : t("Log in", "تسجيل الدخول")
              }
              loading={busy === "email"}
              onPress={() => void submit()}
            />
          </Theme.Provider>

          <View
            style={{
              flexDirection: "row",
              justifyContent: "center",
              alignItems: "center",
              flexWrap: "wrap",
              gap: 6,
            }}
          >
            <Text
              style={{
                color: c.secondary,
                fontSize: 15,
                fontFamily: fonts.regular,
              }}
            >
              {signup
                ? t("Already have an account?", "لديك حساب؟")
                : t("New to BayWash?", "جديد على BayWash؟")}
            </Text>
            <Pressable
              testID="switch-auth"
              accessibilityRole="button"
              onPress={() => {
                setError("");
                setInfo("");
                setMode(signup ? "login" : "signup");
              }}
              hitSlop={10}
              style={{ minHeight: 44, justifyContent: "center" }}
            >
              <Text
                style={{
                  color: c.accent,
                  fontSize: 15,
                  fontFamily: fonts.semibold,
                }}
              >
                {signup
                  ? t("Log in", "سجّل الدخول")
                  : t("Sign up", "أنشئ حساباً")}
              </Text>
            </Pressable>
          </View>

          {signup && (
            <Text
              style={{
                color: c.secondary,
                fontSize: 12,
                lineHeight: 18,
                textAlign: "center",
                fontFamily: fonts.regular,
              }}
            >
              {t(
                "By continuing, you agree to BayWash's Terms of Service and Privacy Policy.",
                "بالمتابعة، أنت توافق على شروط الخدمة وسياسة الخصوصية لدى BayWash.",
              )}
            </Text>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
