import { NextResponse } from "next/server"
import { ApiError, errorResponse } from "@/src/lib/api-error"
import { requireAdmin } from "@/src/lib/auth"
import { teacherAttendanceQuerySchema } from "@/src/features/admin-teachers/teacher-schemas"
import { getTeacherAttendance } from "@/src/features/admin-teachers/teacher-service"

interface TeacherRouteContext {
  params: Promise<{ id: string }>
}

export async function GET(request: Request, context: TeacherRouteContext) {
  try {
    await requireAdmin()
    const { id } = await context.params
    const searchParams = new URL(request.url).searchParams
    const parsed = teacherAttendanceQuerySchema.safeParse({
      from: searchParams.get("from"),
      to: searchParams.get("to"),
    })

    if (!parsed.success) {
      throw new ApiError(400, "VALIDATION_ERROR", "Invalid attendance range")
    }

    return NextResponse.json({ items: await getTeacherAttendance(id, parsed.data) })
  } catch (error) {
    return errorResponse(error)
  }
}
