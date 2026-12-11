import { catalogHandler } from "./catalog.ts";
function request(body: unknown) {
  return new Request("http://localhost", {
    method: "POST",
    body: JSON.stringify(body),
  });
}
Deno.test("quote rejects duplicate addons and client totals", async () => {
  const handler = catalogHandler("price_quote");
  for (const extra of [{ extras: ["wax", "wax"] }, { total_fils: 1 }]) {
    const res = await handler(
      request({ service: "basic", size_class: "sedan", ...extra }),
    );
    if (res.status !== 400) throw Error("expected invalid request");
  }
});
Deno.test("availability validates actual calendar dates", async () => {
  const res = await catalogHandler("slot_availability")(
    request({
      day: "2026-02-30",
      community: "marina",
      service: "basic",
      size_class: "sedan",
    }),
  );
  if (res.status !== 400) throw Error("invalid date was accepted");
});
Deno.test("GET is refused before backend access", async () => {
  if (
    (await catalogHandler("price_quote")(new Request("http://localhost")))
      .status !== 405
  )
    throw Error("unexpected status");
});
