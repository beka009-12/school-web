export const MAX_LOGIN_ATTEMPTS = 5;
export const LOCKOUT_MS = 15 * 60 * 1000;

interface FailureState {
  failedLoginAttempts: number;
  lockedUntil: Date | null;
}

export function isLocked(lockedUntil: Date | null, now = new Date()): boolean {
  return lockedUntil !== null && lockedUntil.getTime() > now.getTime();
}

export function nextFailureState(
  attempts: number,
  now = new Date(),
): FailureState {
  const failedLoginAttempts = attempts + 1;

  return {
    failedLoginAttempts,
    lockedUntil:
      failedLoginAttempts >= MAX_LOGIN_ATTEMPTS
        ? new Date(now.getTime() + LOCKOUT_MS)
        : null,
  };
}

export function successfulLoginState(): FailureState {
  return { failedLoginAttempts: 0, lockedUntil: null };
}
