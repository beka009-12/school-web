import { requireAdmin } from "@/src/lib/auth"; import { getTeacher } from "@/src/features/admin-teachers/teacher-service"; import { TeacherDetailClient } from "./teacher-detail-client";
interface Props { params: Promise<{ id: string }> }
export default async function TeacherDetailPage({ params }: Props) { await requireAdmin(); const teacher = await getTeacher((await params).id); return <TeacherDetailClient initialTeacher={teacher} />; }
