import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "tests/e2e",
  fullyParallel: true,
  reporter: process.env.CI ? [["github"], ["list"]] : "list",
  use: { locale: "en-US", baseURL: "http://127.0.0.1:3111", serviceWorkers: "block" },
  projects: [
    { name: "phone", use: { ...devices["Pixel 7"] } },
    { name: "desktop", use: { ...devices["Desktop Chrome"] } },
  ],
  // Needs `pnpm build` and `pnpm build:artifact` first.
  webServer: { command: "pnpm start --port 3111 --hostname 127.0.0.1", url: "http://127.0.0.1:3111", reuseExistingServer: false },
});
