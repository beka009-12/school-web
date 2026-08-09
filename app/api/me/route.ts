import { NextResponse } from "next/server"
import { requireUser } from "@/src/lib/auth"
import { errorResponse } from "@/src/lib/api-error"
import { getProfile } from "@/src/features/profile/profile-service"

export async function GET() {
  try {
    const user = await requireUser({ allowPinChangeRequired: true })
    return NextResponse.json(await getProfile(user.id))
  } catch (error) {
    return errorResponse(error)
  }
}
