# Changelog

## Phase 0 · Foundation

Archived the starter and introduced the Expo mobile workspace, bilingual local preferences, shared logic, native smoke flow and build checks.

## Phase 1 · Design system and brand

Added bilingual developer gallery, reusable controls, brand fonts, launcher and splash artwork, reduced-motion loader and selection haptics.

## Phase 2 · Backend core

Added ownership policies, automatic customer profiles, Supabase auth adapters, local sample catalog, server quotes and availability endpoints, and PostgreSQL regression tests.

## Phase 3 · Customer booking (implemented, live staging flow not yet verified)

Added the booking flow, cash booking RPC with retry-safe reservation, per-user draft recovery and a Maestro booking flow.

## Repository reconciliation

Committed the Phase 2 and 3 work that existed only as local files. Moved the Windows Android build fix (`CMAKE_OBJECT_PATH_MAX=240`) out of the generated `android/` folder into the `withShortCmakeObjectPaths` config plugin so `expo prebuild` reproduces it.

- Back now retraces the customer's path (Book a wash / My bookings → Back → home page; no stray Wash services screen). Removed Safari's blue focus ring and autofill tint on iPhone text fields.
- My bookings upgrade: spending summary, Upcoming and Past sections, rich booking cards, and an animated booking detail page (progress, car, parking spot, what's included, receipt with VAT, Book this again).
- Web app for iPhone and Android (Add to Home Screen) with Netlify config; compact landing and calendar for small phones; portrait lock; explicit status bar on booking screens.
- New launch catalogue: Signature Exterior, Cabin Refresh and Signature Wash & Protect (wax and satin tyre finish included), six clearly described add-ons, and a Detailing studio (coming soon) section. Included add-ons can never be charged twice.
- Fixes: "Book a wash" always opens the garage (no more old confirmation); no empty flashes in garage, parking or My bookings (skeletons + instant cached data); native keyboard handling (react-native-keyboard-controller) and blur-on-drag stop pages jumping while scrolling; emirate chips wrap instead of scrolling sideways.
- One-tap "Use my current location" on the parking form: finds the customer, checks coverage, picks the community and fills the building name; map opens on the customer with a you-are-here dot and a "My location" button.
- Premium booking calendar: month view with closed Fridays and full days, live times every 30 minutes from 08:00 to 22:00 (Saturday to Thursday), booked times shown and explained, sticky continue button, double-booking prevented on the server.
- Premium full-screen parking map: brand-styled free OpenStreetMap map of Dubai (MapLibre + OpenFreeMap, no API key), fixed centre pin, shaded service areas, community shortcuts, "use my location", coverage check. Android back button now steps back through booking.
