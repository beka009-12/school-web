import { NextResponse } from "next/server"
import { prisma } from "@/src/lib/prisma"
import { getSession } from "@/src/lib/session"

export async function GET() {
  const session = await getSession()
  if (!session.userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }
  const user = await prisma.user.findUnique({
    where: { id: session.userId },
    select: { firstName: true, lastName: true, role: true },
  })
  if (!user) {
    return NextResponse.json({ error: "Not found" }, { status: 404 })
  }
  return NextResponse.json({ user })
}
