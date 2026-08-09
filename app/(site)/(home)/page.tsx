import { redirect } from "next/navigation"
import { UserRole } from "@/src/generated/prisma/enums"
import { getSession } from "@/src/lib/session"
import { prisma } from "@/src/lib/prisma"
import { HomeClient } from "./HomeClient"

export default async function HomePage() {
  const session = await getSession()
  if (!session.userId) redirect("/login")

  // Проверяем роль из БД — админ не должен видеть учительский дашборд
  const user = await prisma.user.findUnique({
    where: { id: session.userId },
    select: { role: true },
  })
  if (user?.role === UserRole.ADMIN) redirect("/admin")

  return <HomeClient />
}
