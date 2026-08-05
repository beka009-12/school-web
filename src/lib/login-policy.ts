export const MAX_LOGIN_ATTEMPTS = 5
export const LOCKOUT_MS = 15 * 60 * 1000

export interface LoginFailureState {
  failedLoginAttempts: number
  lockedUntil: Date | null
}

export function isLocked(lockedUntil: Date | null, now: Date): boolean {
  return lockedUntil !== null && lockedUntil > now
}

export function getEffectiveFailureState(
  state: LoginFailureState,
  now: Date,
): LoginFailureState {
  if (state.lockedUntil !== null && !isLocked(state.lockedUntil, now)) {
    return resetFailureState()
  }

  return state
}

export function nextFailureState(
  attempts: number,
  now: Date,
): LoginFailureState {
  const failedLoginAttempts = attempts + 1

  return {
    failedLoginAttempts,
    lockedUntil:
      failedLoginAttempts >= MAX_LOGIN_ATTEMPTS
        ? new Date(now.getTime() + LOCKOUT_MS)
        : null,
  }
}

export function resetFailureState(): LoginFailureState {
  return {
    failedLoginAttempts: 0,
    lockedUntil: null,
  }
}
