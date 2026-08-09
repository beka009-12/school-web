import { defineConfig, devices } from "@playwright/test"

const testDatabaseUrl = process.env.TEST_DATABASE_URL?.trim()

if (!testDatabaseUrl) {
  throw new Error("TEST_DATABASE_URL is required for browser tests")
}

const databaseName = decodeURIComponent(new URL(testDatabaseUrl).pathname.replace(/^\//, ""))
if (!databaseName || !/test/i.test(databaseName)) {
  throw new Error('Refusing browser tests: database name must contain "test"')
}

process.env.DATABASE_URL = testDatabaseUrl
process.env.DIRECT_URL = testDatabaseUrl
process.env.SESSION_SECRET ??= "e2e-session-secret-at-least-32-characters"
process.env.APP_ORIGIN = "http://127.0.0.1:3000"
process.env.CRON_SECRET ??= "e2e-cron-secret-at-least-24-characters"
process.env.SCHOOL_LAT ??= "40.203969"
process.env.SCHOOL_LNG ??= "71.684929"
process.env.SCHOOL_RADIUS_M ??= "200"
process.env.E2E_FORCE_WORKING_DAY = "1"

export default defineConfig({
  testDir: "./tests/e2e",
  fullyParallel: false,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  workers: 1,
  reporter: process.env.CI ? "github" : "list",
  use: {
    baseURL: "http://127.0.0.1:3000",
    trace: "on-first-retry",
    locale: "ru-RU",
    timezoneId: "Asia/Bishkek",
    geolocation: { latitude: 40.203969, longitude: 71.684929 },
    permissions: ["geolocation", "clipboard-read", "clipboard-write"],
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: {
    command: "bunx prisma migrate deploy && bun tests/e2e/seed-database.ts && bun run dev",
    url: "http://127.0.0.1:3000/login",
    reuseExistingServer: false,
    timeout: 120_000,
    env: process.env as Record<string, string>,
  },
})
