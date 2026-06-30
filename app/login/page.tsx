import { redirect } from "next/navigation"
import { getSession } from "@/src/lib/session"
import { LoginClient } from "./LoginClient"

export default async function LoginPage() {
  const session = await getSession()
  if (session.userId) redirect("/")
  return <LoginClient />
}
