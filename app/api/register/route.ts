import { NextResponse } from "next/server"
import { z } from "zod"
import bcrypt from "bcryptjs"
import { prisma } from "@/src/lib/prisma"
import { getSession } from "@/src/lib/session"

const schema = z.object({
  phone:     z.string().min(10).max(20),
  firstName: z.string().min(1).max(50).trim(),
  lastName:  z.string().min(1).max(50).trim(),
  pin:       z.string().length(4).regex(/^\d{4}$/, "PIN must be 4 digits"),
})

export async function POST(request: Request) {
  try {
    const body = await request.json()
    const data = schema.parse(body)

    const existing = await prisma.user.findUnique({ where: { phone: data.phone } })
    if (existing) {
      return NextResponse.json({ error: "Phone already registered" }, { status: 409 })
    }

    const pinHash = await bcrypt.hash(data.pin, 10)

    const user = await prisma.user.create({
      data: {
        phone:     data.phone,
        firstName: data.firstName,
        lastName:  data.lastName,
        pin:       pinHash,
      },
    })

    const session = await getSession()
    session.userId = user.id
    session.sessionVersion = user.sessionVersion
    await session.save()

    return NextResponse.json(
      { id: user.id, firstName: user.firstName, lastName: user.lastName, role: user.role },
      { status: 201 },
    )
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: error.issues }, { status: 400 })
    }
    console.error("[POST /api/register]", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
