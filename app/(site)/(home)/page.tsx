import { redirect } from "next/navigation"
import { getSession } from "@/src/lib/session"
import { HomeClient } from "./HomeClient"

export default async function HomePage() {
  const session = await getSession()
  if (!session.userId) redirect("/login")
  return <HomeClient />
}
