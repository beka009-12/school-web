import { NextResponse } from "next/server"
import { startOfWeek, addDays } from "date-fns"
import { format } from "date-fns-tz"
import { UserRole } from "@/src/generated/prisma/enums"
import { prisma } from "@/src/lib/prisma"
import { getSession } from "@/src/lib/session"
import { SCHOOL_TZ } from "@/src/lib/date-helpers"

interface AttendanceRecord {
  date: Date
  workedMinutes: number | null
  checkInAt: Date | null
  checkOutAt: Date | null
  geoStatus: string | null
}

interface TeacherWithAttendance {
  id: string
  firstName: string
  lastName: string
  attendance: AttendanceRecord[]
}

export async function GET(request: Request) {
  try {
    const session = await getSession()
    if (!session.userId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    // Check role from DB — session may be stale after role change
    const caller = await prisma.user.findUnique({
      where: { id: session.userId },
      select: { role: true },
    })
    if (caller?.role !== UserRole.ADMIN) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    const { searchParams } = new URL(request.url)
    const offset = parseInt(searchParams.get("offset") ?? "0", 10)

    // Timezone-safe: get today string in Bishkek, build from UTC midnight
    const todayStr  = format(new Date(), "yyyy-MM-dd", { timeZone: SCHOOL_TZ })
    const today     = new Date(`${todayStr}T00:00:00.000Z`)
    const weekStart = addDays(startOfWeek(today, { weekStartsOn: 1 }), offset * 7)
    const weekDays  = Array.from({ length: 7 }, (_, i) => addDays(weekStart, i))

    const teachers = await prisma.user.findMany({
      where: { role: UserRole.TEACHER },
      include: {
        attendance: {
          where: {
            date: {
              gte: weekDays[0],
              lte: weekDays[6],
            },
          },
        },
      },
      orderBy: { lastName: "asc" },
    })

    const rows = teachers.map((teacher: TeacherWithAttendance) => {
      const days: Record<string, number | null> = {}
      const openDays: string[] = []
      const farDays: string[] = []
      const noGeoDays: string[] = []
      let totalMinutes = 0

      weekDays.forEach((day) => {
        const key = format(day, "yyyy-MM-dd", { timeZone: "UTC" })
        const rec = teacher.attendance.find(
          (a) => format(a.date, "yyyy-MM-dd", { timeZone: "UTC" }) === key
        )
        days[key] = rec?.workedMinutes ?? null
        totalMinutes += rec?.workedMinutes ?? 0
        if (rec?.checkInAt && !rec.checkOutAt) openDays.push(key)
        if (rec?.geoStatus === "far") farDays.push(key)
        if (rec?.geoStatus === "no_geo") noGeoDays.push(key)
      })

      return {
        id: teacher.id,
        name: `${teacher.lastName} ${teacher.firstName}`,
        days,
        openDays,
        farDays,
        noGeoDays,
        totalMinutes,
      }
    })

    return NextResponse.json({
      weekStart: format(weekDays[0], "yyyy-MM-dd", { timeZone: "UTC" }),
      weekEnd:   format(weekDays[6], "yyyy-MM-dd", { timeZone: "UTC" }),
      days:      weekDays.map((d) => format(d, "yyyy-MM-dd", { timeZone: "UTC" })),
      rows,
    })
  } catch (error) {
    console.error("[GET /api/admin/week]", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
