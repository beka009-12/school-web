import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test"
import type { PrismaClient } from "@/src/generated/prisma/client"
import { ApiError } from "@/src/lib/api-error"
import {
  createTestUser,
  getTestDatabase,
  hasTestDatabase,
  resetTestDatabase,
} from "../helpers/test-database"
import { createTestAuthorizer } from "../helpers/test-session"

describe.skipIf(!hasTestDatabase)("authentication database boundaries", () => {
  let database: PrismaClient

  beforeAll(async () => {
    database = await getTestDatabase()
  })

  beforeEach(async () => {
    await resetTestDatabase(database)
  })

  afterAll(async () => {
    await database?.$disconnect()
  })

  test("accepts the correct PIN and rejects an incorrect PIN", async () => {
    const user = await createTestUser(database, { pin: "2468" })
    const { authenticateLogin } = await import("@/src/lib/login-service")

    const success = await authenticateLogin({ phone: user.phone, pin: "2468" })
    const invalid = await authenticateLogin({ phone: user.phone, pin: "0000" })

    expect(success).toMatchObject({
      kind: "success",
      user: { id: user.id, sessionVersion: 1 },
    })
    expect(invalid).toEqual({ kind: "invalid" })
  })

  test("returns a generic failure for unknown credentials and locks after five failures", async () => {
    const user = await createTestUser(database, { pin: "2468" })
    const { authenticateLogin } = await import("@/src/lib/login-service")

    await expect(
      authenticateLogin({ phone: "+996700000000", pin: "0000" }),
    ).resolves.toEqual({ kind: "invalid" })

    for (let attempt = 0; attempt < 5; attempt += 1) {
      await expect(
        authenticateLogin({ phone: user.phone, pin: "0000" }),
      ).resolves.toEqual({ kind: "invalid" })
    }

    await expect(
      authenticateLogin({ phone: user.phone, pin: "2468" }),
    ).resolves.toEqual({ kind: "locked" })

    const lockedUser = await database.user.findUniqueOrThrow({ where: { id: user.id } })
    expect(lockedUser.failedLoginAttempts).toBe(5)
    expect(lockedUser.lockedUntil?.getTime()).toBeGreaterThan(Date.now())
  })

  test("accepts a current active session and destroys it on logout", async () => {
    const user = await createTestUser(database)
    const authorizer = await createTestAuthorizer(database, {
      userId: user.id,
      sessionVersion: user.sessionVersion,
    })
    const events: string[] = []
    const { createLogoutHandler } = await import("@/src/lib/logout-route")
    const logout = createLogoutHandler({
      assertSameOrigin: () => {
        events.push("origin")
      },
      requireLogoutUser: async () => {
        await authorizer.requireLogoutUser()
        events.push("auth")
      },
      destroySession: async () => {
        events.push("destroy")
      },
    })

    await expect(authorizer.requireUser()).resolves.toMatchObject({ id: user.id })
    const response = await logout(
      new Request("http://127.0.0.1:3000/api/logout", {
        method: "POST",
        headers: { Origin: "http://127.0.0.1:3000" },
      }),
    )

    expect(response.status).toBe(204)
    expect(events).toEqual(["origin", "auth", "destroy"])
  })

  test("rejects inactive accounts and invalidated sessions", async () => {
    const user = await createTestUser(database, { pin: "2468" })
    const authorizer = await createTestAuthorizer(database, {
      userId: user.id,
      sessionVersion: user.sessionVersion,
    })

    await database.user.update({
      where: { id: user.id },
      data: { isActive: false, sessionVersion: { increment: 1 } },
    })

    const login = await (await import("@/src/lib/login-service")).authenticateLogin({
      phone: user.phone,
      pin: "2468",
    })

    expect(login).toEqual({ kind: "invalid" })
    await expect(authorizer.requireUser()).rejects.toMatchObject({
      status: 403,
      code: "ACCOUNT_INACTIVE",
    } satisfies Partial<ApiError>)
  })

  test("rejects a stale session after the session version changes", async () => {
    const user = await createTestUser(database)
    const authorizer = await createTestAuthorizer(database, {
      userId: user.id,
      sessionVersion: user.sessionVersion,
    })

    await database.user.update({
      where: { id: user.id },
      data: { sessionVersion: { increment: 1 } },
    })

    expect(authorizer.requireUser()).rejects.toMatchObject({
      status: 401,
      code: "UNAUTHORIZED",
    } satisfies Partial<ApiError>)
  })
})
