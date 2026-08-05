import { expect, test } from "bun:test"
import { toProfileResponse } from "./profile-service"

test("projects only safe profile fields and normalizes the role", () => {
  expect(
    toProfileResponse({
      id: "u1",
      phone: "+996700123456",
      firstName: "Айгуль",
      lastName: "Касымова",
      role: "TEACHER",
      isActive: true,
      mustChangePin: false,
    }),
  ).toEqual({
    user: {
      id: "u1",
      phone: "+996700123456",
      firstName: "Айгуль",
      lastName: "Касымова",
      role: "teacher",
      isActive: true,
      mustChangePin: false,
    },
  })
})
