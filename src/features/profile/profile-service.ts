import { UserRole } from "@/src/generated/prisma/enums";
import { ApiError } from "@/src/lib/api-error";
import { prisma } from "@/src/lib/prisma";
import type { ProfileResponse } from "./profile-types";

interface ProfileSource {
  id: string;
  phone: string;
  firstName: string;
  lastName: string;
  role: UserRole;
  isActive: boolean;
  mustChangePin: boolean;
}

export function toProfileResponse(user: ProfileSource): ProfileResponse {
  return {
    user: {
      ...user,
      role: user.role === UserRole.ADMIN ? "admin" : "teacher",
    },
  };
}

export async function getProfile(userId: string): Promise<ProfileResponse> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, phone: true, firstName: true, lastName: true, role: true, isActive: true, mustChangePin: true },
  });
  if (!user) throw new ApiError(404, "NOT_FOUND", "Profile not found");
  return toProfileResponse(user);
}
