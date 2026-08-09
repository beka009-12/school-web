import bcrypt from "bcryptjs";
import { UserRole } from "@/src/generated/prisma/enums";
import { env } from "@/src/lib/env";
import { normalizePhone } from "@/src/lib/phone";
import { prisma } from "@/src/lib/prisma";

async function bootstrapAdmin(): Promise<void> {
  if (!env.ADMIN_BOOTSTRAP_PHONE || !env.ADMIN_BOOTSTRAP_PIN) {
    throw new Error("Bootstrap credentials are not configured");
  }

  if (!/^\d{4}$/.test(env.ADMIN_BOOTSTRAP_PIN)) {
    throw new Error("ADMIN_BOOTSTRAP_PIN must contain exactly four digits");
  }

  const phone = normalizePhone(env.ADMIN_BOOTSTRAP_PHONE);
  const existingUser = await prisma.user.findUnique({ where: { phone } });

  if (existingUser) {
    return;
  }

  const pin = await bcrypt.hash(env.ADMIN_BOOTSTRAP_PIN, 10);
  await prisma.user.create({
    data: {
      phone,
      firstName: "Директор",
      lastName: "Школы",
      pin,
      role: UserRole.ADMIN,
    },
  });
}

try {
  await bootstrapAdmin();
} catch (error: unknown) {
  console.error("[bootstrap-admin]", error);
  process.exitCode = 1;
} finally {
  await prisma.$disconnect();
}
