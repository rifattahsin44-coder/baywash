import type { SupabaseClient } from "@supabase/supabase-js";
import Storage from "@/storage";

/** Where to continue after coming back from Google's sign-in page. */
export const afterSignInKey = "auth.after";

/**
 * Browsers and Home Screen apps: go to Google's sign-in page and come back
 * here signed in. Works in Safari on iPhone and in Chrome on Android.
 */
export async function googleSignIn(
  client: SupabaseClient,
): Promise<{ cancelled: boolean; redirected?: boolean }> {
  Storage.setItemSync(afterSignInKey, "garage");
  const { error } = await client.auth.signInWithOAuth({
    provider: "google",
    options: {
      redirectTo: globalThis.location.origin + "/",
      queryParams: { prompt: "select_account" },
    },
  });
  if (error) {
    Storage.removeItemSync(afterSignInKey);
    throw error;
  }
  return { cancelled: false, redirected: true };
}
