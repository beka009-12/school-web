interface SessionVersionData {
  sessionVersion: number;
}

interface UserSessionState extends SessionVersionData {
  isActive: boolean;
}

interface PinChangeState {
  mustChangePin: boolean;
}

export function isSessionValid(
  session: SessionVersionData,
  user: UserSessionState,
): boolean {
  return user.isActive && session.sessionVersion === user.sessionVersion;
}

export function canAccessApp(
  user: PinChangeState,
  allowPinChangeRequired = false,
): boolean {
  return !user.mustChangePin || allowPinChangeRequired;
}
