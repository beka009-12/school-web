import { expect, test } from "bun:test"
import bcrypt from "bcryptjs"
import { UserRole } from "@/src/generated/prisma/client"
import {
  createLoginService,
  type LoginAccount,
  type LoginRepository,
} from "@/src/lib/login-service"

const now = new Date("2026-08-05T09:00:00.000Z")

interface LoginServiceFixture {
  authenticate: ReturnType<typeof createLoginService>
  getAccount: () => LoginAccount
  getTransactionCount: () => number
}

interface LoginServiceFixtureOptions {
  expiredLock?: boolean
  conflictOnFirstTransaction?: boolean
}

async function createFixture(
  options: LoginServiceFixtureOptions = {},
): Promise<LoginServiceFixture> {
  let account: LoginAccount = {
    id: "user-1",
    phone: "+996555123456",
    pin: await bcrypt.hash("1234", 4),
    role: UserRole.TEACHER,
    isActive: true,
    mustChangePin: false,
    sessionVersion: 3,
    failedLoginAttempts: options.expiredLock ? 5 : 0,
    lockedUntil: options.expiredLock ? new Date(now) : null,
  }
  let transactionCount = 0
  let transactionTail = Promise.resolve()

  const repository: LoginRepository = {
    findAccount: async (phone) => (account.phone === phone ? account : null),
    saveFailureState: async ({ userId, state }) => {
      if (account.id !== userId) return null

      account = {
        ...account,
        ...state,
      }

      return account
    },
    resetFailureState: async (userId) => {
      if (account.id !== userId) return null

      account = {
        ...account,
        failedLoginAttempts: 0,
        lockedUntil: null,
      }

      return account
    },
  }

  const authenticate = createLoginService({
    runInTransaction: async <Result>(operation): Promise<Result> => {
      let releaseTransaction: () => void = () => {}
      const nextTransaction = new Promise<void>((resolve) => {
        releaseTransaction = resolve
      })
      const previousTransaction = transactionTail
      transactionTail = nextTransaction
      await previousTransaction

      try {
        transactionCount += 1

        if (options.conflictOnFirstTransaction && transactionCount === 1) {
          throw { code: "P2034" }
        }

        return await operation(repository)
      } finally {
        releaseTransaction()
      }
    },
    verifyPin: async (pin, hash) => bcrypt.compare(pin, hash),
    now: () => new Date(now),
  })

  return {
    authenticate,
    getAccount: () => account,
    getTransactionCount: () => transactionCount,
  }
}

test("records the first failure after an exact-expiry lock without relocking", async () => {
  const fixture = await createFixture({ expiredLock: true })

  expect(
    await fixture.authenticate({ phone: "+996555123456", pin: "0000" }),
  ).toEqual({ kind: "invalid" })
  expect(fixture.getAccount().failedLoginAttempts).toBe(1)
  expect(fixture.getAccount().lockedUntil).toBeNull()
})

test("retries a serializable transaction conflict before recording a failed login", async () => {
  const fixture = await createFixture({ conflictOnFirstTransaction: true })

  expect(
    await fixture.authenticate({ phone: "+996555123456", pin: "0000" }),
  ).toEqual({ kind: "invalid" })
  expect(fixture.getTransactionCount()).toBe(2)
  expect(fixture.getAccount().failedLoginAttempts).toBe(1)
})

test("preserves all five simultaneous failed logins", async () => {
  const fixture = await createFixture()

  const results = await Promise.all(
    Array.from({ length: 5 }, () =>
      fixture.authenticate({ phone: "+996555123456", pin: "0000" }),
    ),
  )

  expect(results).toEqual([
    { kind: "invalid" },
    { kind: "invalid" },
    { kind: "invalid" },
    { kind: "invalid" },
    { kind: "invalid" },
  ])
  expect(fixture.getAccount().failedLoginAttempts).toBe(5)
  expect(fixture.getAccount().lockedUntil).toEqual(
    new Date("2026-08-05T09:15:00.000Z"),
  )
})
