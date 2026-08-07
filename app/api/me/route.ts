import { NextResponse } from "next/server"
import { errorResponse } from "@/src/lib/api-error"
import { requireIdentityUser } from "@/src/lib/auth"
import { getProfile } from "@/src/features/profile/profile-service"

export async function GET() {
  try {
    const user = await requireIdentityUser()
    return NextResponse.json(await getProfile(user.id))
  } catch (error) {
    return errorResponse(error)
  }
}
