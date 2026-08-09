import { getSession } from "@/src/lib/session"
import { createLogoutHandler } from "./logout-handler"

export const POST = createLogoutHandler(getSession)
