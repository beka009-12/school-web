import { randomInt } from "node:crypto"
import bcrypt from "bcryptjs"
import type { PrismaClient, User, UserRole } from "@/src/generated/prisma/client"

const TEST_DATABASE_URL = process.env.TEST_DATABASE_URL?.trim()

export const hasTestDatabase = Boolean(TEST_DATABASE_URL)

function normalizedDatabaseUrl(value: string): string {
  const url = new URL(value)
  url.searchParams.sort()
  return url.toString()
}

export function assertSafeTestDatabase(): string {
  if (!TEST_DATABASE_URL) {
    throw new Error("TEST_DATABASE_URL is required for database integration tests")
  }

  const testUrl = new URL(TEST_DATABASE_URL)
  const databaseName = decodeURIComponent(testUrl.pathname.replace(/^\//, ""))

  if (!databaseName || !/test/i.test(databaseName)) {
    throw new Error('Refusing database test: database name must contain "test"')
  }

  const databaseUrl = process.env.DATABASE_URL?.trim()
  if (!databaseUrl || normalizedDatabaseUrl(databaseUrl) !== normalizedDatabaseUrl(TEST_DATABASE_URL)) {
    throw new Error("DATABASE_URL must match TEST_DATABASE_URL for integration tests")
  }

  return TEST_DATABASE_URL
}

export async function getTestDatabase(): Promise<PrismaClient> {
  assertSafeTestDatabase()
  const { prisma } = await import("@/src/lib/prisma")
  return prisma
}

export async function resetTestDatabase(database: PrismaClient): Promise<void> {
  assertSafeTestDatabase()

  await database.$transaction([
    database.auditLog.deleteMany(),
    database.attendance.deleteMany(),
    database.user.deleteMany(),
  ])
}

interface TestUserInput {
  phone?: string
  pin?: string
  role?: UserRole
  isActive?: boolean
  mustChangePin?: boolean
  sessionVersion?: number
  firstName?: string
  lastName?: string
}

export function uniqueTestPhone(): string {
  return `+996${randomInt(100_000_000, 1_000_000_000)}`
}

export async function createTestUser(
  database: PrismaClient,
  input: TestUserInput = {},
): Promise<User> {
  const { UserRole } = await import("@/src/generated/prisma/client")

  return database.user.create({
    data: {
      phone: input.phone ?? uniqueTestPhone(),
      firstName: input.firstName ?? "Test",
      lastName: input.lastName ?? "User",
      pin: await bcrypt.hash(input.pin ?? "1234", 4),
      role: input.role ?? UserRole.TEACHER,
      isActive: input.isActive ?? true,
      mustChangePin: input.mustChangePin ?? false,
      sessionVersion: input.sessionVersion ?? 1,
    },
  })
}
