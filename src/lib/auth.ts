import { UserRole } from "@/src/generated/prisma/client"
import { ApiError } from "@/src/lib/api-error"
import { isSessionValid } from "@/src/lib/auth-policy"
import { prisma } from "@/src/lib/prisma"
import { getSession } from "@/src/lib/session"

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

export interface RequireUserOptions {
  allowPinChangeRequired?: boolean
}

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

export async function requireUser(
  options: RequireUserOptions = {},
): Promise<AuthenticatedUser> {
  const session = await getSession()

  if (!session.userId || typeof session.sessionVersion !== "number") {
    throw new ApiError(401, "UNAUTHORIZED", "Unauthorized")
  }

  const user = await prisma.user.findUnique({
    where: { id: session.userId },
    select: authenticatedUserSelect,
  })

  if (!user) {
    throw new ApiError(401, "UNAUTHORIZED", "Unauthorized")
  }

  if (!user.isActive) {
    throw new ApiError(403, "ACCOUNT_INACTIVE", "Account is inactive")
  }

  if (!isSessionValid(session, user)) {
    throw new ApiError(401, "UNAUTHORIZED", "Unauthorized")
  }

  if (user.mustChangePin && !options.allowPinChangeRequired) {
    throw new ApiError(403, "PIN_CHANGE_REQUIRED", "PIN change required")
  }

  return user
}

export async function requireAdmin(): Promise<AuthenticatedUser> {
  const user = await requireUser()

  if (user.role !== UserRole.ADMIN) {
    throw new ApiError(403, "FORBIDDEN", "Forbidden")
  }

  return user
}
