import { test, expect } from "bun:test"
import { Prisma } from "@/src/generated/prisma/client"
import type { SchoolGeo } from "./geo"

Object.assign(process.env, {
  DATABASE_URL: "postgresql://test:test@localhost:5432/school",
  DIRECT_URL: "postgresql://test:test@localhost:5432/school",
  SESSION_SECRET: "test-session-secret-with-at-least-32-characters",
  APP_ORIGIN: "https://school.example",
  CRON_SECRET: "test-cron-secret-with-at-least-24-characters",
})

const { evaluateGeo, geoReadingSchema } = await import("./geo")
const { checkInConflictResponse } = await import("../../app/api/attendance/check-in/route")

const school: SchoolGeo = { lat: 40.203969, lng: 71.684929, radiusM: 200 }

test("inside radius → ok", () => {
  const r = evaluateGeo({ lat: 40.203969, lng: 71.684929 }, school)
  expect(r.status).toBe("ok")
  expect(r.distanceM).toBe(0)
})

test("outside radius, no accuracy → far", () => {
  // ~1.1 km north of the school
  const r = evaluateGeo({ lat: 40.213969, lng: 71.684929 }, school)
  expect(r.status).toBe("far")
})

test("outside radius but within accuracy buffer → ok", () => {
  // ~300 m north: far without a buffer, but allowed by the capped 100 m buffer
  const bare = evaluateGeo({ lat: 40.206669, lng: 71.684929 }, school)
  expect(bare.status).toBe("far")
  const buffered = evaluateGeo({ lat: 40.206669, lng: 71.684929, accuracy: 200 }, school)
  expect(buffered.status).toBe("ok")
})

test("caps an oversized accuracy reading at 100 metres", () => {
  const strictSchool: SchoolGeo = { ...school, radiusM: 150 }

  const result = evaluateGeo(
    { lat: 40.206669, lng: 71.684929, accuracy: 1_000_000 },
    strictSchool,
  )

  expect(result.status).toBe("far")
})

test("rejects negative and non-finite GPS accuracy", () => {
  const baseReading = { lat: 40.203969, lng: 71.684929 }

  expect(geoReadingSchema.safeParse({ ...baseReading, accuracy: -1 }).success).toBe(false)
  expect(geoReadingSchema.safeParse({ ...baseReading, accuracy: Infinity }).success).toBe(false)
  expect(geoReadingSchema.safeParse({ ...baseReading, accuracy: Number.NaN }).success).toBe(false)
})

test("rejects non-finite GPS coordinates", () => {
  expect(geoReadingSchema.safeParse({ lat: Infinity, lng: 71.684929 }).success).toBe(false)
  expect(geoReadingSchema.safeParse({ lat: 40.203969, lng: Number.NaN }).success).toBe(false)
})

test("does not map a non-Prisma duplicate-shaped error", () => {
  expect(checkInConflictResponse({ code: "P2002" })).toBeNull()
})

test("maps a Prisma duplicate attendance conflict to the stable response", async () => {
  const response = checkInConflictResponse(
    new Prisma.PrismaClientKnownRequestError("Duplicate attendance", {
      code: "P2002",
      clientVersion: "7.8.0",
    }),
  )

  expect(response).not.toBeNull()
  expect(response?.status).toBe(409)
  expect(await response?.json()).toEqual({ error: "ALREADY_CHECKED_IN" })
})

test("clearly outside even with buffer → far", () => {
  const r = evaluateGeo({ lat: 40.213969, lng: 71.684929, accuracy: 200 }, school)
  expect(r.status).toBe("far")
})

test("null user geo → no_geo", () => {
  const r = evaluateGeo(null, school)
  expect(r.status).toBe("no_geo")
  expect(r.distanceM).toBeNull()
})
