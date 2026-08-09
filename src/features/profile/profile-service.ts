import { ApiError } from "@/src/lib/api-error"
import { prisma } from "@/src/lib/prisma"
import type { ProfileResponse, ProfileSource } from "./profile-types"

const profileSelect = {
  id: true,
  phone: true,
  firstName: true,
  lastName: true,
  role: true,
  isActive: true,
  mustChangePin: true,
} as const

export function toProfileResponse(source: ProfileSource): ProfileResponse {
  const role = String(source.role).toLowerCase()

  return {
    user: {
      id: source.id,
      phone: source.phone,
      firstName: source.firstName,
      lastName: source.lastName,
      role: role === "admin" ? "admin" : "teacher",
      isActive: source.isActive,
      mustChangePin: source.mustChangePin,
    },
  }
}

export async function getProfile(userId: string): Promise<ProfileResponse> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: profileSelect,
  })

  if (!user) {
    throw new ApiError(404, "PROFILE_NOT_FOUND", "Profile not found")
  }

  return toProfileResponse(user)
}
