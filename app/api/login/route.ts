import { NextResponse } from "next/server"
import { z } from "zod"
import { prisma } from "@/src/lib/prisma"
import { getSession } from "@/src/lib/session"

const schema = z.object({
  phone: z.string().min(10).max(20),
})

export async function POST(request: Request) {
  try {
    const body = await request.json()
    const data = schema.parse(body)

    const user = await prisma.user.findUnique({ where: { phone: data.phone } })
    if (!user) {
      return NextResponse.json({ error: "User not found" }, { status: 404 })
    }

    const session = await getSession()
    session.userId = user.id
    session.role = user.role
    await session.save()

    return NextResponse.json({
      id: user.id,
      firstName: user.firstName,
      lastName: user.lastName,
      role: user.role,
    })
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: error.errors }, { status: 400 })
    }
    console.error("[POST /api/login]", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
