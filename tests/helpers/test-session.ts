import type { PrismaClient } from "@/src/generated/prisma/client"
import type { Authorizer } from "@/src/lib/auth"
import type { SessionData } from "@/src/lib/session"

export async function createTestAuthorizer(
  database: PrismaClient,
  session: Partial<SessionData>,
): Promise<Authorizer> {
  const { createAuthorizer } = await import("@/src/lib/auth")
  return createAuthorizer({
    getSession: async () => session,
    findUser: async (id) => database.user.findUnique({ where: { id } }),
  })
}
