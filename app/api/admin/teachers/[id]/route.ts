import { NextResponse } from "next/server"
import { ApiError, errorResponse } from "@/src/lib/api-error"
import { requireAdmin } from "@/src/lib/auth"
import { assertSameOrigin } from "@/src/lib/origin"
import { teacherUpdateSchema } from "@/src/features/admin-teachers/teacher-schemas"
import { getTeacherDetail, updateTeacher } from "@/src/features/admin-teachers/teacher-service"

interface TeacherRouteContext {
  params: Promise<{ id: string }>
}

function invalidRequest(): never {
  throw new ApiError(400, "VALIDATION_ERROR", "Invalid teacher request")
}

export async function GET(_request: Request, context: TeacherRouteContext) {
  try {
    await requireAdmin()
    const { id } = await context.params
    return NextResponse.json(await getTeacherDetail(id))
  } catch (error) {
    return errorResponse(error)
  }
}

export async function PATCH(request: Request, context: TeacherRouteContext) {
  try {
    assertSameOrigin(request)
    const actor = await requireAdmin()
    const { id } = await context.params
    const body: unknown = await request.json().catch(invalidRequest)
    const parsed = teacherUpdateSchema.safeParse(body)

    if (!parsed.success) invalidRequest()
    return NextResponse.json({ teacher: await updateTeacher(actor.id, id, parsed.data) })
  } catch (error) {
    return errorResponse(error)
  }
}
