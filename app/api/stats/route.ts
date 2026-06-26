import { NextResponse } from "next/server"
import { subDays, startOfWeek, addDays, format } from "date-fns"
import { toZonedTime } from "date-fns-tz"
import { prisma } from "@/src/lib/prisma"
import { getSession } from "@/src/lib/session"
import { SCHOOL_TZ } from "@/src/lib/date-helpers"

interface AttendanceRecord {
  date: Date
  checkInAt: Date | null
  checkOutAt: Date | null
  workedMinutes: number | null
  status: string
}

export async function GET() {
  try {
    const session = await getSession()
    if (!session.userId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const now = toZonedTime(new Date(), SCHOOL_TZ)
    const thirtyDaysAgo = subDays(now, 30)
    const weekStart = startOfWeek(now, { weekStartsOn: 1 })

    const records: AttendanceRecord[] = await prisma.attendance.findMany({
      where: {
        userId: session.userId,
        date: { gte: thirtyDaysAgo },
      },
      orderBy: { date: "asc" },
    })

    // Calendar: last 30 days with status
    const calendar = records.map((r) => ({
      date: format(r.date, "yyyy-MM-dd"),
      status: r.status,
      workedMinutes: r.workedMinutes,
    }))

    // Weekly chart: current week Mon–Sun
    const weekDays = Array.from({ length: 7 }, (_, i) => {
      const day = addDays(weekStart, i)
      return format(day, "yyyy-MM-dd")
    })

    const weekChart = weekDays.map((day) => {
      const rec = records.find((r) => format(r.date, "yyyy-MM-dd") === day)
      return {
        day,
        minutes: rec?.workedMinutes ?? 0,
      }
    })

    // Summary stats
    const presentDays = records.filter((r) => r.checkInAt).length
    const totalMinutes = records.reduce((sum, r) => sum + (r.workedMinutes ?? 0), 0)
    const shortDays = records.filter((r) => r.status === "short").length

    const checkInTimes = records
      .filter((r) => r.checkInAt)
      .map((r) => {
        const d = toZonedTime(r.checkInAt!, SCHOOL_TZ)
        return d.getHours() * 60 + d.getMinutes()
      })

    const avgArrivalMinutes =
      checkInTimes.length > 0
        ? Math.round(checkInTimes.reduce((a, b) => a + b, 0) / checkInTimes.length)
        : null

    const streak = calculateStreak(records)

    return NextResponse.json({
      calendar,
      weekChart,
      stats: {
        presentDays,
        totalMinutes,
        shortDays,
        avgArrivalMinutes,
        streak,
      },
    })
  } catch (error) {
    console.error("[GET /api/stats]", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}

function calculateStreak(
  records: { date: Date; checkInAt: Date | null }[]
): number {
  const sorted = [...records]
    .filter((r) => r.checkInAt)
    .sort((a, b) => b.date.getTime() - a.date.getTime())

  if (sorted.length === 0) return 0

  let streak = 1
  for (let i = 1; i < sorted.length; i++) {
    const diff =
      (sorted[i - 1].date.getTime() - sorted[i].date.getTime()) /
      (1000 * 60 * 60 * 24)
    if (diff === 1) {
      streak++
    } else {
      break
    }
  }
  return streak
}
