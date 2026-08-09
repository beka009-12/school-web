const KYRGYZ_PHONE_PATTERN = /^\+996\d{9}$/

function stripPhoneFormatting(phone: string): string {
  return phone.replace(/[\s-]/g, "")
}

export function normalizePhone(phone: string): string {
  const normalizedPhone = stripPhoneFormatting(phone)

  if (!KYRGYZ_PHONE_PATTERN.test(normalizedPhone)) {
    throw new Error("INVALID_PHONE")
  }

  return normalizedPhone
}

export function isPhoneComplete(phone: string): boolean {
  return KYRGYZ_PHONE_PATTERN.test(stripPhoneFormatting(phone))
}
