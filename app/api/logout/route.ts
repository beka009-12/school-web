import { NextResponse } from "next/server";
import { getSession } from "@/src/lib/session";

interface LogoutSession {
  destroy(): void;
}

type GetLogoutSession = () => Promise<LogoutSession>;
type LogError = (message: string, error: unknown) => void;

export function createLogoutHandler(
  getLogoutSession: GetLogoutSession,
  logError: LogError = console.error,
) {
  return async function logoutHandler(): Promise<NextResponse> {
    try {
      const session = await getLogoutSession();
      session.destroy();

      return NextResponse.json({ ok: true });
    } catch (error: unknown) {
      logError("[POST /api/logout]", error);

      return NextResponse.json(
        { error: "Internal server error" },
        { status: 500 },
      );
    }
  };
}

export const POST = createLogoutHandler(getSession);
