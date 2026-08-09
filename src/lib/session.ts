import { getIronSession } from "iron-session"
import { cookies } from "next/headers"
import { env } from "./env"

export interface SessionData {
  userId: string
  sessionVersion: number
}

const sessionOptions = {
  cookieName: "school_session",
  password: env.SESSION_SECRET,
  cookieOptions: {
    secure: process.env.NODE_ENV === "production",
    httpOnly: true,
    sameSite: "lax" as const,
    maxAge: 60 * 60 * 24 * 14,
  },
}

export async function getSession() {
  return getIronSession<SessionData>(await cookies(), sessionOptions)
}
