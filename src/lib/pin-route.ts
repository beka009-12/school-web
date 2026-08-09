import { NextResponse } from "next/server"
import { ApiError, errorResponse } from "@/src/lib/api-error"
import { getRoleHomePath } from "@/src/lib/auth-policy"
import { parsePinChangeInput, type PinChangeInput } from "@/src/lib/pin-policy"
import type { PinChangeActor, PinChangeResult } from "@/src/lib/pin-service"

interface PinChangeRouteUser {
  id: string
  sessionVersion: number
}

export interface PinChangeHandlerDependencies {
  assertSameOrigin: (request: Request) => void
  requirePinChangeUser: () => Promise<PinChangeRouteUser>
  changePin: (
    actor: PinChangeActor,
    input: PinChangeInput,
  ) => Promise<PinChangeResult>
}

async function readRequestBody(request: Request): Promise<unknown> {
  try {
    return await request.json()
  } catch {
    throw new ApiError(400, "VALIDATION_ERROR", "Invalid PIN change request")
  }
}

export function createPinChangeHandler(
  dependencies: PinChangeHandlerDependencies,
): (request: Request) => Promise<Response> {
  return async (request: Request): Promise<Response> => {
    try {
      dependencies.assertSameOrigin(request)
      const user = await dependencies.requirePinChangeUser()
      const input = parsePinChangeInput(await readRequestBody(request))
      const result = await dependencies.changePin(
        { userId: user.id, sessionVersion: user.sessionVersion },
        input,
      )

      const redirectTo = getRoleHomePath(result.role)

      return NextResponse.json({ redirectTo })
    } catch (error) {
      return errorResponse(error)
    }
  }
}
