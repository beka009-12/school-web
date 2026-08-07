import { expect, test } from "bun:test"
import { UserRole } from "@/src/generated/prisma/client"
import { ApiError } from "@/src/lib/api-error"
import { teacherInputSchema } from "./teacher-schemas"
import {
  assertTeacherTarget,
  generateTemporaryPin,
  sanitizeAuditMetadata,
} from "./teacher-policy"

test("normalizes a Kyrgyz phone and trims teacher names", () => {
  expect(
    teacherInputSchema.parse({
      phone: "+996 700 12-34-56",
      firstName: "  Айгуль ",
      lastName: " Касымова  ",
    }),
  ).toEqual({
    phone: "+996700123456",
    firstName: "Айгуль",
    lastName: "Касымова",
  })
})

test("rejects invalid phones and names outside 1–50 characters", () => {
  expect(teacherInputSchema.safeParse({ phone: "0700123456", firstName: "A", lastName: "B" }).success).toBe(false)
  expect(teacherInputSchema.safeParse({ phone: "+996700123456", firstName: " ", lastName: "B" }).success).toBe(false)
  expect(teacherInputSchema.safeParse({ phone: "+996700123456", firstName: "A".repeat(51), lastName: "B" }).success).toBe(false)
})

test("generates a four-digit temporary PIN including leading zeroes", () => {
  expect(generateTemporaryPin(() => 7)).toBe("0007")
  expect(generateTemporaryPin()).toMatch(/^\d{4}$/)
})

test("refuses to target an administrator", () => {
  try {
    assertTeacherTarget(UserRole.ADMIN)
    throw new Error("Expected administrator target to be rejected")
  } catch (error) {
    expect(error).toBeInstanceOf(ApiError)
    if (error instanceof ApiError) expect(error.code).toBe("TEACHER_NOT_FOUND")
  }
  expect(() => assertTeacherTarget(UserRole.TEACHER)).not.toThrow()
})

test("removes PIN values and hashes from audit metadata", () => {
  expect(sanitizeAuditMetadata({ firstName: "A", pin: "1234", pinHash: "hash" })).toEqual({
    firstName: "A",
  })
})
