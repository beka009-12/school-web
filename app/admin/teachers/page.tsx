import { redirect } from "next/navigation"
import { requireAdmin } from "@/src/lib/auth"

export default async function TeachersPage() {
  await requireAdmin()
  redirect("/admin")
}
