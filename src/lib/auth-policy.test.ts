import { expect, test } from "bun:test"
import { UserRole } from "@/src/generated/prisma/client"
import { getSessionEntryPath, isSessionValid } from "./auth-policy"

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

test("routes a forced PIN-change session to the dedicated flow", () => {
  expect(
    getSessionEntryPath({ mustChangePin: true, role: UserRole.TEACHER }),
  ).toBe("/change-pin")
})

test("routes active administrator sessions to the administrator dashboard", () => {
  expect(
    getSessionEntryPath({ mustChangePin: false, role: UserRole.ADMIN }),
  ).toBe("/admin")
})

test("routes active teacher sessions to the teacher dashboard", () => {
  expect(
    getSessionEntryPath({ mustChangePin: false, role: UserRole.TEACHER }),
  ).toBe("/")
})
