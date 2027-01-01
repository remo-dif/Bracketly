import { defineConfig, devices } from "@playwright/test";

const baseURL = "http://127.0.0.1:3100";

export default defineConfig({
  testDir: "./e2e",
  use: { baseURL, ...devices["Desktop Chrome"] },
  webServer: [
    { command: "node e2e/catalog-fixture.mjs", url: "http://127.0.0.1:3101/health" },
    {
      command: "node --import ./e2e/posthog-fixture.mjs node_modules/next/dist/bin/next start --hostname 127.0.0.1 --port 3100",
      url: baseURL,
      env: {
        SUPABASE_URL: "http://127.0.0.1:3101",
        SUPABASE_PUBLISHABLE_KEY: "local-catalog-fixture",
        SUPABASE_SECRET_KEY: "local-tracking-fixture",
        TRACKING_SECRET: "playwright-test-only-tracking-secret",
        ACCOUNT_DELETION_SECRET: "playwright-test-only-account-deletion-secret",
        POSTHOG_PROJECT_KEY: "playwright-local-posthog",
        POSTHOG_REGION: "eu",
        APP_ORIGIN: baseURL,
      },
    },
  ],
});
