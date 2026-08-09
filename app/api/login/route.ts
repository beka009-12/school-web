import { NextResponse } from "next/server"
import { z } from "zod"
import bcrypt from "bcryptjs"
import { prisma } from "@/src/lib/prisma"
import { getSession } from "@/src/lib/session"
import { normalizePhone } from "@/src/lib/phone"
import { isLocked, nextFailureState, successfulLoginState } from "@/src/lib/login-policy"
import { errorResponse } from "@/src/lib/api-error"

const schema = z.object({
  phone: z.string().min(10).max(20).transform(normalizePhone),
  pin:   z.string().length(4).regex(/^\d{4}$/),
})

export async function POST(request: Request) {
  try {
    const body = await request.json()
    const { phone, pin } = schema.parse(body)

    const user = await prisma.user.findUnique({ where: { phone } })
    const dummyHash = "$2a$10$AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA"
    const pinOk = await bcrypt.compare(pin, user?.pin ?? dummyHash)

    if (!user || !user.pin || !pinOk) {
      if (user) {
        const failureState = nextFailureState(user.failedLoginAttempts)
        await prisma.user.update({ where: { id: user.id }, data: failureState })
      }
      return NextResponse.json(
        { error: { code: "INVALID_CREDENTIALS", message: "Invalid credentials" } },
        { status: 401 },
      )
    }

    if (!user.isActive) {
      return NextResponse.json(
        { error: { code: "ACCOUNT_INACTIVE", message: "Account inactive" } },
        { status: 403 },
      )
    }

    if (isLocked(user.lockedUntil)) {
      return NextResponse.json(
        { error: { code: "ACCOUNT_LOCKED", message: "Account temporarily locked" } },
        { status: 423 },
      )
    }

    await prisma.user.update({
      where: { id: user.id },
      data: successfulLoginState(),
    })

    const session = await getSession()
    session.userId = user.id
    session.sessionVersion = user.sessionVersion
    await session.save()

    return NextResponse.json({
      role: user.role === "ADMIN" ? "admin" : "teacher",
      mustChangePin: user.mustChangePin,
    })
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: error.issues }, { status: 400 })
    }
    console.error("[POST /api/login]", error)
    return errorResponse(error)
  }
}
