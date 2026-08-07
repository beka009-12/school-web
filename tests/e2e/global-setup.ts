import { UserRole } from "@/src/generated/prisma/client"
import {
  createTestUser,
  getTestDatabase,
  resetTestDatabase,
} from "../helpers/test-database"
import { E2E_DIRECTOR } from "./test-data"

export default async function globalSetup(): Promise<void> {
  const database = await getTestDatabase()

  try {
    await resetTestDatabase(database)
    await createTestUser(database, {
      phone: E2E_DIRECTOR.phone,
      pin: E2E_DIRECTOR.pin,
      role: UserRole.ADMIN,
      firstName: "Director",
      lastName: "School",
    })
  } finally {
    await database.$disconnect()
  }
}
