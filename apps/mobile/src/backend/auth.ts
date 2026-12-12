import { createClient, type SupportedStorage } from "@supabase/supabase-js";
import { Platform } from "react-native";
import { googleSignIn } from "./google";
import { z } from "zod";
const settings = z.object({
  url: z.url(),
  key: z.string().startsWith("sb_publishable_"),
});
const phone = z.string().regex(/^\+[1-9]\d{7,14}$/);
/**
 * Public OAuth client ID of the Google "Web application" client used by
 * Supabase. It is not a secret. Staging's ID is the default; a build can
 * override it with EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID.
 */
const stagingGoogleWebClientId =
  "335969442413-elkofp89qh0hr1kbbdpr8goh8lhlikrf.apps.googleusercontent.com";
export const googleWebClientId =
  process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID?.trim() ||
  stagingGoogleWebClientId;

export function createBackend(storage: SupportedStorage) {
  const { url, key } = settings.parse({
    url: process.env.EXPO_PUBLIC_SUPABASE_URL,
    key: process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
  });
  const client = createClient(url, key, {
    auth: {
      storage,
      persistSession: true,
      autoRefreshToken: true,
      // Browsers come back from Google's sign-in page with a one-time code
      // in the address; phones never do.
      detectSessionInUrl: Platform.OS === "web",
      flowType: Platform.OS === "web" ? "pkce" : "implicit",
    },
    global: {
      fetch: (input, init) =>
        fetch(input, {
          ...init,
          // Older iPhones (iOS 15) lack AbortSignal.timeout; skip it there.
          signal:
            init?.signal ??
            (typeof AbortSignal.timeout === "function"
              ? AbortSignal.timeout(15000)
              : undefined),
        }),
    },
  });
  return {
    client,
    requestPhoneCode: (number: string) =>
      client.auth.signInWithOtp({ phone: phone.parse(number) }),
    verifyPhoneCode: (number: string, token: string) =>
      client.auth.verifyOtp({
        phone: phone.parse(number),
        token: z
          .string()
          .regex(/^\d{6}$/)
          .parse(token),
        type: "sms",
      }),
    async signUpEmail(email: string, password: string, fullName: string) {
      const result = await client.auth.signUp({
        email: z.email().parse(email),
        password: z.string().min(8).parse(password),
        options: { data: { full_name: fullName } },
      });
      // The profile row exists as soon as the user does; name it while we can.
      const session = result.data.session;
      if (session && fullName)
        await client
          .from("profiles")
          .update({ display_name: fullName })
          .eq("id", session.user.id);
      return result;
    },
    signInEmail: (email: string, password: string) =>
      client.auth.signInWithPassword({
        email: z.email().parse(email),
        password,
      }),
    signInWithApple: (token: string, nonce: string) =>
      client.auth.signInWithIdToken({ provider: "apple", token, nonce }),
    signInWithGoogle: (token: string, nonce?: string) =>
      client.auth.signInWithIdToken({ provider: "google", token, nonce }),
    /** One tap on phones; a short trip to Google's page in browsers. */
    continueWithGoogle: () => googleSignIn(client, googleWebClientId),
  };
}
