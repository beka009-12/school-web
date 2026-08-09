import { UserRole } from "@/src/generated/prisma/client"
import { ApiError } from "@/src/lib/api-error"
import { getSessionEntryPath, isSessionValid } from "@/src/lib/auth-policy"
import { prisma } from "@/src/lib/prisma"
import { getSession, type SessionData } from "@/src/lib/session"

export interface AuthenticatedUser {
  id: string
  phone: string
  firstName: string
  lastName: string
  role: UserRole
  isActive: boolean
  mustChangePin: boolean
  sessionVersion: number
}

type AuthorizationPurpose =
  | "default"
  | "identity"
  | "pin-change"
  | "logout"
  | "session-entry"

const forcedPinChangePurposes = new Set<AuthorizationPurpose>([
  "identity",
  "pin-change",
  "logout",
  "session-entry",
])

const authenticatedUserSelect = {
  id: true,
  phone: true,
  firstName: true,
  lastName: true,
  role: true,
  isActive: true,
  mustChangePin: true,
  sessionVersion: true,
} as const

export interface AuthorizationDependencies {
  getSession: () => Promise<Partial<SessionData>>
  findUser: (id: string) => Promise<AuthenticatedUser | null>
}

export interface Authorizer {
  requireUser: () => Promise<AuthenticatedUser>
  requireIdentityUser: () => Promise<AuthenticatedUser>
  requirePinChangeUser: () => Promise<AuthenticatedUser>
  requireLogoutUser: () => Promise<AuthenticatedUser>
  getSessionEntryRedirect: () => Promise<"/" | "/admin" | "/change-pin" | null>
  requireAdmin: () => Promise<AuthenticatedUser>
}

export function createAuthorizer(dependencies: AuthorizationDependencies): Authorizer {
  async function requireUserForPurpose(
    purpose: AuthorizationPurpose,
  ): Promise<AuthenticatedUser> {
    const session = await dependencies.getSession()

    const sessionVersion = session.sessionVersion

    if (!session.userId || typeof sessionVersion !== "number") {
      throw new ApiError(401, "UNAUTHORIZED", "Unauthorized")
    }

    const user = await dependencies.findUser(session.userId)

    if (!user) {
      throw new ApiError(401, "UNAUTHORIZED", "Unauthorized")
    }

    if (!user.isActive) {
      throw new ApiError(403, "ACCOUNT_INACTIVE", "Account is inactive")
    }

    if (!isSessionValid({ sessionVersion }, user)) {
      throw new ApiError(401, "UNAUTHORIZED", "Unauthorized")
    }

    if (user.mustChangePin && !forcedPinChangePurposes.has(purpose)) {
      throw new ApiError(403, "PIN_CHANGE_REQUIRED", "PIN change required")
    }

    return user
  }

  async function requireUser(): Promise<AuthenticatedUser> {
    return requireUserForPurpose("default")
  }

  async function requireIdentityUser(): Promise<AuthenticatedUser> {
    return requireUserForPurpose("identity")
  }

  async function requirePinChangeUser(): Promise<AuthenticatedUser> {
    return requireUserForPurpose("pin-change")
  }

  async function requireLogoutUser(): Promise<AuthenticatedUser> {
    return requireUserForPurpose("logout")
  }

  async function getSessionEntryRedirect(): Promise<
    "/" | "/admin" | "/change-pin" | null
  > {
    try {
      const user = await requireUserForPurpose("session-entry")
      return getSessionEntryPath(user)
    } catch (error) {
      if (error instanceof ApiError) return null
      throw error
    }
  }

  async function requireAdmin(): Promise<AuthenticatedUser> {
    const user = await requireUser()

    if (user.role !== UserRole.ADMIN) {
      throw new ApiError(403, "FORBIDDEN", "Forbidden")
    }

    return user
  }

  return {
    requireUser,
    requireIdentityUser,
    requirePinChangeUser,
    requireLogoutUser,
    getSessionEntryRedirect,
    requireAdmin,
  }
}

const authorizer = createAuthorizer({
  getSession,
  findUser: async (id: string): Promise<AuthenticatedUser | null> => {
    return prisma.user.findUnique({
      where: { id },
      select: authenticatedUserSelect,
    })
  },
})

export const {
  requireUser,
  requireIdentityUser,
  requirePinChangeUser,
  requireLogoutUser,
  getSessionEntryRedirect,
  requireAdmin,
} = authorizer
