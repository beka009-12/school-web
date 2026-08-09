import bcrypt from "bcryptjs";
import { NextResponse } from "next/server";
import { z } from "zod";
import { ApiError, errorResponse } from "@/src/lib/api-error";
import { requireUser } from "@/src/lib/auth";
import { assertSameOrigin } from "@/src/lib/origin";
import { nextPinSessionVersion, validatePinChange } from "@/src/lib/pin-policy";
import { prisma } from "@/src/lib/prisma";
import { getSession } from "@/src/lib/session";

const requestSchema = z.object({
  currentPin: z.string(),
  newPin: z.string(),
  confirmPin: z.string(),
});

export async function PATCH(request: Request) {
  try {
    assertSameOrigin(request);
    const user = await requireUser({ allowPinChangeRequired: true });
    const body = requestSchema.parse(await request.json());

    try {
      validatePinChange(body.currentPin, body.newPin, body.confirmPin);
    } catch (error: unknown) {
      const code = error instanceof Error ? error.message : "INVALID_PIN";
      throw new ApiError(400, code, "Invalid PIN change request");
    }

    const account = await prisma.user.findUnique({
      where: { id: user.id },
      select: { pin: true },
    });
    const currentPinMatches = account?.pin
      ? await bcrypt.compare(body.currentPin, account.pin)
      : false;

    if (!currentPinMatches) {
      throw new ApiError(400, "INVALID_CURRENT_PIN", "Current PIN is incorrect");
    }

    const pin = await bcrypt.hash(body.newPin, 10);
    const sessionVersion = nextPinSessionVersion(user.sessionVersion);
    await prisma.user.update({
      where: { id: user.id },
      data: { pin, mustChangePin: false, sessionVersion },
    });

    const session = await getSession();
    session.userId = user.id;
    session.sessionVersion = sessionVersion;
    await session.save();

    return NextResponse.json({ ok: true });
  } catch (error: unknown) {
    if (error instanceof z.ZodError) {
      return errorResponse(
        new ApiError(400, "VALIDATION_ERROR", "Invalid request"),
      );
    }
    if (!(error instanceof ApiError)) {
      console.error("[PATCH /api/profile/pin]", error);
    }
    return errorResponse(error);
  }
}
