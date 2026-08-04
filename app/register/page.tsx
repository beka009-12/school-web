import { redirect } from "next/navigation"
import { getSessionEntryRedirect } from "@/src/lib/auth"
import { RegisterClient } from "./RegisterClient"

export default async function RegisterPage() {
  const sessionRedirect = await getSessionEntryRedirect()
  if (sessionRedirect) redirect(sessionRedirect)

  return <RegisterClient />
}
