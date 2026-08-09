import { redirect } from "next/navigation"
import { UserRole } from "@/src/generated/prisma/enums"
import { getSession } from "@/src/lib/session"
import { prisma } from "@/src/lib/prisma"
import { AdminClient } from "./AdminClient"

export default async function AdminPage() {
  const session = await getSession()
  if (!session.userId) {
    redirect("/login")
  }
  const user = await prisma.user.findUnique({
    where: { id: session.userId },
    select: { role: true },
  })
  if (user?.role !== UserRole.ADMIN) {
    redirect("/")
  }
  return <AdminClient />
}
