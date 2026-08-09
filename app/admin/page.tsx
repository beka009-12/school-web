import { redirect } from "next/navigation"
import { ApiError } from "@/src/lib/api-error"
import { requireAdmin } from "@/src/lib/auth"
import { AdminClient } from "./AdminClient"

export default async function AdminPage() {
  try {
    await requireAdmin()
  } catch (error) {
    if (error instanceof ApiError) {
      redirect(error.code === "PIN_CHANGE_REQUIRED" ? "/change-pin" : "/login")
    }
    throw error
  }

  return <AdminClient />
}
