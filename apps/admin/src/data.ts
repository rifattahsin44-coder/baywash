import { useCallback, useEffect, useState } from "react";
import { db, rows } from "./supabase";

export type Booking = {
  id: string;
  status: string;
  starts_at: string;
  ends_at: string | null;
  minutes: number;
  total_fils: number;
  net_fils: number;
  vat_fils: number;
  extras: string[];
  payment_method: string;
  created_at: string;
  archived_at: string | null;
  staff_note: string | null;
  service_id: string;
  service_name: string;
  team_id: string | null;
  team_name: string | null;
  zone_id: string | null;
  customer_id: string;
  customer_name: string;
  customer_email: string | null;
  vehicle: string;
  plate: string;
  vehicle_size: string;
  colour: string | null;
  community_id: string;
  community_name: string;
  building: string;
  parking_level: string | null;
  bay: string;
  latitude: number | null;
  longitude: number | null;
};
export type Team = {
  id: string;
  name: string;
  zone_id: string;
  active: boolean;
  sort: number;
};
export type Zone = {
  id: string;
  name_en: string;
  name_ar: string;
  active: boolean;
  teams: number;
};
export type Community = {
  id: string;
  zone_id: string;
  name_en: string;
  name_ar: string;
};
export type Named = { id: string; name_en: string; name_ar?: string };

/** Bookings for a date range, kept live: changes appear within a second. */
export function useBookings(from: string, to: string, archived = false) {
  const [data, setData] = useState<Booking[] | null>(null);
  const [error, setError] = useState("");
  const [tick, setTick] = useState(0);
  const reload = useCallback(() => setTick((n) => n + 1), []);

  useEffect(() => {
    let active = true;
    db.rpc("staff_bookings", {
      from_day: from,
      to_day: to,
      with_archived: archived,
    })
      .then((r) => {
        if (!active) return;
        if (r.error) setError(r.error.message);
        else {
          setError("");
          setData(r.data as Booking[]);
        }
      })
      .then(undefined, (e: Error) => active && setError(e.message));
    return () => {
      active = false;
    };
  }, [from, to, archived, tick]);

  useEffect(() => {
    // Live: any booking change (new booking, status, team) refreshes the view.
    const channel = db
      .channel("console-bookings-" + from + to)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "bookings" },
        reload,
      )
      .subscribe();
    // Safety net if the live connection drops (phones sleeping, poor signal).
    const poll = window.setInterval(reload, 45000);
    const wake = () => document.visibilityState === "visible" && reload();
    document.addEventListener("visibilitychange", wake);
    return () => {
      void db.removeChannel(channel);
      window.clearInterval(poll);
      document.removeEventListener("visibilitychange", wake);
    };
  }, [from, to, reload]);

  return { data, error, reload };
}

export type Reference = {
  teams: Team[];
  zones: Zone[];
  communities: Community[];
  services: Named[];
  addons: Named[];
};
let cached: Reference | null = null;
/** Teams, regions, communities, packages and add-ons (names for menus). */
export function useReference() {
  const [ref, setRef] = useState<Reference | null>(cached);
  const [tick, setTick] = useState(0);
  useEffect(() => {
    let active = true;
    Promise.all([
      db.from("teams").select("*").order("sort"),
      db.from("zones").select("*").order("name_en"),
      db.from("communities").select("*").order("name_en"),
      db.from("services").select("id,name_en,name_ar"),
      db.from("addons").select("id,name_en,name_ar"),
    ])
      .then(([t, z, c, s, a]) => {
        const next = {
          teams: rows(t) as Team[],
          zones: rows(z) as Zone[],
          communities: rows(c) as Community[],
          services: rows(s) as Named[],
          addons: rows(a) as Named[],
        };
        cached = next;
        if (active) setRef(next);
      })
      .then(undefined, () => undefined);
    return () => {
      active = false;
    };
  }, [tick]);
  return { ref, reload: () => setTick((n) => n + 1) };
}
