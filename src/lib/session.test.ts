import { expect, test } from "bun:test"
import { createSessionIssuer } from "./session"

interface TestSession {
  userId?: string
  sessionVersion?: number
  role?: string
  legacyFlag?: boolean
  save: () => Promise<void>
}

test("issues a session containing only the current user identity fields", async () => {
  let savedSessionData: Record<string, unknown> | undefined
  const session: TestSession = {
    userId: "legacy-user",
    sessionVersion: 1,
    role: "admin",
    legacyFlag: true,
    save: async () => {
      savedSessionData = Object.fromEntries(
        Object.entries(session).filter(([, value]) => typeof value !== "function"),
      )
    },
  }
  const issueSession = createSessionIssuer(async () => session)

  await issueSession({ userId: "user-1", sessionVersion: 4 })

  expect(savedSessionData).toEqual({ userId: "user-1", sessionVersion: 4 })
})
