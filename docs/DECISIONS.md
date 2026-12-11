# Phase 0 decisions

- The extracted inner directory is the repository root. Archive the original Next.js 16.5.1 site under `legacy-web`, outside pnpm workspaces. Its starter services, community list and FAQ remain the Phase 2 seed sources. Exclude demo reviews and contacts.
- Use Expo SDK 58.1.2, React Native 0.88.2 and React 19.3.0 from the official stable template metadata. Start with an empty Router route instead of shipping template screens. Use pnpm workspaces and exact direct dependencies.
- Keep the provisional name and application identifier in `apps/mobile/brand.config.ts`. Confirm the identifier before registering the production apps.
- Start with the device language and theme. Persist user overrides in Expo SQLite key-value storage. Apply layout direction to the root of the settings screen on the first render and when switching languages. Recheck native navigation direction when introducing a navigator in Phase 1.
- Phase 0 needs no business credentials. Enable Sentry only with a valid public HTTPS DSN. Use build secrets for source-map uploads. No customer, payment or authentication data is collected by the preferences screen.
- Use a local Supabase development stack. The database smoke gate checks prerequisites and exposed tables for RLS. Ownership and role isolation tests belong alongside the Phase 2 schema.

Sources: [Expo SDK compatibility](https://docs.expo.dev/versions/latest/), [Expo localization](https://docs.expo.dev/guides/localization/), [Expo SQLite](https://docs.expo.dev/versions/latest/sdk/sqlite/), [Sentry integration](https://docs.expo.dev/guides/using-sentry/).
The Phase 1 mark pairs a water drop with parking-bay corners. Gallery examples use local state and inherit the language and appearance chosen in Preferences.

Phase 2 uses integer AED fils with tax included in displayed prices. Sedan sample rates follow the starter, and other sizes and add-ons are sample values. An omitted size price means the service is unavailable. Availability uses explicit capacity windows and Dubai-local dates. The database is authoritative for pricing.
