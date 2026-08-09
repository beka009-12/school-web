import { NextResponse } from "next/server"
import { z } from "zod"
import { UserRole } from "@/src/generated/prisma/client"
import { ApiError, errorResponse } from "@/src/lib/api-error"
import { authenticateLogin } from "@/src/lib/login-service"
import { assertSameOrigin } from "@/src/lib/origin"
import { normalizePhone } from "@/src/lib/phone"
import { issueSession } from "@/src/lib/session"

const schema = z.object({
  phone: z.string().min(1).max(20),
  pin: z.string().length(4).regex(/^\d{4}$/),
})

interface LoginInput {
  phone: string
  pin: string
}

async function parseLoginInput(request: Request): Promise<LoginInput> {
  const body = await request.json().catch(() => {
    throw new ApiError(400, "VALIDATION_ERROR", "Invalid login request")
  })
  const parsed = schema.safeParse(body)

  if (!parsed.success) {
    throw new ApiError(400, "VALIDATION_ERROR", "Invalid login request")
  }

  try {
    return {
      phone: normalizePhone(parsed.data.phone),
      pin: parsed.data.pin,
    }
  } catch {
    throw new ApiError(400, "VALIDATION_ERROR", "Invalid login request")
  }
}

export async function POST(request: Request) {
  try {
    assertSameOrigin(request)
    const { phone, pin } = await parseLoginInput(request)
    const attempt = await authenticateLogin({ phone, pin })

    if (attempt.kind === "invalid") {
      throw new ApiError(401, "INVALID_CREDENTIALS", "Invalid credentials")
    }

    if (attempt.kind === "locked") {
      throw new ApiError(423, "ACCOUNT_LOCKED", "Account is temporarily locked")
    }

    await issueSession({
      userId: attempt.user.id,
      sessionVersion: attempt.user.sessionVersion,
    })

    return NextResponse.json({
      role: attempt.user.role === UserRole.ADMIN ? "admin" : "teacher",
      mustChangePin: attempt.user.mustChangePin,
    })
  } catch (error) {
    return errorResponse(error)
  }
}
