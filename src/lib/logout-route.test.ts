import { expect, test } from "bun:test"
import { ApiError } from "@/src/lib/api-error"
import { createLogoutHandler } from "./logout-route"

function createRequest(): Request {
  return new Request("https://school.example/api/logout", {
    method: "POST",
    headers: { Origin: "https://school.example" },
  })
}

test("destroys an authenticated forced-PIN session after same-origin validation", async () => {
  const events: string[] = []
  const handler = createLogoutHandler({
    assertSameOrigin: () => {
      events.push("origin")
    },
    requireLogoutUser: async () => {
      events.push("auth")
    },
    destroySession: async () => {
      events.push("destroy")
    },
  })

  const response = await handler(createRequest())

  expect(response.status).toBe(204)
  expect(events).toEqual(["origin", "auth", "destroy"])
})

test("does not inspect or destroy the session when the request origin is rejected", async () => {
  const handler = createLogoutHandler({
    assertSameOrigin: () => {
      throw new ApiError(403, "FORBIDDEN", "Forbidden")
    },
    requireLogoutUser: async () => {
      throw new Error("Authentication must not run after an origin rejection")
    },
    destroySession: async () => {
      throw new Error("Session destruction must not run after an origin rejection")
    },
  })

  const response = await handler(createRequest())

  expect(response.status).toBe(403)
  expect(await response.json()).toEqual({
    error: { code: "FORBIDDEN", message: "Forbidden" },
  })
})
