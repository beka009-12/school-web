import { NextResponse } from "next/server"
import { errorResponse } from "@/src/lib/api-error"

export interface LogoutHandlerDependencies {
  assertSameOrigin: (request: Request) => void
  requireLogoutUser: () => Promise<unknown>
  destroySession: () => Promise<void>
}

export function createLogoutHandler(
  dependencies: LogoutHandlerDependencies,
): (request: Request) => Promise<Response> {
  return async (request: Request): Promise<Response> => {
    try {
      dependencies.assertSameOrigin(request)
      await dependencies.requireLogoutUser()
      await dependencies.destroySession()

      return new NextResponse(null, { status: 204 })
    } catch (error) {
      return errorResponse(error)
    }
  }
}
