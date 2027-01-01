import { defineConfig, devices } from "@playwright/test";

/** Address of the app under test. The port is only used by these tests. */
const APP_URL = "http://localhost:5199";

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  reporter: "list",
  use: {
    baseURL: APP_URL,
    trace: "retain-on-failure",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  // A list, so more servers can be added next to the app.
  webServer: [
    {
      name: "app",
      command:
        "npm run build && dotnet run --project ../backend/src/Arsenal.Api --no-launch-profile",
      url: APP_URL,
      env: {
        ASPNETCORE_ENVIRONMENT: "Production",
        ASPNETCORE_URLS: APP_URL,
      },
      // Always test a fresh build, never a server left running from earlier.
      reuseExistingServer: false,
      // Includes restoring and building the backend on a clean machine.
      timeout: 180_000,
    },
  ],
});
