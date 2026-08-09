import { NextResponse } from "next/server"
import { prisma } from "@/src/lib/prisma"
import { requireUser } from "@/src/lib/auth"
import { errorResponse } from "@/src/lib/api-error"
import { getTodayRange } from "@/src/lib/date-helpers"
import { getTodayInfo } from "@/src/lib/work-calendar"

export async function GET() {
  try {
    const user = await requireUser()

    const { date } = getTodayRange()

    const record = await prisma.attendance.findUnique({
      where: {
        userId_date: {
          userId: user.id,
          date,
        },
      },
    })

    const { isWorkingDay, holidayName } = getTodayInfo()
    return NextResponse.json({ record, isWorkingDay, holidayName })
  } catch (error) {
    console.error("[GET /api/attendance/today]", error)
    return errorResponse(error)
  }
}
