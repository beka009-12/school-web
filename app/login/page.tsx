import { redirect } from "next/navigation"
import { getSessionEntryRedirect } from "@/src/lib/auth"
import { LoginClient } from "./LoginClient"

export default async function LoginPage() {
  const sessionRedirect = await getSessionEntryRedirect()
  if (sessionRedirect) redirect(sessionRedirect)

  return <LoginClient />
}
