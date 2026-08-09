import { NextResponse } from "next/server"
import { ApiError, errorResponse } from "@/src/lib/api-error"
import { requireAdmin } from "@/src/lib/auth"
import { assertSameOrigin } from "@/src/lib/origin"
import { teacherInputSchema, teacherListQuerySchema } from "@/src/features/admin-teachers/teacher-schemas"
import { createTeacher, listTeachers } from "@/src/features/admin-teachers/teacher-service"

function invalidRequest(): never {
  throw new ApiError(400, "VALIDATION_ERROR", "Invalid teacher request")
}

export async function GET(request: Request) {
  try {
    await requireAdmin()
    const searchParams = new URL(request.url).searchParams
    const parsed = teacherListQuerySchema.safeParse({
      query: searchParams.get("query") || undefined,
      status: searchParams.get("status") || undefined,
      cursor: searchParams.get("cursor") || undefined,
      limit: searchParams.get("limit") || undefined,
    })

    if (!parsed.success) invalidRequest()
    return NextResponse.json(await listTeachers(parsed.data))
  } catch (error) {
    return errorResponse(error)
  }
}

export async function POST(request: Request) {
  try {
    assertSameOrigin(request)
    const actor = await requireAdmin()
    const body: unknown = await request.json().catch(invalidRequest)
    const parsed = teacherInputSchema.safeParse(body)

    if (!parsed.success) invalidRequest()
    return NextResponse.json(await createTeacher(actor.id, parsed.data), { status: 201 })
  } catch (error) {
    return errorResponse(error)
  }
}
