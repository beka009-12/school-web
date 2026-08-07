import { redirect } from "next/navigation"
import { ApiError } from "@/src/lib/api-error"
import { requireAdmin } from "@/src/lib/auth"
import { TeachersClient } from "./teachers-client"

interface TeachersPageProps {
  searchParams: Promise<{ status?: string }>
}

export default async function TeachersPage({ searchParams }: TeachersPageProps) {
  try {
    await requireAdmin()
  } catch (error) {
    if (error instanceof ApiError && error.code === "FORBIDDEN") redirect("/")
    if (error instanceof ApiError) redirect("/login")
    throw error
  }

  const { status } = await searchParams
  const initialStatus = status === "active" || status === "inactive" ? status : "all"
  return <TeachersClient initialStatus={initialStatus} />
}
