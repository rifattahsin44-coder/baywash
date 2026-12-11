import { createClient, type SupportedStorage } from "@supabase/supabase-js";
import { z } from "zod";
const settings = z.object({
  url: z.url(),
  key: z.string().startsWith("sb_publishable_"),
});
const phone = z.string().regex(/^\+[1-9]\d{7,14}$/);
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
      detectSessionInUrl: false,
    },
    global: {
      fetch: (input, init) =>
        fetch(input, {
          ...init,
          signal: init?.signal ?? AbortSignal.timeout(10000),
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
    signUpEmail: (email: string, password: string) =>
      client.auth.signUp({
        email: z.email().parse(email),
        password: z.string().min(8).parse(password),
      }),
    signInEmail: (email: string, password: string) =>
      client.auth.signInWithPassword({
        email: z.email().parse(email),
        password,
      }),
    signInWithApple: (token: string, nonce: string) =>
      client.auth.signInWithIdToken({ provider: "apple", token, nonce }),
    signInWithGoogle: (token: string, nonce?: string) =>
      client.auth.signInWithIdToken({ provider: "google", token, nonce }),
  };
}
