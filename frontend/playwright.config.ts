import { defineConfig, devices } from "@playwright/test";

/** Address of the app under test. The port is only used by these tests. */
const APP_URL = "http://localhost:5199";
/** Port of the fake Steam, which is only used by these tests. */
const FAKE_STEAM_PORT = 5198;
/** Address of the fake Steam. */
const FAKE_STEAM_URL = `http://127.0.0.1:${FAKE_STEAM_PORT}`;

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
  // Started in this order, each once the one before it is ready, so their builds don't overlap.
  webServer: [
    {
      name: "fake-steam",
      command: `dotnet run --project ../backend/tests/Arsenal.FakeSteam -- ${FAKE_STEAM_PORT}`,
      url: FAKE_STEAM_URL,
      reuseExistingServer: false,
      timeout: 180_000,
    },
    {
      name: "app",
      command:
        "npm run build && dotnet run --project ../backend/src/Arsenal.Api --no-launch-profile",
      url: APP_URL,
      env: {
        ASPNETCORE_ENVIRONMENT: "Production",
        ASPNETCORE_URLS: APP_URL,
        // The made-up key the fake Steam expects.
        STEAM_API_KEY: "fake-steam-key",
        STEAM_API_BASE_URL: FAKE_STEAM_URL,
      },
      // Always test a fresh build, never a server left running from earlier.
      reuseExistingServer: false,
      // Includes restoring and building the backend on a clean machine.
      timeout: 180_000,
    },
  ],
});
