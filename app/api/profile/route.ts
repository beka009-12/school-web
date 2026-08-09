import { NextResponse } from "next/server";
import { errorResponse } from "@/src/lib/api-error";
import { requireUser } from "@/src/lib/auth";
import { getProfile } from "@/src/features/profile/profile-service";

export async function GET() {
  try {
    const user = await requireUser({ allowPinChangeRequired: true });
    return NextResponse.json(await getProfile(user.id));
  } catch (error: unknown) {
    return errorResponse(error);
  }
}
