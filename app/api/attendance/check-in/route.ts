import { NextResponse } from "next/server"
import { z } from "zod"
import { Prisma } from "@/src/generated/prisma/client"
import { prisma } from "@/src/lib/prisma"
import { requireUser } from "@/src/lib/auth"
import { errorResponse } from "@/src/lib/api-error"
import { getTodayRange } from "@/src/lib/date-helpers"
import { getTodayInfo } from "@/src/lib/work-calendar"
import { evaluateGeo, geoReadingSchema, getSchoolGeo, type GeoReading } from "@/src/lib/geo"

interface GeoFields {
  geoLat?: number
  geoLng?: number
  geoAccuracyM?: number | null
  geoDistanceM?: number
  geoStatus?: string
}

export function checkInConflictResponse(error: unknown): NextResponse | null {
  if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
    return NextResponse.json({ error: "ALREADY_CHECKED_IN" }, { status: 409 })
  }

  return null
}

export async function POST(request: Request) {
  try {
    const user = await requireUser()

    if (!getTodayInfo().isWorkingDay) {
      return NextResponse.json({ error: "Day off — check-in disabled" }, { status: 403 })
    }

    const raw = await request.json().catch(() => null)
    const geo = geoReadingSchema.parse(raw)

    // Гео — жёсткая проверка: вне радиуса или без координат отметка блокируется.
    // В production конфигурация обязательна и валидируется при запуске приложения.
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

    try {
      const record = await prisma.attendance.create({
        data: {
          userId: user.id,
          date,
          checkInAt: now,
          status: "open",
          ...geoFields,
        },
      })

      return NextResponse.json({ record }, { status: 201 })
    } catch (error) {
      const conflictResponse = checkInConflictResponse(error)

      if (conflictResponse) return conflictResponse

      throw error
    }
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: error.issues }, { status: 400 })
    }
    return errorResponse(error)
  }
}
