import { notFound, redirect } from "next/navigation"
import { ApiError } from "@/src/lib/api-error"
import { requireAdmin } from "@/src/lib/auth"
import { getTeacherDetail } from "@/src/features/admin-teachers/teacher-service"
import { TeacherDetailClient, type TeacherDetailView } from "./teacher-detail-client"

interface TeacherDetailPageProps {
  params: Promise<{ id: string }>
}

export default async function TeacherDetailPage({ params }: TeacherDetailPageProps) {
  let detail

  try {
    await requireAdmin()
    const { id } = await params
    detail = await getTeacherDetail(id)
  } catch (error) {
    if (error instanceof ApiError && error.code === "TEACHER_NOT_FOUND") notFound()
    if (error instanceof ApiError && error.code === "FORBIDDEN") redirect("/")
    if (error instanceof ApiError) redirect("/login")
    throw error
  }

  const initialDetail: TeacherDetailView = {
    teacher: {
      ...detail.teacher,
      createdAt: detail.teacher.createdAt.toISOString(),
      updatedAt: detail.teacher.updatedAt.toISOString(),
    },
    today: detail.today
      ? {
          ...detail.today,
          checkInAt: detail.today.checkInAt?.toISOString() ?? null,
          checkOutAt: detail.today.checkOutAt?.toISOString() ?? null,
        }
      : null,
    summary30Days: detail.summary30Days,
  }

  return <TeacherDetailClient teacherId={initialDetail.teacher.id} initialDetail={initialDetail} />
}
