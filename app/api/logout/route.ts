import { NextResponse } from "next/server";
import { ApiError, errorResponse } from "@/src/lib/api-error";
import { assertSameOrigin } from "@/src/lib/origin";
import { getSession } from "@/src/lib/session";

interface LogoutSession {
  destroy(): void;
}

type GetLogoutSession = () => Promise<LogoutSession>;
type LogError = (message: string, error: unknown) => void;
type ValidateOrigin = (request: Request) => void;

export function createLogoutHandler(
  getLogoutSession: GetLogoutSession,
  logError: LogError = console.error,
  validateOrigin: ValidateOrigin = assertSameOrigin,
) {
  return async function logoutHandler(request: Request): Promise<NextResponse> {
    try {
      validateOrigin(request);
      const session = await getLogoutSession();
      session.destroy();

      return NextResponse.json({ ok: true });
    } catch (error: unknown) {
      if (error instanceof ApiError) {
        return errorResponse(error);
      }

      logError("[POST /api/logout]", error);

      return errorResponse(error);
    }
  };
}

export const POST = createLogoutHandler(getSession);
