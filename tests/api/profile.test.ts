import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test"
import bcrypt from "bcryptjs"
import type { PrismaClient } from "@/src/generated/prisma/client"
import type { PinChangeRepository } from "@/src/lib/pin-service"
import {
  createTestUser,
  getTestDatabase,
  hasTestDatabase,
  resetTestDatabase,
} from "../helpers/test-database"
import { createTestAuthorizer } from "../helpers/test-session"

describe.skipIf(!hasTestDatabase)("profile database boundaries", () => {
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

  test("returns only the safe identity profile", async () => {
    const user = await createTestUser(database, {
      firstName: "Айгуль",
      lastName: "Касымова",
      mustChangePin: true,
    })
    const actor = await (await createTestAuthorizer(database, {
      userId: user.id,
      sessionVersion: user.sessionVersion,
    })).requireIdentityUser()
    const { getProfile } = await import("@/src/features/profile/profile-service")

    const profile = await getProfile(actor.id)
    const serialized = JSON.stringify(profile)

    expect(profile.user).toEqual({
      id: user.id,
      phone: user.phone,
      firstName: "Айгуль",
      lastName: "Касымова",
      role: "teacher",
      isActive: true,
      mustChangePin: true,
    })
    expect(serialized).not.toContain('"pin"')
    expect(serialized).not.toContain("sessionVersion")
    expect(serialized).not.toContain("failedLoginAttempts")
  })

  test("allows identity access but blocks normal access until the PIN changes", async () => {
    const user = await createTestUser(database, { mustChangePin: true })
    const authorizer = await createTestAuthorizer(database, {
      userId: user.id,
      sessionVersion: user.sessionVersion,
    })

    await expect(authorizer.requireIdentityUser()).resolves.toMatchObject({ id: user.id })
    await expect(authorizer.requireUser()).rejects.toMatchObject({
      status: 403,
      code: "PIN_CHANGE_REQUIRED",
    })
  })

  test("rejects an incorrect current PIN and persists a successful PIN change", async () => {
    const user = await createTestUser(database, {
      pin: "1234",
      mustChangePin: true,
      sessionVersion: 4,
    })
    const { createPinChangeService } = await import("@/src/lib/pin-service")
    let issuedSession: { userId: string; sessionVersion: number } | null = null
    const changePin = createPinChangeService({
      runInTransaction: async <Result>(
        operation: (repository: PinChangeRepository) => Promise<Result>,
      ): Promise<Result> => database.$transaction(async (transaction) => operation({
        findAccount: async (userId) => transaction.user.findUnique({
          where: { id: userId },
          select: {
            id: true,
            pin: true,
            role: true,
            isActive: true,
            mustChangePin: true,
            sessionVersion: true,
          },
        }),
        updatePin: async ({ userId, expectedSessionVersion, pinHash }) => {
          const update = await transaction.user.updateMany({
            where: { id: userId, isActive: true, sessionVersion: expectedSessionVersion },
            data: {
              pin: pinHash,
              mustChangePin: false,
              sessionVersion: { increment: 1 },
            },
          })

          if (update.count === 0) return null
          return transaction.user.findUnique({
            where: { id: userId },
            select: { id: true, role: true, sessionVersion: true },
          })
        },
      })),
      verifyPin: async (pin, hash) => bcrypt.compare(pin, hash),
      hashPin: async (pin) => bcrypt.hash(pin, 4),
      issueSession: async (session) => {
        issuedSession = session
      },
    })

    await expect(changePin(
      { userId: user.id, sessionVersion: 4 },
      { currentPin: "0000", newPin: "5678", confirmPin: "5678" },
    )).rejects.toMatchObject({ status: 400, code: "INVALID_CURRENT_PIN" })

    await expect(changePin(
      { userId: user.id, sessionVersion: 4 },
      { currentPin: "1234", newPin: "5678", confirmPin: "5678" },
    )).resolves.toMatchObject({ sessionVersion: 5 })

    const updated = await database.user.findUniqueOrThrow({ where: { id: user.id } })
    expect(await bcrypt.compare("5678", updated.pin ?? "")).toBe(true)
    expect(updated.mustChangePin).toBe(false)
    expect(updated.sessionVersion).toBe(5)
    expect(issuedSession).toEqual({ userId: user.id, sessionVersion: 5 })
  })
})
