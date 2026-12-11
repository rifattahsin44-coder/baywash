import { z } from "npm:zod@4.6.7";
const slug = z.string().regex(/^[a-z0-9-]{1,64}$/);
const quote = z.strictObject({
  service: slug,
  size_class: z.enum(["sedan", "suv", "large_suv", "bike"]),
  extras: z
    .array(slug)
    .max(20)
    .refine((ids) => new Set(ids).size === ids.length)
    .default([]),
});
const availability = quote.extend({ community: slug, day: z.iso.date() });
export function catalogHandler(rpc: "price_quote" | "slot_availability") {
  return async (request: Request) => {
    const json = (data: unknown, status = 200) =>
      Response.json(data, { status });
    if (request.method !== "POST")
      return json({ error: "method_not_allowed" }, 405);
    const body = await request.json().catch(() => null);
    const parsed = (rpc === "price_quote" ? quote : availability).safeParse(
      body,
    );
    if (!parsed.success) return json({ error: "invalid_request" }, 400);
    const key = Deno.env.get("SUPABASE_ANON_KEY");
    const url = Deno.env.get("SUPABASE_URL");
    if (!key || !url) return json({ error: "configuration_error" }, 503);
    try {
      const response = await fetch(url + "/rest/v1/rpc/" + rpc, {
        method: "POST",
        headers: {
          apikey: key,
          Authorization:
            request.headers.get("Authorization") ?? "Bearer " + key,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(parsed.data),
        signal: AbortSignal.timeout(5000),
      });
      if (!response.ok)
        return json(
          { error: "catalog_unavailable" },
          response.status === 401 ? 401 : 503,
        );
      const rows = await response.json();
      if (rpc === "price_quote")
        return rows.length
          ? json(rows[0])
          : json({ error: "unavailable_combination" }, 422);
      return json(rows);
    } catch {
      return json({ error: "catalog_unavailable" }, 503);
    }
  };
}
