const { defineConfig, devices } = require("@playwright/test");

const baseURL = process.env.SPECMINE_E2E_BASE_URL || "http://127.0.0.1:4173";
const apiURL = process.env.SPECMINE_E2E_API_URL || "http://127.0.0.1:18000";
const isLoopback = (value) => ["127.0.0.1", "localhost", "::1"].includes(new URL(value).hostname);

if (!isLoopback(baseURL) || !isLoopback(apiURL)) {
  throw new Error("SpecMine E2E tests are restricted to loopback frontend and API URLs.");
}

module.exports = defineConfig({
  testDir: "./e2e",
  testMatch: "**/*.spec.js",
  fullyParallel: false,
  workers: 1,
  timeout: 60_000,
  expect: { timeout: 10_000 },
  reporter: "list",
  use: { baseURL, trace: "retain-on-failure", screenshot: "only-on-failure" },
  projects: [
    { name: "chromium-desktop", use: { ...devices["Desktop Chrome"] } },
    { name: "chromium-mobile", use: { ...devices["iPhone 13"], browserName: "chromium" } },
    { name: "firefox-desktop", use: { ...devices["Desktop Firefox"], browserName: "firefox" } },
    { name: "webkit-desktop", use: { ...devices["Desktop Safari"], browserName: "webkit" } },
  ],
});
