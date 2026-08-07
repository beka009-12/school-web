import { expect, test } from "bun:test"
import bcrypt from "bcryptjs"
import { UserRole } from "@/src/generated/prisma/client"
import { ApiError } from "@/src/lib/api-error"
import {
  createPinChangeService,
  type PinChangeAccount,
  type PinChangeRepository,
} from "./pin-service"

interface PinChangeFixture {
  changePin: ReturnType<typeof createPinChangeService>
  getAccount: () => PinChangeAccount
  getIssuedSession: () => { userId: string; sessionVersion: number } | null
}

interface PinChangeFixtureOptions {
  loseWriteRace?: boolean
  mustChangePin?: boolean
}

async function createFixture(options: PinChangeFixtureOptions = {}): Promise<PinChangeFixture> {
  let account: PinChangeAccount = {
    id: "user-1",
    pin: await bcrypt.hash("1234", 4),
    role: UserRole.TEACHER,
    isActive: true,
    mustChangePin: options.mustChangePin ?? true,
    sessionVersion: 2,
  }
  let issuedSession: { userId: string; sessionVersion: number } | null = null

  const repository: PinChangeRepository = {
    findAccount: async (userId) => (account.id === userId ? account : null),
    updatePin: async ({ userId, expectedSessionVersion, pinHash }) => {
      if (options.loseWriteRace) {
        account = {
          ...account,
          isActive: false,
          sessionVersion: account.sessionVersion + 1,
        }
      }

      if (
        account.id !== userId ||
        !account.isActive ||
        account.sessionVersion !== expectedSessionVersion
      ) {
        return null
      }

      account = {
        ...account,
        pin: pinHash,
        mustChangePin: false,
        sessionVersion: account.sessionVersion + 1,
      }

      return {
        id: account.id,
        role: account.role,
        sessionVersion: account.sessionVersion,
      }
    },
  }

  const changePin = createPinChangeService({
    runInTransaction: async <Result>(
      operation: (transactionRepository: PinChangeRepository) => Promise<Result>,
    ): Promise<Result> => operation(repository),
    verifyPin: async (pin, hash) => bcrypt.compare(pin, hash),
    hashPin: async (pin) => bcrypt.hash(pin, 4),
    issueSession: async (sessionData) => {
      issuedSession = sessionData
    },
  })

  return {
    changePin,
    getAccount: () => account,
    getIssuedSession: () => issuedSession,
  }
}

async function expectApiError(
  operation: () => Promise<unknown>,
  expected: Pick<ApiError, "status" | "code" | "message">,
): Promise<void> {
  let thrownError: unknown

  try {
    await operation()
  } catch (error) {
    thrownError = error
  }

  expect(thrownError).toBeInstanceOf(ApiError)
  expect(thrownError).toMatchObject(expected)
}

test("rejects an incorrect current PIN without changing account state", async () => {
  const fixture = await createFixture()

  await expectApiError(
    () =>
      fixture.changePin(
        { userId: "user-1", sessionVersion: 2 },
        { currentPin: "0000", newPin: "5678", confirmPin: "5678" },
      ),
    {
      status: 400,
      code: "INVALID_CURRENT_PIN",
      message: "Current PIN is incorrect",
    },
  )

  expect(await bcrypt.compare("1234", fixture.getAccount().pin ?? "")).toBe(true)
  expect(fixture.getAccount().mustChangePin).toBe(true)
  expect(fixture.getAccount().sessionVersion).toBe(2)
  expect(fixture.getIssuedSession()).toBeNull()
})

test("increments the version and updates the current session after a PIN change", async () => {
  const fixture = await createFixture()

  const result = await fixture.changePin(
    { userId: "user-1", sessionVersion: 2 },
    { currentPin: "1234", newPin: "5678", confirmPin: "5678" },
  )

  expect(result).toEqual({ role: UserRole.TEACHER, sessionVersion: 3 })
  expect(await bcrypt.compare("5678", fixture.getAccount().pin ?? "")).toBe(true)
  expect(fixture.getAccount().mustChangePin).toBe(false)
  expect(fixture.getAccount().sessionVersion).toBe(3)
  expect(fixture.getIssuedSession()).toEqual({ userId: "user-1", sessionVersion: 3 })
})

test("allows an active user to change their PIN and reissues only their current session", async () => {
  const fixture = await createFixture({ mustChangePin: false })

  const result = await fixture.changePin(
    { userId: "user-1", sessionVersion: 2 },
    { currentPin: "1234", newPin: "5678", confirmPin: "5678" },
  )

  expect(result).toEqual({ role: UserRole.TEACHER, sessionVersion: 3 })
  expect(await bcrypt.compare("5678", fixture.getAccount().pin ?? "")).toBe(true)
  expect(fixture.getAccount().mustChangePin).toBe(false)
  expect(fixture.getAccount().sessionVersion).toBe(3)
  expect(fixture.getIssuedSession()).toEqual({ userId: "user-1", sessionVersion: 3 })
})

test("rejects a lost conditional-write race without issuing a session", async () => {
  const fixture = await createFixture({ loseWriteRace: true })

  await expectApiError(
    () =>
      fixture.changePin(
        { userId: "user-1", sessionVersion: 2 },
        { currentPin: "1234", newPin: "5678", confirmPin: "5678" },
      ),
    {
      status: 401,
      code: "UNAUTHORIZED",
      message: "Unauthorized",
    },
  )

  expect(fixture.getAccount().isActive).toBe(false)
  expect(fixture.getAccount().sessionVersion).toBe(3)
  expect(fixture.getAccount().mustChangePin).toBe(true)
  expect(fixture.getIssuedSession()).toBeNull()
})
