import { expect, spyOn, test } from "bun:test"
import { ApiError, errorResponse, toErrorBody } from "@/src/lib/api-error"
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

const { assertSameOrigin, isAllowedOrigin } = await import("@/src/lib/origin")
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

test("accepts a request from the configured origin", () => {
  const request = new Request("https://school.example/api/logout", {
    headers: { Origin: "https://school.example" },
  })

  expect(() => assertSameOrigin(request)).not.toThrow()
})

test("rejects a request without an Origin header with the stable forbidden error", () => {
  const request = new Request("https://school.example/api/logout")

  let caughtError: unknown

  try {
    assertSameOrigin(request)
  } catch (error) {
    caughtError = error
  }

  expect(caughtError).toBeInstanceOf(ApiError)
  expect(caughtError).toMatchObject({
    status: 403,
    code: "FORBIDDEN",
    message: "Forbidden",
  })
})

test("rejects a request from a malicious origin", () => {
  const request = new Request("https://school.example/api/logout", {
    headers: { Origin: "https://evil.example" },
  })

  let caughtError: unknown

  try {
    assertSameOrigin(request)
  } catch (error) {
    caughtError = error
  }

  expect(caughtError).toBeInstanceOf(ApiError)
  expect(caughtError).toMatchObject({
    status: 403,
    code: "FORBIDDEN",
    message: "Forbidden",
  })
})

test("returns the ApiError status and stable error body", async () => {
  const response = errorResponse(new ApiError(403, "FORBIDDEN", "Forbidden"))

  expect(response.status).toBe(403)
  expect(await response.json()).toEqual({
    error: { code: "FORBIDDEN", message: "Forbidden" },
  })
})

test("returns and logs only a non-sensitive generic error classification", async () => {
  const sensitiveMessage = "PIN=1234 hash=$2b$10$secret"
  const errorLogSpy = spyOn(console, "error").mockImplementation(() => undefined)

  try {
    const response = errorResponse(new Error(sensitiveMessage))
    const body = await response.json()

    expect(response.status).toBe(500)
    expect(body).toEqual({
      error: { code: "INTERNAL_SERVER_ERROR", message: "Internal server error" },
    })
    expect(JSON.stringify(body)).not.toContain(sensitiveMessage)
    expect(errorLogSpy).toHaveBeenCalledWith("[API error] Unexpected error")
    expect(errorLogSpy.mock.calls.flat()).not.toContain(sensitiveMessage)
  } finally {
    errorLogSpy.mockRestore()
  }
})

test("requires complete school geo configuration in production", () => {
  const environmentWithoutSchoolGeo = { ...testEnvironment }
  delete environmentWithoutSchoolGeo.SCHOOL_LAT
  delete environmentWithoutSchoolGeo.SCHOOL_LNG
  delete environmentWithoutSchoolGeo.SCHOOL_RADIUS_M

  expect(() =>
    parseEnv({ ...environmentWithoutSchoolGeo, NODE_ENV: "production" }),
  ).toThrow("SCHOOL_LAT")
})
