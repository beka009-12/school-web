import { expect, test } from "bun:test"
import { canAccessApp, isSessionValid } from "./auth-policy"

test("accepts an active session with the current version", () => {
  expect(
    isSessionValid({ sessionVersion: 2 }, { isActive: true, sessionVersion: 2 }),
  ).toBe(true)
})

test("rejects a session whose version is no longer current", () => {
  expect(
    isSessionValid({ sessionVersion: 1 }, { isActive: true, sessionVersion: 2 }),
  ).toBe(false)
})

test("rejects a session for an inactive account", () => {
  expect(
    isSessionValid({ sessionVersion: 2 }, { isActive: false, sessionVersion: 2 }),
  ).toBe(false)
})

test("allows a forced PIN change on the PIN endpoint", () => {
  expect(canAccessApp({ mustChangePin: true }, "/api/profile/pin")).toBe(true)
})

test("blocks attendance access until a forced PIN change is complete", () => {
  expect(canAccessApp({ mustChangePin: true }, "/api/attendance/today")).toBe(false)
})
