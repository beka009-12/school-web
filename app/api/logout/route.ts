import { requireLogoutUser } from "@/src/lib/auth"
import { createLogoutHandler } from "@/src/lib/logout-route"
import { assertSameOrigin } from "@/src/lib/origin"
import { getSession } from "@/src/lib/session"

export const POST = createLogoutHandler({
  assertSameOrigin,
  requireLogoutUser,
  destroySession: async () => {
    const session = await getSession()
    session.destroy()
  },
})
