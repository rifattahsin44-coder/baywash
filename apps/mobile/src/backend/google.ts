import type { SupabaseClient } from "@supabase/supabase-js";
import {
  GoogleSignin,
  isCancelledResponse,
} from "@react-native-google-signin/google-signin";

/** Phones: pick a Google account in the system sheet, then open a session. */
export async function googleSignIn(
  client: SupabaseClient,
  webClientId: string,
): Promise<{ cancelled: boolean; redirected?: boolean }> {
  if (!webClientId) throw new Error("google-not-configured");
  GoogleSignin.configure({ webClientId });
  await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });
  const response = await GoogleSignin.signIn();
  if (isCancelledResponse(response)) return { cancelled: true };
  const token = response.data.idToken;
  if (!token) throw new Error("google-no-token");
  const result = await client.auth.signInWithIdToken({
    provider: "google",
    token,
  });
  if (result.error) throw result.error;
  return { cancelled: false };
}
