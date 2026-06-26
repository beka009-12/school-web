import { NextResponse } from "next/server"
import { prisma } from "@/src/lib/prisma"
import { getSession } from "@/src/lib/session"
import { getTodayRange } from "@/src/lib/date-helpers"

export async function GET() {
  try {
    const session = await getSession()
    if (!session.userId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const { date } = getTodayRange()

    const record = await prisma.attendance.findUnique({
      where: {
        userId_date: {
          userId: session.userId,
          date,
        },
      },
    })

    return NextResponse.json({ record })
  } catch (error) {
    console.error("[GET /api/attendance/today]", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
