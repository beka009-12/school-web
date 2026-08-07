import type { PrismaClient } from "@/src/generated/prisma/client"
import { createAuthorizer, type Authorizer } from "@/src/lib/auth"
import type { SessionData } from "@/src/lib/session"

export function createTestAuthorizer(
  database: PrismaClient,
  session: Partial<SessionData>,
): Authorizer {
  return createAuthorizer({
    getSession: async () => session,
    findUser: async (id) => database.user.findUnique({ where: { id } }),
  })
}
