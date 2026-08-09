import { NextResponse } from "next/server"
import { differenceInMinutes } from "date-fns"
import { prisma } from "@/src/lib/prisma"
import { requireUser } from "@/src/lib/auth"
import { errorResponse } from "@/src/lib/api-error"
import { assertSameOrigin } from "@/src/lib/origin"
import { getTodayRange } from "@/src/lib/date-helpers"

const MIN_WORK_MINUTES = 360 // 6 hours

export async function POST(request: Request) {
  try {
    assertSameOrigin(request)
    const user = await requireUser()

    const { date } = getTodayRange()
    const now = new Date()

    const existing = await prisma.attendance.findUnique({
      where: { userId_date: { userId: user.id, date } },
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
      where: { userId_date: { userId: user.id, date } },
      data: { checkOutAt: now, workedMinutes, status },
    })

    return NextResponse.json({ record })
  } catch (error) {
    console.error("[POST /api/attendance/check-out]", error)
    return errorResponse(error)
  }
}
