# Backend core

Guests can read the bilingual catalog, size prices, zones and communities using the public Supabase client. Authenticated owners use the vehicles and addresses tables. A signup trigger creates a profile and customer role for new users. Identity and role assignments are server-controlled. Authenticated admins can update catalog data. Sample users are local SQL fixtures with reserved example-domain addresses and no login credentials.

## Quote and availability

POST to /functions/v1/price-quote with a user bearer token and JSON such as `{"service":"basic","size_class":"sedan","extras":["wax"]}`. Amounts are VAT-inclusive AED fils. The response contains total_fils, net_fils, vat_fils and minutes. An unavailable size or add-on returns 422. Duplicate or malformed inputs return 400.

POST to /functions/v1/slot-availability with the same fields plus community and day (YYYY-MM-DD in Asia/Dubai). Results contain id, starts_at, ends_at and remaining. Slots must be in the future and long enough for the entire wash. Each row represents a separately staffed capacity window. Phase 3 must reserve capacity transactionally when confirming a booking. Guest clients can call the price_quote and slot_availability database RPCs using the publishable key.

## Authentication setup

Set EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY in the mobile environment. The backend factory accepts a session storage adapter. Use platform-protected storage when wiring the onboarding screens in Phase 3. Phone uses SMS OTP, email uses password sign-up/sign-in, and Apple and Google exchange provider ID tokens with Supabase. Supply the original nonce for Apple. User profile creation ignores provider-supplied role metadata.

Configure verified email delivery, an SMS provider and the approved Apple/Google client IDs in the target Supabase project before testing real sign-ins. Keep SMS and OAuth provider secrets on Supabase. The CLI disables phone login until an SMS provider is enabled. For local testing only, the config includes a fixed code for +971500000001. Keep that fixture out of hosted Auth configuration.

## Local verification

From the repository root run `pnpm exec supabase start` and `pnpm test:db` on a fresh local stack. To test the migration and seed separately, run `node scripts/test-core.mjs`. This runner uses in-memory PostgreSQL with a minimal Auth schema and real RLS evaluation. It does not exercise the Supabase Auth server or Edge gateway.

# Phase 3 cash bookings

Apply `20261212000200_booking.sql` after the core migration. The authenticated mobile client calls `book_cash(request_key, vehicle, address, service, extras, slot, expected_total)`. A successful response contains the booking ID, scheduled time, confirmed price including VAT and cash payment method. A retry with the original payload returns the same booking, including when the slot has since filled. Customers can read their own history from `bookings`.

For a device check, build the mobile app with its Supabase URL and publishable key. Enable a customer sign-in method in that environment. The optional Android Maps SDK key enables the parking map. Coordinate entry is available without it. In a disposable staging project, provide a confirmed email/password test customer and an available Basic Wash slot for tomorrow in Dubai Marina. Run `maestro test -e BOOKING_EMAIL=... -e BOOKING_PASSWORD=... .maestro/booking.yaml` against that build. The flow creates a real staging booking and consumes one slot.
