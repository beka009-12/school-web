import { NextResponse } from "next/server"
import { prisma } from "@/src/lib/prisma"

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url)
  const phone = searchParams.get("phone")

  if (!phone || phone.length < 10) {
    return NextResponse.json({ error: "Invalid phone" }, { status: 400 })
  }

  const existing = await prisma.user.findUnique({
    where: { phone },
    select: { id: true },
  })

  if (existing) {
    return NextResponse.json({ error: "Phone already registered" }, { status: 409 })
  }

  return NextResponse.json({ available: true })
}
