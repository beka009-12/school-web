import { redirect } from "next/navigation";
import { ApiError } from "@/src/lib/api-error";
import { requireUser } from "@/src/lib/auth";
import { getProfile } from "@/src/features/profile/profile-service";
import { ProfileClient } from "./profile-client";

export default async function ProfilePage() {
  let profile;
  try {
    const user = await requireUser({ allowPinChangeRequired: true });
    if (user.mustChangePin) redirect("/change-pin");
    profile = await getProfile(user.id);
  } catch (error: unknown) {
    if (error instanceof ApiError) redirect("/login");
    throw error;
  }
  return <ProfileClient profile={profile} />;
}
