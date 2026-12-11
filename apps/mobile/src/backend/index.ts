import Storage from "expo-sqlite/kv-store";
import { createBackend } from "./auth";

export type Backend = ReturnType<typeof createBackend>;
let instance: Backend | null | undefined;

/** The one Supabase connection for the app, or null when the build lacks its keys. */
export function getBackend(): Backend | null {
  if (instance === undefined) {
    try {
      instance = createBackend(Storage);
    } catch {
      instance = null;
    }
  }
  return instance;
}
