import { redirect } from "next/navigation"
import { ApiError } from "@/src/lib/api-error"
import { requireUser } from "@/src/lib/auth"
import { UserRole } from "@/src/generated/prisma/client"
import { HomeClient } from "./HomeClient"

export default async function HomePage() {
  try {
    const user = await requireUser()

    if (user.role === UserRole.ADMIN) redirect("/admin")

    return <HomeClient />
  } catch (error) {
    if (error instanceof ApiError) redirect("/login")
    throw error
  }
}
