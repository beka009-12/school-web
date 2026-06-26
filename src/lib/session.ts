import { getIronSession } from "iron-session"
import { cookies } from "next/headers"

export interface SessionData {
  userId: string
  role: string
}

const sessionOptions = {
  cookieName: "school_session",
  password: process.env.SESSION_SECRET!,
  cookieOptions: {
    secure: process.env.NODE_ENV === "production",
    httpOnly: true,
    sameSite: "lax" as const,
  },
}

export async function getSession() {
  return getIronSession<SessionData>(await cookies(), sessionOptions)
}
