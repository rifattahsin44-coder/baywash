# Phase 0 verification

Run from the directory containing `pnpm-workspace.yaml` with Node 24 and pnpm 11.25.0.

```sh
pnpm install --frozen-lockfile
pnpm typecheck
pnpm lint
pnpm format
pnpm test
pnpm --dir apps/mobile exec expo install --check
pnpm --dir apps/mobile exec expo export --platform all
```

The Windows verification run passed strict TypeScript, ESLint with zero warnings, and 13 Jest tests. Shared preference decoding and theme resolution reached 100% statements, branches, functions and lines. Expo reported `Dependencies are up to date`. Metro produced Hermes bundles for iOS and Android. Sentry's optional route-store lookup produced bundler resolution warnings with SDK 58. The separate pnpm peer check flags one older transitive Expo utility that requests TypeScript 5 while the SDK 58 template uses TypeScript 6. Android native prebuild completed successfully. Device startup, crash delivery and the device console require separate verification.

## Database

With Docker running, execute `pnpm exec supabase start` and `pnpm test:db`. Expect three passing pgTAP assertions and exit code zero. On this host the CLI reported `docker: command not found (podman also not found)`, followed by `ECONNREFUSED 127.0.0.1:54322` on the database test.

## Devices

Build and install a self-contained release on a booted Android emulator using `pnpm --dir apps/mobile exec expo run:android --variant release`. On macOS with a booted simulator use `pnpm --dir apps/mobile exec expo run:ios --configuration Release`. With Maestro installed, run `pnpm maestro` with one target connected at a time. Expect the preferences flow to pass on both platforms. This machine lacks adb and Maestro. iOS Simulator requires macOS.

On a small and large Android and on SE-size and large iPhones:

- Switch both ways between English and Arabic. Verify the text, radio marks, layout direction and focus order.
- Select light, dark and device appearance. Change the system theme in device mode.
- Turn on airplane mode, save preferences, kill and reopen the app. Verify the selections and the first visible screen.
- Walk through all controls with TalkBack or VoiceOver and maximum text size. Check scrolling, touch targets, selected-state announcements and clipping.
- Inspect the device console for warnings and record the device, OS, language and outcome.

These device checks remain open.

## Hosted checks

Use the inner project directory as the GitHub repository root. The Foundation workflow runs on pushes, pull requests and manual dispatch. With a configured remote and GitHub CLI access run `gh workflow run ci.yml`, `gh run list --workflow ci.yml`, then `gh run watch RUN_ID --exit-status` with the returned ID. Expect a successful Actions run. This checkout has no Git repository or remote.

From `apps/mobile`, run `pnpm exec eas login`, `pnpm exec eas init` to link the intended Expo project, and `pnpm exec eas build --profile preview --platform all`. For the internal iOS build, configure signing and register a device for the provisioning profile. Verify both build records finish and install each artifact. This machine reported `Not logged in` for EAS. Automatic approval review blocked the cloud build because it would upload project source and configuration to Expo. Explicit upload approval is required before retrying here. To test crash delivery, set your public Sentry DSN and Sentry build secrets and verify a symbolicated test event on a development device.
