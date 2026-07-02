import { NextResponse } from "next/server"
import { subDays, startOfWeek, addDays } from "date-fns"
import { format } from "date-fns-tz"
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

    const todayStr = format(new Date(), "yyyy-MM-dd", { timeZone: SCHOOL_TZ })
    const now = new Date(`${todayStr}T00:00:00.000Z`)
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
      date: format(r.date, "yyyy-MM-dd", { timeZone: "UTC" }),
      status: r.status,
      workedMinutes: r.workedMinutes,
    }))

    // Weekly chart: current week Mon–Sun
    const weekDays = Array.from({ length: 7 }, (_, i) => {
      const day = addDays(weekStart, i)
      return format(day, "yyyy-MM-dd", { timeZone: "UTC" })
    })

    const weekChart = weekDays.map((day) => {
      const rec = records.find((r) => format(r.date, "yyyy-MM-dd", { timeZone: "UTC" }) === day)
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
        const h = parseInt(format(r.checkInAt!, "HH", { timeZone: SCHOOL_TZ }))
        const m = parseInt(format(r.checkInAt!, "mm", { timeZone: SCHOOL_TZ }))
        return h * 60 + m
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
