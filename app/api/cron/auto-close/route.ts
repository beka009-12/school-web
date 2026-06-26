import { NextResponse } from "next/server"
import { prisma } from "@/src/lib/prisma"
import { getTodayRange } from "@/src/lib/date-helpers"

export async function POST(request: Request) {
  const authHeader = request.headers.get("Authorization")
  if (authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  try {
    const { date } = getTodayRange()

    const result = await prisma.attendance.updateMany({
      where: {
        date,
        status: "open",
        checkInAt: { not: null },
        checkOutAt: null,
      },
      data: {
        status: "no_checkout",
      },
    })

    return NextResponse.json({ closed: result.count })
  } catch (error) {
    console.error("[POST /api/cron/auto-close]", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
