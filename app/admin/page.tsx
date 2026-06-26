import { redirect } from "next/navigation"
import { getSession } from "@/src/lib/session"
import { AdminClient } from "./AdminClient"

export default async function AdminPage() {
  const session = await getSession()
  if (!session.userId || session.role !== "admin") {
    redirect("/")
  }
  return <AdminClient />
}
