import { expect, test } from "bun:test"
import {
  getEffectiveFailureState,
  isLocked,
  nextFailureState,
  resetFailureState,
} from "@/src/lib/login-policy"

const now = new Date("2026-08-04T09:00:00.000Z")

test("treats an account as locked only before its lockout expiry", () => {
  expect(isLocked(null, now)).toBe(false)
  expect(isLocked(new Date("2026-08-04T09:14:59.999Z"), now)).toBe(true)
})

test("does not keep an account locked at the exact 15-minute boundary", () => {
  const lockExpiry = new Date("2026-08-04T09:15:00.000Z")

  expect(isLocked(lockExpiry, lockExpiry)).toBe(false)
})

test("resets an expired lock before recording another failed login", () => {
  expect(
    getEffectiveFailureState(
      {
        failedLoginAttempts: 5,
        lockedUntil: new Date("2026-08-04T09:00:00.000Z"),
      },
      now,
    ),
  ).toEqual({
    failedLoginAttempts: 0,
    lockedUntil: null,
  })
})

test("records failures below the lockout threshold without a lock", () => {
  expect(nextFailureState(3, now)).toEqual({
    failedLoginAttempts: 4,
    lockedUntil: null,
  })
})

test("locks the account for 15 minutes on the fifth failed login", () => {
  expect(nextFailureState(4, now)).toEqual({
    failedLoginAttempts: 5,
    lockedUntil: new Date("2026-08-04T09:15:00.000Z"),
  })
})

test("clears login failures after successful authentication", () => {
  expect(resetFailureState()).toEqual({
    failedLoginAttempts: 0,
    lockedUntil: null,
  })
})
