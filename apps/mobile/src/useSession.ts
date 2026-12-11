import { useEffect, useState } from "react";
import { getBackend } from "./backend";

/** The signed-in customer, kept in sync with Supabase. */
export function useSession() {
  const backend = getBackend();
  const [state, setState] = useState<{
    ready: boolean;
    user: string | null;
    name: string;
  }>({ ready: !backend, user: null, name: "" });
  useEffect(() => {
    if (!backend) return;
    const sub = backend.client.auth.onAuthStateChange((_event, session) => {
      const meta = session?.user.user_metadata ?? {};
      const name = String(meta.full_name ?? meta.name ?? "").trim();
      setState({ ready: true, user: session?.user.id ?? null, name });
    });
    return () => sub.data.subscription.unsubscribe();
  }, [backend]);
  return state;
}
