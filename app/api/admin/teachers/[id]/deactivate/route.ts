import { NextResponse } from "next/server"
import { errorResponse } from "@/src/lib/api-error"
import { requireAdmin } from "@/src/lib/auth"
import { assertSameOrigin } from "@/src/lib/origin"
import { setTeacherActive } from "@/src/features/admin-teachers/teacher-service"

interface TeacherRouteContext {
  params: Promise<{ id: string }>
}

export async function POST(request: Request, context: TeacherRouteContext) {
  try {
    assertSameOrigin(request)
    const actor = await requireAdmin()
    const { id } = await context.params
    return NextResponse.json({ teacher: await setTeacherActive(actor.id, id, false) })
  } catch (error) {
    return errorResponse(error)
  }
}
