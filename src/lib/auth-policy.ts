import { UserRole } from "@/src/generated/prisma/client"

interface VersionedSession {
  sessionVersion: number
}

interface SessionUser {
  isActive: boolean
  sessionVersion: number
}

interface SessionEntryUser {
  mustChangePin: boolean
  role: UserRole
}

export function isSessionValid(session: VersionedSession, user: SessionUser): boolean {
  return user.isActive && session.sessionVersion === user.sessionVersion
}

export function getRoleHomePath(role: UserRole): "/" | "/admin" {
  return role === UserRole.ADMIN ? "/admin" : "/"
}

export function getSessionEntryPath(user: SessionEntryUser): "/" | "/admin" | "/change-pin" {
  if (user.mustChangePin) return "/change-pin"
  return getRoleHomePath(user.role)
}
