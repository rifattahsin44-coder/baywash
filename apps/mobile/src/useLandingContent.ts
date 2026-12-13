import { useEffect, useState } from "react";
import Storage from "@/storage";
import { getBackend } from "./backend";

/**
 * Landing text and cover photo set by managers in the BayWash Console.
 * Anything missing, invalid or unreachable falls back to the built-in copy,
 * so the first screen never waits on, or breaks because of, the network.
 */
export type LandingContent = {
  headline?: string;
  body?: string;
  perks?: string[];
  heroUrl?: string;
};

type Stored = {
  headline_en?: unknown;
  headline_ar?: unknown;
  body_en?: unknown;
  body_ar?: unknown;
  perks_en?: unknown;
  perks_ar?: unknown;
  hero_url?: unknown;
};

const CACHE = "landing.content.v1";
const text = (v: unknown, max: number) =>
  typeof v === "string" && v.trim() ? v.trim().slice(0, max) : undefined;
const list = (v: unknown) =>
  Array.isArray(v)
    ? v
        .map((x) => text(x, 60))
        .filter((x): x is string => !!x)
        .slice(0, 4)
    : undefined;
const url = (v: unknown) =>
  typeof v === "string" && /^https:\/\/[^\s"']+$/.test(v) ? v : undefined;

export function pickLanding(
  value: Stored | null | undefined,
  arabic: boolean,
): LandingContent {
  if (!value || typeof value !== "object") return {};
  const perks = list(arabic ? value.perks_ar : value.perks_en);
  return {
    headline: text(arabic ? value.headline_ar : value.headline_en, 80),
    body: text(arabic ? value.body_ar : value.body_en, 140),
    perks: perks?.length ? perks : undefined,
    heroUrl: url(value.hero_url),
  };
}

export function useLandingContent(arabic: boolean): LandingContent {
  const [stored, setStored] = useState<Stored | null>(null);

  useEffect(() => {
    let active = true;
    // Last known content first (instant), then the live copy.
    void Promise.resolve(Storage.getItem(CACHE))
      .then((raw) => {
        if (active && raw) setStored(JSON.parse(raw) as Stored);
      })
      .then(undefined, () => undefined);
    const backend = getBackend();
    if (backend)
      void Promise.resolve(
        backend.client
          .from("app_content")
          .select("value")
          .eq("key", "landing")
          .maybeSingle(),
      )
        .then((r) => {
          const value = (r.data?.value ?? null) as Stored | null;
          if (!active || r.error || !value) return;
          setStored(value);
          void Promise.resolve(
            Storage.setItem(CACHE, JSON.stringify(value)),
          ).then(undefined, () => undefined);
        })
        .then(undefined, () => undefined);
    return () => {
      active = false;
    };
  }, []);

  return pickLanding(stored, arabic);
}
