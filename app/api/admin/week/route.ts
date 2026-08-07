import { NextResponse } from "next/server"
import { startOfWeek, addDays } from "date-fns"
import { format } from "date-fns-tz"
import { z } from "zod"
import { UserRole } from "@/src/generated/prisma/client"
import { ApiError, errorResponse } from "@/src/lib/api-error"
import { requireAdmin } from "@/src/lib/auth"
import { prisma } from "@/src/lib/prisma"
import { SCHOOL_TZ } from "@/src/lib/date-helpers"

export async function GET(request: Request) {
  try {
    await requireAdmin()

    const { searchParams } = new URL(request.url)
    const offsetResult = z.coerce.number().int().min(-52).max(0).safeParse(
      searchParams.get("offset") ?? "0",
    )
    if (!offsetResult.success) {
      throw new ApiError(400, "VALIDATION_ERROR", "Invalid week offset")
    }
    const offset = offsetResult.data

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

    const rows = teachers.map((teacher) => {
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
    return errorResponse(error)
  }
}
