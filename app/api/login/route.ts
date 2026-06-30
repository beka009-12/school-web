import { NextResponse } from "next/server"
import { z } from "zod"
import bcrypt from "bcryptjs"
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

    // Admin path — credentials from env, role always "admin"
    if (
      phone === process.env.ADMIN_PHONE &&
      pin   === process.env.ADMIN_PIN
    ) {
      const admin = await prisma.user.upsert({
        where:  { phone },
        update: { role: "admin" },
        create: { phone, firstName: "Admin", lastName: "School", role: "admin" },
      })
      const session = await getSession()
      session.userId = admin.id
      session.role   = "admin"
      await session.save()
      return NextResponse.json({ role: "admin" })
    }

    // Teacher path — verify bcrypt PIN
    const user = await prisma.user.findUnique({ where: { phone } })
    if (!user) {
      return NextResponse.json({ error: "User not found" }, { status: 404 })
    }

    if (!user.pin) {
      return NextResponse.json({ error: "PIN not set" }, { status: 401 })
    }

    const pinOk = await bcrypt.compare(pin, user.pin)
    if (!pinOk) {
      return NextResponse.json({ error: "Invalid PIN" }, { status: 401 })
    }

    const session = await getSession()
    session.userId = user.id
    session.role   = user.role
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
