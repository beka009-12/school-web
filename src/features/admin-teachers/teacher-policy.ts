import { randomInt } from "node:crypto"
import { UserRole } from "@/src/generated/prisma/client"
import { ApiError } from "@/src/lib/api-error"

type AuditPrimitive = string | number | boolean | null
export type SafeAuditMetadata = Record<string, AuditPrimitive>

export function generateTemporaryPin(random: () => number = () => randomInt(0, 10_000)): string {
  return random().toString().padStart(4, "0")
}

export function assertTeacherTarget(role: UserRole): void {
  if (role !== UserRole.TEACHER) {
    throw new ApiError(404, "TEACHER_NOT_FOUND", "Teacher not found")
  }
}

export function sanitizeAuditMetadata(metadata: Record<string, unknown>): SafeAuditMetadata {
  const safeMetadata: SafeAuditMetadata = {}

  for (const [key, value] of Object.entries(metadata)) {
    if (/pin|hash/i.test(key)) continue
    if (
      value === null ||
      typeof value === "string" ||
      typeof value === "number" ||
      typeof value === "boolean"
    ) {
      safeMetadata[key] = value
    }
  }

  return safeMetadata
}
