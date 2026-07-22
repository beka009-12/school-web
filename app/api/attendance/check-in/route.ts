import { NextResponse } from "next/server"
import { z } from "zod"
import { prisma } from "@/src/lib/prisma"
import { getSession } from "@/src/lib/session"
import { getTodayRange } from "@/src/lib/date-helpers"
import { getTodayInfo } from "@/src/lib/work-calendar"
import { getSchoolGeo, evaluateGeo, type GeoReading } from "@/src/lib/geo"

const geoSchema = z
  .object({
    lat: z.number().min(-90).max(90),
    lng: z.number().min(-180).max(180),
    accuracy: z.number().min(0).optional(),
  })
  .partial()
  .nullable()

interface GeoFields {
  geoLat?: number
  geoLng?: number
  geoAccuracyM?: number | null
  geoDistanceM?: number
  geoStatus?: string
}

export async function POST(request: Request) {
  try {
    const session = await getSession()
    if (!session.userId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    if (!getTodayInfo().isWorkingDay) {
      return NextResponse.json({ error: "Day off — check-in disabled" }, { status: 403 })
    }

    const raw = await request.json().catch(() => null)
    const geo = geoSchema.parse(raw)

    // Гео — жёсткая проверка: вне радиуса или без координат отметка блокируется.
    // Источник правды — сервер; при отсутствии конфигурации школы проверка отключена.
    const school = getSchoolGeo()
    const geoFields: GeoFields = {}
    if (!school) {
      console.warn("[check-in] SCHOOL_LAT/LNG not configured — geo enforcement disabled")
    } else {
      const userGeo: GeoReading | null =
        geo?.lat != null && geo?.lng != null
          ? { lat: geo.lat, lng: geo.lng, accuracy: geo.accuracy ?? null }
          : null

      const { status, distanceM } = evaluateGeo(userGeo, school)

      if (status === "no_geo") {
        return NextResponse.json({ error: "geo_no_geo" }, { status: 403 })
      }
      if (status === "far") {
        return NextResponse.json({ error: "geo_far" }, { status: 403 })
      }

      if (userGeo) {
        geoFields.geoLat = userGeo.lat
        geoFields.geoLng = userGeo.lng
        geoFields.geoAccuracyM = userGeo.accuracy != null ? Math.round(userGeo.accuracy) : null
        geoFields.geoDistanceM = distanceM ?? undefined
        geoFields.geoStatus = "ok"
      }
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
        ...geoFields,
      },
    })

    return NextResponse.json({ record }, { status: 201 })
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: error.issues }, { status: 400 })
    }
    console.error("[POST /api/attendance/check-in]", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
