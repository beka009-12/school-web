import { randomInt } from "node:crypto";

export function generateTemporaryPin(): string { return randomInt(0, 10_000).toString().padStart(4, "0"); }
export function sanitizeAuditMetadata(metadata: Record<string, unknown>): Record<string, unknown> {
  return Object.fromEntries(Object.entries(metadata).filter(([key]) => key !== "pin" && key !== "pinHash" && key !== "temporaryPin"));
}
