import { UserRole } from "@/src/generated/prisma/client"
import {
  createTestUser,
  getTestDatabase,
  resetTestDatabase,
} from "../helpers/test-database"
import { E2E_DIRECTOR } from "./test-data"

async function seedDatabase(): Promise<void> {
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

try {
  await seedDatabase()
} catch {
  console.error("E2E database seed failed")
  process.exitCode = 1
}
