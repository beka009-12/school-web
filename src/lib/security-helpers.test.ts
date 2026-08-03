import { expect, test } from "bun:test"
import { ApiError, toErrorBody } from "@/src/lib/api-error"
import { normalizePhone } from "@/src/lib/phone"

const testEnvironment: NodeJS.ProcessEnv = {
  DATABASE_URL: "postgresql://test:test@localhost:5432/school",
  DIRECT_URL: "postgresql://test:test@localhost:5432/school",
  SESSION_SECRET: "test-session-secret-with-at-least-32-characters",
  APP_ORIGIN: "https://school.example",
  CRON_SECRET: "test-cron-secret-with-at-least-24-characters",
  SCHOOL_LAT: "42.8746",
  SCHOOL_LNG: "74.5698",
  SCHOOL_RADIUS_M: "200",
}

Object.assign(process.env, testEnvironment)

const { isAllowedOrigin } = await import("@/src/lib/origin")
const { parseEnv } = await import("@/src/lib/env")

test("normalizes a masked Kyrgyz phone number for storage", () => {
  expect(normalizePhone("+996 700 12-34-56")).toBe("+996700123456")
})

test("rejects a local phone number without the country prefix", () => {
  expect(() => normalizePhone("0700123456")).toThrow("INVALID_PHONE")
})

test("serializes API errors with a stable public body", () => {
  expect(toErrorBody(new ApiError(403, "FORBIDDEN", "Forbidden"))).toEqual({
    error: { code: "FORBIDDEN", message: "Forbidden" },
  })
})

test("allows the configured application origin", () => {
  expect(isAllowedOrigin("https://school.example", "https://school.example")).toBe(true)
})

test("rejects an untrusted origin", () => {
  expect(isAllowedOrigin("https://evil.example", "https://school.example")).toBe(false)
})

test("requires complete school geo configuration in production", () => {
  const { SCHOOL_LAT, SCHOOL_LNG, SCHOOL_RADIUS_M, ...environmentWithoutSchoolGeo } =
    testEnvironment

  expect(() =>
    parseEnv({ ...environmentWithoutSchoolGeo, NODE_ENV: "production" }),
  ).toThrow("SCHOOL_LAT")
})
