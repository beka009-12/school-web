import { NextResponse } from "next/server"
import { prisma } from "@/src/lib/prisma"
import { getSession } from "@/src/lib/session"
import { getTodayRange } from "@/src/lib/date-helpers"

export async function POST() {
  try {
    const session = await getSession()
    if (!session.userId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const { date } = getTodayRange()
    const now = new Date()

    const existing = await prisma.attendance.findUnique({
      where: { userId_date: { userId: session.userId, date } },
    })

    if (existing) {
      return NextResponse.json({ error: "Already checked in today" }, { status: 409 })
    }

    const record = await prisma.attendance.create({
      data: {
        userId: session.userId,
        date,
        checkInAt: now,
        status: "open",
      },
    })

    return NextResponse.json({ record }, { status: 201 })
  } catch (error) {
    console.error("[POST /api/attendance/check-in]", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
