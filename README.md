# BayWash mobile

BayWash serves residents booking a car wash at their parking bay in Dubai. The Expo app lives in `apps/mobile`. The first screen stores English or Arabic and system, light or dark appearance on this device.

Install Node 24 and pnpm 11.25.0. From this directory run:

```sh
pnpm install --frozen-lockfile
pnpm --filter @baywash/mobile android
# On macOS with Xcode and a booted simulator
pnpm --filter @baywash/mobile ios
```

For subsequent development sessions run `pnpm --filter @baywash/mobile start`. Native compilation requires the platform toolchain. The settings screen works offline. Crash reporting can be configured in `apps/mobile/.env` using the adjacent example.

See [testing](docs/TESTING.md) and [decisions](docs/DECISIONS.md). The original Next.js site and sample catalog are in `legacy-web`.
