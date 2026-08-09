export const pinSchema = /^\d{4}$/;

export function validatePinChange(
  currentPin: string,
  newPin: string,
  confirmPin: string,
): void {
  if (!pinSchema.test(currentPin) || !pinSchema.test(newPin)) {
    throw new Error("INVALID_PIN");
  }

  if (newPin !== confirmPin) {
    throw new Error("PIN_CONFIRMATION_MISMATCH");
  }

  if (currentPin === newPin) {
    throw new Error("PIN_UNCHANGED");
  }
}

export function nextPinSessionVersion(sessionVersion: number): number {
  return sessionVersion + 1;
}
