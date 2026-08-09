import { expect, test } from "bun:test"
import { createAutoCloseHandler } from "./cron-handler"

function request(authorization?: string): Request {
  return new Request("http://127.0.0.1:3000/api/cron/auto-close", {
    headers: authorization ? { Authorization: authorization } : undefined,
  })
}

test("rejects requests when CRON_SECRET is missing", async () => {
  let closeCalls = 0
  const handler = createAutoCloseHandler({
    getSecret: () => undefined,
    closeOpenAttendance: async () => {
      closeCalls += 1
      return 1
    },
  })

  const response = await handler(request("Bearer undefined"))

  expect(response.status).toBe(401)
  expect(closeCalls).toBe(0)
})

test("rejects an explicit Bearer undefined header", async () => {
  const handler = createAutoCloseHandler({
    getSecret: () => "valid-cron-secret-at-least-24-characters",
    closeOpenAttendance: async () => 1,
  })

  expect((await handler(request("Bearer undefined"))).status).toBe(401)
})

test("closes attendance only with the exact configured bearer secret", async () => {
  const secret = "valid-cron-secret-at-least-24-characters"
  const handler = createAutoCloseHandler({
    getSecret: () => secret,
    closeOpenAttendance: async () => 3,
  })

  const response = await handler(request(`Bearer ${secret}`))

  expect(response.status).toBe(200)
  expect(await response.json()).toEqual({ closed: 3 })
})
