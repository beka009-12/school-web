import { NextResponse } from "next/server"
import { z } from "zod"
import bcrypt from "bcryptjs"
import { UserRole } from "@/src/generated/prisma/client"
import { ApiError, errorResponse } from "@/src/lib/api-error"
import {
  isLocked,
  nextFailureState,
  resetFailureState,
} from "@/src/lib/login-policy"
import { assertSameOrigin } from "@/src/lib/origin"
import { normalizePhone } from "@/src/lib/phone"
import { prisma } from "@/src/lib/prisma"
import { issueSession } from "@/src/lib/session"

const schema = z.object({
  phone: z.string().min(1).max(20),
  pin: z.string().length(4).regex(/^\d{4}$/),
})

const dummyPinHash = "$2a$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy"

interface LoginInput {
  phone: string
  pin: string
}

interface SuccessfulLogin {
  id: string
  role: UserRole
  mustChangePin: boolean
  sessionVersion: number
}

type LoginAttempt =
  | { kind: "invalid" }
  | { kind: "locked" }
  | { kind: "success"; user: SuccessfulLogin }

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
    const attempt = await prisma.$transaction(async (transaction): Promise<LoginAttempt> => {
      const user = await transaction.user.findUnique({
        where: { phone },
        select: {
          id: true,
          pin: true,
          role: true,
          isActive: true,
          mustChangePin: true,
          sessionVersion: true,
          failedLoginAttempts: true,
          lockedUntil: true,
        },
      })
      const isPinValid = await bcrypt.compare(pin, user?.pin ?? dummyPinHash)

      if (!user || !user.pin || !isPinValid) {
        if (user) {
          await transaction.user.update({
            where: { id: user.id },
            data: nextFailureState(user.failedLoginAttempts, new Date()),
          })
        }

        return { kind: "invalid" }
      }

      if (!user.isActive) return { kind: "invalid" }

      if (isLocked(user.lockedUntil, new Date())) return { kind: "locked" }

      const updatedUser = await transaction.user.update({
        where: { id: user.id },
        data: resetFailureState(),
        select: {
          id: true,
          role: true,
          mustChangePin: true,
          sessionVersion: true,
        },
      })

      return { kind: "success", user: updatedUser }
    })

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
