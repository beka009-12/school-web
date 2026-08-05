import { expect, test } from "bun:test"
import { UserRole } from "@/src/generated/prisma/client"
import { ApiError } from "@/src/lib/api-error"
import { createAuthorizer } from "./auth"

interface TestSession {
  userId?: string
  sessionVersion?: number
}

interface TestUser {
  id: string
  phone: string
  firstName: string
  lastName: string
  role: UserRole
  isActive: boolean
  mustChangePin: boolean
  sessionVersion: number
}

let session: TestSession = {}
let databaseUser: TestUser | null = null

const {
  getSessionEntryRedirect,
  requireAdmin,
  requireIdentityUser,
  requireLogoutUser,
  requirePinChangeUser,
  requireUser,
} = createAuthorizer({
  getSession: async () => session,
  findUser: async () => databaseUser,
})

function createUser(overrides: Partial<TestUser> = {}): TestUser {
  return {
    id: "user-1",
    phone: "+996700123456",
    firstName: "Aizada",
    lastName: "Osmonova",
    role: UserRole.TEACHER,
    isActive: true,
    mustChangePin: false,
    sessionVersion: 2,
    ...overrides,
  }
}

function setAuthenticatedUser(user: TestUser): void {
  session = { userId: user.id, sessionVersion: user.sessionVersion }
  databaseUser = user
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

test("rejects a missing session with the stable unauthorized error", async () => {
  session = {}
  databaseUser = createUser()

  await expectApiError(() => requireUser(), {
    status: 401,
    code: "UNAUTHORIZED",
    message: "Unauthorized",
  })
})

test("rejects a session whose user no longer exists", async () => {
  session = { userId: "missing-user", sessionVersion: 2 }
  databaseUser = null

  await expectApiError(() => requireUser(), {
    status: 401,
    code: "UNAUTHORIZED",
    message: "Unauthorized",
  })
})

test("rejects an inactive account with the stable inactive error", async () => {
  setAuthenticatedUser(createUser({ isActive: false }))

  await expectApiError(() => requireUser(), {
    status: 403,
    code: "ACCOUNT_INACTIVE",
    message: "Account is inactive",
  })
})

test("rejects a stale session version with the stable unauthorized error", async () => {
  const user = createUser({ sessionVersion: 3 })
  session = { userId: user.id, sessionVersion: 2 }
  databaseUser = user

  await expectApiError(() => requireUser(), {
    status: 401,
    code: "UNAUTHORIZED",
    message: "Unauthorized",
  })
})

test("rejects forced PIN changes through the default user guard", async () => {
  setAuthenticatedUser(createUser({ mustChangePin: true }))

  await expectApiError(() => requireUser(), {
    status: 403,
    code: "PIN_CHANGE_REQUIRED",
    message: "PIN change required",
  })
})

test("allows a forced PIN change only through the named identity guard", async () => {
  const user = createUser({ mustChangePin: true })
  setAuthenticatedUser(user)

  await expect(requireIdentityUser()).resolves.toEqual(user)
})

test("allows a forced PIN change through the named PIN-change guard", async () => {
  const user = createUser({ mustChangePin: true })
  setAuthenticatedUser(user)

  await expect(requirePinChangeUser()).resolves.toEqual(user)
})

test("allows a forced PIN-change user to log out through the named logout guard", async () => {
  const user = createUser({ mustChangePin: true })
  setAuthenticatedUser(user)

  await expect(requireLogoutUser()).resolves.toEqual(user)
})

test("treats a missing cookie as an unauthenticated session entry", async () => {
  session = {}
  databaseUser = createUser()

  await expect(getSessionEntryRedirect()).resolves.toBeNull()
})

test("treats an inactive cookie as an unauthenticated session entry", async () => {
  setAuthenticatedUser(createUser({ isActive: false }))

  await expect(getSessionEntryRedirect()).resolves.toBeNull()
})

test("treats a stale cookie as an unauthenticated session entry", async () => {
  const user = createUser({ sessionVersion: 3 })
  session = { userId: user.id, sessionVersion: 2 }
  databaseUser = user

  await expect(getSessionEntryRedirect()).resolves.toBeNull()
})

test("routes a forced-PIN cookie only to the change-PIN flow", async () => {
  setAuthenticatedUser(createUser({ mustChangePin: true }))

  await expect(getSessionEntryRedirect()).resolves.toBe("/change-pin")
})

test("rejects a teacher through the administrator guard", async () => {
  setAuthenticatedUser(createUser({ role: UserRole.TEACHER }))

  await expectApiError(() => requireAdmin(), {
    status: 403,
    code: "FORBIDDEN",
    message: "Forbidden",
  })
})
