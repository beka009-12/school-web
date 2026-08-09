import { NextResponse } from "next/server"
import { z } from "zod"
import { Prisma } from "@/src/generated/prisma/client"
import { prisma } from "@/src/lib/prisma"
import { requireUser } from "@/src/lib/auth"
import { errorResponse } from "@/src/lib/api-error"
import { assertSameOrigin } from "@/src/lib/origin"
import { getTodayRange } from "@/src/lib/date-helpers"
import { getTodayInfo } from "@/src/lib/work-calendar"
import { getSchoolGeo, evaluateGeo, type GeoReading } from "@/src/lib/geo"

const geoSchema = z
  .object({
    lat: z.number().finite().min(-90).max(90),
    lng: z.number().finite().min(-180).max(180),
    accuracy: z.number().finite().min(0).optional(),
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
    assertSameOrigin(request)
    const user = await requireUser()

    if (!getTodayInfo().isWorkingDay) {
      return NextResponse.json({ error: "Day off — check-in disabled" }, { status: 403 })
    }

    const raw = await request.json().catch(() => null)
    const geo = geoSchema.parse(raw)

    const school = getSchoolGeo()
    const geoFields: GeoFields = {}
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

    const { date } = getTodayRange()
    const now = new Date()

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
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: error.issues }, { status: 400 })
    }
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return NextResponse.json(
        { error: { code: "ALREADY_CHECKED_IN", message: "Already checked in today" } },
        { status: 409 },
      )
    }
    console.error("[POST /api/attendance/check-in]", error)
    return errorResponse(error)
  }
}
