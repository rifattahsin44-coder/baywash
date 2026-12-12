// In browsers (including "Add to Home Screen" apps): localStorage, with the
// same synchronous and async API as expo-sqlite/kv-store.
const memory = new Map<string, string>();
const store = (() => {
  try {
    const s = globalThis.localStorage;
    const probe = "__baywash__";
    s.setItem(probe, "1");
    s.removeItem(probe);
    return s;
  } catch {
    // Private mode or storage blocked: keep data for this visit only.
    return null;
  }
})();

const Storage = {
  getItemSync: (key: string): string | null =>
    store ? store.getItem(key) : (memory.get(key) ?? null),
  setItemSync(key: string, value: string) {
    try {
      if (store) store.setItem(key, value);
      else memory.set(key, value);
    } catch {
      memory.set(key, value);
    }
  },
  removeItemSync(key: string) {
    if (store) store.removeItem(key);
    memory.delete(key);
  },
  getItem: async (key: string) => Storage.getItemSync(key),
  setItem: async (key: string, value: string) =>
    Storage.setItemSync(key, value),
  removeItem: async (key: string) => Storage.removeItemSync(key),
};
export default Storage;
