import { NextResponse } from "next/server"
import { z } from "zod"
import { prisma } from "@/src/lib/prisma"
import { getSession } from "@/src/lib/session"

const schema = z.object({
  phone: z.string().min(10).max(20),
  firstName: z.string().min(1).max(50).trim(),
  lastName: z.string().min(1).max(50).trim(),
})

export async function POST(request: Request) {
  try {
    const body = await request.json()
    const data = schema.parse(body)

    const existing = await prisma.user.findUnique({ where: { phone: data.phone } })
    if (existing) {
      return NextResponse.json({ error: "Phone already registered" }, { status: 409 })
    }

    const user = await prisma.user.create({ data })
    const session = await getSession()
    session.userId = user.id
    session.role = user.role
    await session.save()

    return NextResponse.json(
      { id: user.id, firstName: user.firstName, lastName: user.lastName, role: user.role },
      { status: 201 }
    )
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: error.errors }, { status: 400 })
    }
    console.error("[POST /api/register]", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
