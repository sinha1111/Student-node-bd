import { defineConfig, devices } from "@playwright/test";

/**
 * E2E tests run against the Expo WEB build with all Supabase calls MOCKED
 * (see tests/e2e/helpers.ts), so they never touch your real database.
 *
 * One-time setup:
 *   npx expo install react-native-web react-dom @expo/metro-runtime
 *   npm install
 *   npm run test:e2e:install
 * Run:  npm run test:e2e
 */
export default defineConfig({
  testDir: "./tests/e2e",
  timeout: 60_000,
  retries: 1,
  reporter: [["list"], ["html", { open: "never" }]],
  use: {
    baseURL: "http://localhost:8081",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  projects: [{ name: "chromium", use: { ...devices["Pixel 7"] } }],
  webServer: {
    command: "npx expo export --platform web && npx --yes serve -s dist -l 8081",
    url: "http://localhost:8081",
    reuseExistingServer: true,
    timeout: 300_000,
  },
});
