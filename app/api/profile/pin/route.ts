import { requirePinChangeUser } from "@/src/lib/auth"
import { assertSameOrigin } from "@/src/lib/origin"
import { createPinChangeHandler } from "@/src/lib/pin-route"
import { changePin } from "@/src/lib/pin-service"

export const PATCH = createPinChangeHandler({
  assertSameOrigin,
  requirePinChangeUser,
  changePin,
})
