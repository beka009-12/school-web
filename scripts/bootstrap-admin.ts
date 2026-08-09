import bcrypt from "bcryptjs"
import { UserRole } from "@/src/generated/prisma/client"
import { env } from "@/src/lib/env"
import { normalizePhone } from "@/src/lib/phone"
import { prisma } from "@/src/lib/prisma"

async function bootstrapAdmin(): Promise<void> {
  const bootstrapPhone = env.ADMIN_BOOTSTRAP_PHONE
  const bootstrapPin = env.ADMIN_BOOTSTRAP_PIN

  if (!bootstrapPhone || !bootstrapPin) {
    throw new Error(
      "ADMIN_BOOTSTRAP_PHONE and ADMIN_BOOTSTRAP_PIN must be provided together",
    )
  }

  const phone = normalizePhone(bootstrapPhone)
  const existingUser = await prisma.user.findUnique({
    where: { phone },
    select: { id: true },
  })

  if (existingUser) return

  const pinHash = await bcrypt.hash(bootstrapPin, 10)

  try {
    await prisma.user.create({
      data: {
        phone,
        firstName: "Admin",
        lastName: "School",
        pin: pinHash,
        role: UserRole.ADMIN,
      },
    })
  } catch (error) {
    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      error.code === "P2002"
    ) {
      return
    }

    throw error
  }
}

async function main(): Promise<void> {
  try {
    await bootstrapAdmin()
  } catch {
    console.error("Admin bootstrap failed")
    process.exitCode = 1
  } finally {
    await prisma.$disconnect()
  }
}

void main()
