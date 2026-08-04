import { NextResponse } from "next/server"
import { errorResponse } from "@/src/lib/api-error"
import { requireIdentityUser } from "@/src/lib/auth"

export async function GET() {
  try {
    const user = await requireIdentityUser()

    return NextResponse.json({
      user: {
        firstName: user.firstName,
        lastName: user.lastName,
        role: user.role,
      },
    })
  } catch (error) {
    return errorResponse(error)
  }
}
