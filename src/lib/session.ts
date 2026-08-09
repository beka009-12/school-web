import { getIronSession } from "iron-session"
import { cookies } from "next/headers"

export interface SessionData {
  userId: string
  sessionVersion: number
}

export interface SessionStore {
  [key: string]: unknown
  save: () => Promise<void>
}

const sessionOptions = {
  cookieName: "school_session",
  password: process.env.SESSION_SECRET!,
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

export function createSessionIssuer(
  getSessionStore: () => Promise<SessionStore>,
): (data: SessionData) => Promise<void> {
  return async (data: SessionData): Promise<void> => {
    const session = await getSessionStore()
    const saveSession = session.save.bind(session)

    for (const key of Object.keys(session)) {
      delete session[key]
    }

    session.userId = data.userId
    session.sessionVersion = data.sessionVersion

    await saveSession()
  }
}

export const issueSession = createSessionIssuer(async () => {
  return (await getSession()) as unknown as SessionStore
})
