import * as Sentry from "@sentry/react-native";
const dsn = process.env.EXPO_PUBLIC_SENTRY_DSN?.trim();
if (dsn) {
  const url = new URL(dsn);
  if (
    url.protocol !== "https:" ||
    !url.username ||
    url.password ||
    url.pathname.length < 2
  )
    throw new Error("Invalid EXPO_PUBLIC_SENTRY_DSN");
  Sentry.init({ dsn, sendDefaultPii: false, tracesSampleRate: 0 });
}
export const monitor = dsn ? Sentry.wrap : undefined;
