import { redirect } from "next/navigation"
import { UserRole } from "@/src/generated/prisma/enums"
import { ApiError } from "@/src/lib/api-error"
import { requireUser } from "@/src/lib/auth"
import { HomeClient } from "./HomeClient"

export default async function HomePage() {
  try {
    const user = await requireUser()
    if (user.role === UserRole.ADMIN) redirect("/admin")
  } catch (error) {
    if (error instanceof ApiError) {
      redirect(error.code === "PIN_CHANGE_REQUIRED" ? "/change-pin" : "/login")
    }
    throw error
  }

  return <HomeClient />
}
