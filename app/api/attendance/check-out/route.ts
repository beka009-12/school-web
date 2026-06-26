import { NextResponse } from "next/server"
import { differenceInMinutes } from "date-fns"
import { prisma } from "@/src/lib/prisma"
import { getSession } from "@/src/lib/session"
import { getTodayRange } from "@/src/lib/date-helpers"

const MIN_WORK_MINUTES = 360 // 6 hours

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

    if (!existing || !existing.checkInAt) {
      return NextResponse.json({ error: "No check-in found for today" }, { status: 404 })
    }

    if (existing.checkOutAt) {
      return NextResponse.json({ error: "Already checked out today" }, { status: 409 })
    }

    const workedMinutes = differenceInMinutes(now, existing.checkInAt)
    const status = workedMinutes < MIN_WORK_MINUTES ? "short" : "ok"

    const record = await prisma.attendance.update({
      where: { userId_date: { userId: session.userId, date } },
      data: { checkOutAt: now, workedMinutes, status },
    })

    return NextResponse.json({ record })
  } catch (error) {
    console.error("[POST /api/attendance/check-out]", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
