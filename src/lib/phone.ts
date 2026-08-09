const KYRGYZ_PHONE_PATTERN = /^\+996\d{9}$/;

export function normalizePhone(phone: string): string {
  const normalizedPhone = phone.replace(/[\s-]/g, "");

  if (!KYRGYZ_PHONE_PATTERN.test(normalizedPhone)) {
    throw new Error("INVALID_PHONE");
  }

  return normalizedPhone;
}
