import { defineConfig } from "@playwright/test";

// Admin screen tests, run against demo mode: sample data in server memory,
// nothing reaches Supabase, Paystack or Shipbubble. Run with
// `npm run test:admin`.
//
// They use their own server on port 3100 (a production build), so they never
// reset the data of a demo you have open on port 3000. Each test resets the
// demo data before it starts.
//
// The browser is Microsoft Edge, which Windows already has, so nothing needs
// downloading. On a machine without Edge, set PW_CHANNEL=chrome, or run
// `npx playwright install chromium` and set PW_CHANNEL=chromium.
const PORT = 3100;
const channel = process.env.PW_CHANNEL ?? "msedge";

export default defineConfig({
  testDir: "./tests/admin",
  fullyParallel: false,
  workers: 1,
  timeout: 90_000,
  expect: { timeout: 15_000 },
  reporter: [["list"]],
  outputDir: "test-results/admin",
  use: {
    baseURL: `http://localhost:${PORT}`,
    ...(channel === "chromium" ? {} : { channel }),
    viewport: { width: 1440, height: 1000 },
    headless: true,
    trace: "retain-on-failure",
  },
  webServer: {
    command: `npm run build && node node_modules/next/dist/bin/next start --hostname localhost --port ${PORT}`,
    url: `http://localhost:${PORT}/login`,
    reuseExistingServer: true,
    timeout: 300_000,
    env: { DEMO_MODE: "true", NEXT_TELEMETRY_DISABLED: "1" },
  },
});
