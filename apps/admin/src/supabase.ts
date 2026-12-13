import { createClient } from "@supabase/supabase-js";

// Same backend as the customer app. The publishable key is public by design;
// every staff power is checked by the database (row level security and
// staff-only functions), never by this website.
const url =
  import.meta.env.VITE_SUPABASE_URL ||
  "https://rrisipkvtwszmemamfvy.supabase.co";
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || "";

export const configured = !!key;
export const db = createClient(url, key || "missing-key", {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true,
    flowType: "pkce",
    storageKey: "baywash-console",
  },
});

/** Unwraps a Supabase result or throws a readable error. */
export function rows<T>(r: {
  data: T | null;
  error: { message: string } | null;
}): T {
  if (r.error) throw new Error(r.error.message);
  return r.data as T;
}
