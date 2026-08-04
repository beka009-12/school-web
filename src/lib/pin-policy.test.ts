import { expect, test } from "bun:test"
import { ApiError } from "@/src/lib/api-error"
import { parsePinChangeInput } from "./pin-policy"

function expectValidationError(input: unknown): void {
  let thrownError: unknown

  try {
    parsePinChangeInput(input)
  } catch (error) {
    thrownError = error
  }

  expect(thrownError).toBeInstanceOf(ApiError)
  expect(thrownError).toMatchObject({
    status: 400,
    code: "VALIDATION_ERROR",
    message: "Invalid PIN change request",
  })
}

test("accepts three matching four-digit PIN fields", () => {
  expect(
    parsePinChangeInput({
      currentPin: "1234",
      newPin: "5678",
      confirmPin: "5678",
    }),
  ).toEqual({ currentPin: "1234", newPin: "5678", confirmPin: "5678" })
})

test("rejects a non-four-digit current PIN", () => {
  expectValidationError({ currentPin: "123", newPin: "5678", confirmPin: "5678" })
})

test("rejects a non-numeric new PIN", () => {
  expectValidationError({ currentPin: "1234", newPin: "56a8", confirmPin: "56a8" })
})

test("rejects a non-four-digit PIN confirmation", () => {
  expectValidationError({ currentPin: "1234", newPin: "5678", confirmPin: "567" })
})

test("rejects mismatched new PIN values", () => {
  expectValidationError({ currentPin: "1234", newPin: "5678", confirmPin: "5679" })
})

test("rejects reusing the current PIN", () => {
  expectValidationError({ currentPin: "1234", newPin: "1234", confirmPin: "1234" })
})
