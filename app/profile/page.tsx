import { redirect } from "next/navigation"
import { ApiError } from "@/src/lib/api-error"
import { requireIdentityUser } from "@/src/lib/auth"
import { toProfileResponse } from "@/src/features/profile/profile-service"
import type { ProfileResponse } from "@/src/features/profile/profile-types"
import { ProfileClient } from "./profile-client"

export default async function ProfilePage() {
  let profile: ProfileResponse

  try {
    const user = await requireIdentityUser()

    if (user.mustChangePin) redirect("/change-pin")
    profile = toProfileResponse(user)
  } catch (error) {
    if (error instanceof ApiError) redirect("/login")
    throw error
  }

  return <ProfileClient initialProfile={profile} />
}
