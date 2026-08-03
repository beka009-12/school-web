import { NextResponse } from "next/server"
import { z } from "zod"
import bcrypt from "bcryptjs"
import { UserRole } from "@/src/generated/prisma/client"
import { prisma } from "@/src/lib/prisma"
import { getSession } from "@/src/lib/session"

const schema = z.object({
  phone: z.string().min(10).max(20),
  pin:   z.string().length(4).regex(/^\d{4}$/),
})

export async function POST(request: Request) {
  try {
    const body = await request.json()
    const { phone, pin } = schema.parse(body)

    // Admin path — credentials from env, role always ADMIN
    if (
      phone === process.env.ADMIN_PHONE &&
      pin   === process.env.ADMIN_PIN
    ) {
      const admin = await prisma.user.upsert({
        where:  { phone },
        update: { role: UserRole.ADMIN },
        create: { phone, firstName: "Admin", lastName: "School", role: UserRole.ADMIN },
      })
      const session = await getSession()
      session.userId = admin.id
      session.sessionVersion = admin.sessionVersion
      await session.save()
      return NextResponse.json({ role: "admin" })
    }

    // Teacher path — verify bcrypt PIN
    const user = await prisma.user.findUnique({ where: { phone } })

    // Dummy hash run when user is missing to equalise bcrypt timing
    const dummyHash = "$2a$10$AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA"
    const pinOk = await bcrypt.compare(pin, user?.pin ?? dummyHash)

    if (!user || !user.pin || !pinOk) {
      return NextResponse.json({ error: "Invalid credentials" }, { status: 401 })
    }

    const session = await getSession()
    session.userId = user.id
    session.sessionVersion = user.sessionVersion
    await session.save()

    return NextResponse.json({ role: user.role })
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: error.issues }, { status: 400 })
    }
    console.error("[POST /api/login]", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
