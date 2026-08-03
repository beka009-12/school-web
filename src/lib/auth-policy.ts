interface VersionedSession {
  sessionVersion: number
}

interface SessionUser {
  isActive: boolean
  sessionVersion: number
}

interface PinChangeUser {
  mustChangePin: boolean
}

const PIN_CHANGE_ALLOWED_PATHS = new Set([
  "/api/logout",
  "/api/profile",
  "/api/profile/pin",
])

export function isSessionValid(session: VersionedSession, user: SessionUser): boolean {
  return user.isActive && session.sessionVersion === user.sessionVersion
}

export function canAccessApp(user: PinChangeUser, pathname: string): boolean {
  return !user.mustChangePin || PIN_CHANGE_ALLOWED_PATHS.has(pathname)
}
