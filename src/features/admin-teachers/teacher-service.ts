import bcrypt from "bcryptjs";
import type { Prisma } from "@/src/generated/prisma/client";
import { AuditAction, UserRole } from "@/src/generated/prisma/enums";
import { ApiError } from "@/src/lib/api-error";
import { prisma } from "@/src/lib/prisma";
import { generateTemporaryPin, sanitizeAuditMetadata } from "./teacher-policy";
import type { TeacherDto, TeacherListResponse, TeacherMutationResponse } from "./teacher-types";

interface TeacherInput { phone: string; firstName: string; lastName: string }
const teacherSelect = { id: true, phone: true, firstName: true, lastName: true, isActive: true, mustChangePin: true, createdAt: true } as const;
function toDto(teacher: { id: string; phone: string; firstName: string; lastName: string; isActive: boolean; mustChangePin: boolean; createdAt: Date }): TeacherDto { return { ...teacher, createdAt: teacher.createdAt.toISOString() }; }

export async function listTeachers(query?: string, status = "all", cursor?: string): Promise<TeacherListResponse> {
  const items = await prisma.user.findMany({ where: { role: UserRole.TEACHER, isActive: status === "all" ? undefined : status === "active", OR: query ? [{ phone: { contains: query } }, { firstName: { contains: query, mode: "insensitive" } }, { lastName: { contains: query, mode: "insensitive" } }] : undefined }, select: teacherSelect, orderBy: [{ lastName: "asc" }, { id: "asc" }], take: 26, ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}) });
  const hasMore = items.length > 25; const visibleItems = items.slice(0, 25);
  return { items: visibleItems.map(toDto), nextCursor: hasMore ? visibleItems.at(-1)?.id ?? null : null };
}

export async function createTeacher(actorId: string, input: TeacherInput): Promise<TeacherMutationResponse> {
  const temporaryPin = generateTemporaryPin(); const pin = await bcrypt.hash(temporaryPin, 10);
  const teacher = await prisma.$transaction(async (tx) => { const created = await tx.user.create({ data: { ...input, pin, role: UserRole.TEACHER, mustChangePin: true }, select: teacherSelect }); await tx.auditLog.create({ data: { actorId, targetId: created.id, action: AuditAction.TEACHER_CREATED, metadata: sanitizeAuditMetadata({ ...input }) as Prisma.InputJsonObject } }); return created; });
  return { teacher: toDto(teacher), temporaryPin };
}

export async function getTeacher(id: string) { const teacher = await prisma.user.findFirst({ where: { id, role: UserRole.TEACHER }, select: teacherSelect }); if (!teacher) throw new ApiError(404, "NOT_FOUND", "Teacher not found"); return toDto(teacher); }
export async function updateTeacher(actorId: string, id: string, input: Partial<TeacherInput>) { return prisma.$transaction(async (tx) => { const target = await tx.user.findFirst({ where: { id, role: UserRole.TEACHER } }); if (!target) throw new ApiError(404, "NOT_FOUND", "Teacher not found"); const teacher = await tx.user.update({ where: { id }, data: input, select: teacherSelect }); await tx.auditLog.create({ data: { actorId, targetId: id, action: AuditAction.TEACHER_UPDATED, metadata: sanitizeAuditMetadata({ ...input }) as Prisma.InputJsonObject } }); return toDto(teacher); }); }
export async function resetTeacherPin(actorId: string, id: string): Promise<TeacherMutationResponse> { const temporaryPin = generateTemporaryPin(); const pin = await bcrypt.hash(temporaryPin, 10); const teacher = await prisma.$transaction(async (tx) => { const target = await tx.user.findFirst({ where: { id, role: UserRole.TEACHER } }); if (!target) throw new ApiError(404, "NOT_FOUND", "Teacher not found"); const updated = await tx.user.update({ where: { id }, data: { pin, mustChangePin: true, sessionVersion: { increment: 1 } }, select: teacherSelect }); await tx.auditLog.create({ data: { actorId, targetId: id, action: AuditAction.TEACHER_PIN_RESET } }); return updated; }); return { teacher: toDto(teacher), temporaryPin }; }
export async function setTeacherActive(actorId: string, id: string, isActive: boolean) { return prisma.$transaction(async (tx) => { const target = await tx.user.findFirst({ where: { id, role: UserRole.TEACHER } }); if (!target) throw new ApiError(404, "NOT_FOUND", "Teacher not found"); const teacher = await tx.user.update({ where: { id }, data: { isActive, ...(!isActive ? { sessionVersion: { increment: 1 } } : {}) }, select: teacherSelect }); await tx.auditLog.create({ data: { actorId, targetId: id, action: isActive ? AuditAction.TEACHER_ACTIVATED : AuditAction.TEACHER_DEACTIVATED } }); return toDto(teacher); }); }
