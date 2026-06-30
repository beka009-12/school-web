import { redirect } from "next/navigation"
import { getSession } from "@/src/lib/session"
import { RegisterClient } from "./RegisterClient"

export default async function RegisterPage() {
  const session = await getSession()
  if (session.userId) redirect("/")
  return <RegisterClient />
}
