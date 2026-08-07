import { expect, test } from "bun:test"
import { UserRole } from "@/src/generated/prisma/client"
import { ApiError } from "@/src/lib/api-error"
import { createPinChangeHandler } from "./pin-route"

function createRequest(): Request {
  return new Request("https://school.example/api/profile/pin", {
    method: "PATCH",
    headers: {
      "Content-Type": "application/json",
      Origin: "https://school.example",
    },
    body: JSON.stringify({
      currentPin: "1234",
      newPin: "5678",
      confirmPin: "5678",
    }),
  })
}

test("maps a rejected same-origin guard to the stable forbidden response", async () => {
  const handler = createPinChangeHandler({
    assertSameOrigin: () => {
      throw new ApiError(403, "FORBIDDEN", "Forbidden")
    },
    requirePinChangeUser: async () => {
      throw new Error("Authentication must not run after an origin rejection")
    },
    changePin: async () => {
      throw new Error("PIN change must not run after an origin rejection")
    },
  })

  const response = await handler(createRequest())

  expect(response.status).toBe(403)
  expect(await response.json()).toEqual({
    error: { code: "FORBIDDEN", message: "Forbidden" },
  })
})

test("maps a rejected PIN-change guard to the stable unauthorized response", async () => {
  const handler = createPinChangeHandler({
    assertSameOrigin: () => undefined,
    requirePinChangeUser: async () => {
      throw new ApiError(401, "UNAUTHORIZED", "Unauthorized")
    },
    changePin: async () => {
      throw new Error("PIN change must not run without authentication")
    },
  })

  const response = await handler(createRequest())

  expect(response.status).toBe(401)
  expect(await response.json()).toEqual({
    error: { code: "UNAUTHORIZED", message: "Unauthorized" },
  })
})

test("returns the administrator home path from the updated database role", async () => {
  let actor: { userId: string; sessionVersion: number } | undefined
  const handler = createPinChangeHandler({
    assertSameOrigin: () => undefined,
    requirePinChangeUser: async () => ({ id: "admin-1", sessionVersion: 7 }),
    changePin: async (receivedActor) => {
      actor = receivedActor
      return { role: UserRole.ADMIN, sessionVersion: 8 }
    },
  })

  const response = await handler(createRequest())

  expect(response.status).toBe(200)
  expect(await response.json()).toEqual({ redirectTo: "/admin" })
  expect(actor).toEqual({ userId: "admin-1", sessionVersion: 7 })
})
