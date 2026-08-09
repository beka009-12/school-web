import { timingSafeEqual } from "node:crypto"
import { NextResponse } from "next/server"

const MINIMUM_CRON_SECRET_LENGTH = 24

export interface AutoCloseDependencies {
  getSecret: () => string | undefined
  closeOpenAttendance: () => Promise<number>
}

function hasValidBearerToken(authorization: string | null, secret: string): boolean {
  if (!authorization?.startsWith("Bearer ")) return false

  const supplied = Buffer.from(authorization.slice("Bearer ".length))
  const expected = Buffer.from(secret)

  return supplied.length === expected.length && timingSafeEqual(supplied, expected)
}

export function createAutoCloseHandler(dependencies: AutoCloseDependencies) {
  return async function autoClose(request: Request): Promise<NextResponse> {
    const secret = dependencies.getSecret()?.trim()

    if (
      !secret ||
      secret.length < MINIMUM_CRON_SECRET_LENGTH ||
      !hasValidBearerToken(request.headers.get("Authorization"), secret)
    ) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    try {
      const closed = await dependencies.closeOpenAttendance()
      return NextResponse.json({ closed })
    } catch (error) {
      console.error("[GET /api/cron/auto-close]", error)
      return NextResponse.json({ error: "Internal server error" }, { status: 500 })
    }
  }
}
