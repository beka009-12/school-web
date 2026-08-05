import bcrypt from "bcryptjs"
import { AuditAction, Prisma, UserRole } from "@/src/generated/prisma/client"
import { ApiError } from "@/src/lib/api-error"
import { getTodayRange } from "@/src/lib/date-helpers"
import { prisma } from "@/src/lib/prisma"
import {
  assertTeacherTarget,
  generateTemporaryPin,
  sanitizeAuditMetadata,
} from "./teacher-policy"
import type {
  TeacherAttendanceQuery,
  TeacherInput,
  TeacherListQuery,
  TeacherUpdateInput,
} from "./teacher-schemas"
import type {
  SafeTeacher,
  TeacherAttendanceRecord,
  TeacherDetail,
  TeacherListResponse,
  TemporaryPinResult,
} from "./teacher-types"

const teacherSelect = {
  id: true,
  phone: true,
  firstName: true,
  lastName: true,
  role: true,
  isActive: true,
  mustChangePin: true,
  createdAt: true,
  updatedAt: true,
} as const

type TeacherRecord = Prisma.UserGetPayload<{ select: typeof teacherSelect }>

function toSafeTeacher(teacher: TeacherRecord): SafeTeacher {
  assertTeacherTarget(teacher.role)

  return {
    id: teacher.id,
    phone: teacher.phone,
    firstName: teacher.firstName,
    lastName: teacher.lastName,
    role: "teacher",
    isActive: teacher.isActive,
    mustChangePin: teacher.mustChangePin,
    createdAt: teacher.createdAt,
    updatedAt: teacher.updatedAt,
  }
}

function isUniqueConflict(error: unknown): boolean {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002"
}

async function findTeacherOrThrow(
  transaction: Prisma.TransactionClient,
  teacherId: string,
): Promise<TeacherRecord> {
  const teacher = await transaction.user.findUnique({
    where: { id: teacherId },
    select: teacherSelect,
  })

  if (!teacher) throw new ApiError(404, "TEACHER_NOT_FOUND", "Teacher not found")
  assertTeacherTarget(teacher.role)
  return teacher
}

export async function listTeachers(query: TeacherListQuery): Promise<TeacherListResponse> {
  const where: Prisma.UserWhereInput = {
    role: UserRole.TEACHER,
    ...(query.status === "active" ? { isActive: true } : {}),
    ...(query.status === "inactive" ? { isActive: false } : {}),
    ...(query.query
      ? {
          OR: [
            { firstName: { contains: query.query, mode: "insensitive" } },
            { lastName: { contains: query.query, mode: "insensitive" } },
            { phone: { contains: query.query } },
          ],
        }
      : {}),
  }

  const teachers = await prisma.user.findMany({
    where,
    select: teacherSelect,
    orderBy: [{ lastName: "asc" }, { firstName: "asc" }, { id: "asc" }],
    take: query.limit + 1,
    ...(query.cursor ? { cursor: { id: query.cursor }, skip: 1 } : {}),
  })

  const hasNextPage = teachers.length > query.limit
  const page = hasNextPage ? teachers.slice(0, query.limit) : teachers

  return {
    items: page.map(toSafeTeacher),
    nextCursor: hasNextPage ? page.at(-1)?.id ?? null : null,
  }
}

export async function createTeacher(actorId: string, input: TeacherInput): Promise<TemporaryPinResult> {
  const temporaryPin = generateTemporaryPin()
  const pinHash = await bcrypt.hash(temporaryPin, 10)

  try {
    const teacher = await prisma.$transaction(async (transaction) => {
      const created = await transaction.user.create({
        data: {
          phone: input.phone,
          firstName: input.firstName,
          lastName: input.lastName,
          pin: pinHash,
          role: UserRole.TEACHER,
          mustChangePin: true,
        },
        select: teacherSelect,
      })

      await transaction.auditLog.create({
        data: {
          actorId,
          targetId: created.id,
          action: AuditAction.TEACHER_CREATED,
          metadata: sanitizeAuditMetadata({
            phone: created.phone,
            firstName: created.firstName,
            lastName: created.lastName,
          }),
        },
      })

      return created
    })

    return { teacher: toSafeTeacher(teacher), temporaryPin }
  } catch (error) {
    if (isUniqueConflict(error)) {
      throw new ApiError(409, "PHONE_CONFLICT", "Phone is already in use")
    }
    throw error
  }
}

export async function getTeacherDetail(teacherId: string): Promise<TeacherDetail> {
  const { date } = getTodayRange()
  const from = new Date(date)
  from.setUTCDate(from.getUTCDate() - 29)

  const teacher = await prisma.user.findUnique({
    where: { id: teacherId },
    select: {
      ...teacherSelect,
      attendance: {
        where: { date: { gte: from, lte: date } },
        select: {
          date: true,
          checkInAt: true,
          checkOutAt: true,
          workedMinutes: true,
          status: true,
          geoStatus: true,
        },
        orderBy: { date: "desc" },
      },
    },
  })

  if (!teacher) throw new ApiError(404, "TEACHER_NOT_FOUND", "Teacher not found")
  assertTeacherTarget(teacher.role)

  const today = teacher.attendance.find((attendance) => attendance.date.getTime() === date.getTime())

  return {
    teacher: toSafeTeacher(teacher),
    today: today
      ? {
          checkInAt: today.checkInAt,
          checkOutAt: today.checkOutAt,
          workedMinutes: today.workedMinutes,
          status: today.status,
          geoStatus: today.geoStatus,
        }
      : null,
    summary30Days: {
      presentDays: teacher.attendance.length,
      totalMinutes: teacher.attendance.reduce(
        (total, attendance) => total + (attendance.workedMinutes ?? 0),
        0,
      ),
    },
  }
}

export async function updateTeacher(
  actorId: string,
  teacherId: string,
  input: TeacherUpdateInput,
): Promise<SafeTeacher> {
  try {
    const teacher = await prisma.$transaction(async (transaction) => {
      await findTeacherOrThrow(transaction, teacherId)
      const updated = await transaction.user.update({
        where: { id: teacherId },
        data: input,
        select: teacherSelect,
      })

      await transaction.auditLog.create({
        data: {
          actorId,
          targetId: teacherId,
          action: AuditAction.TEACHER_UPDATED,
          metadata: sanitizeAuditMetadata(input),
        },
      })

      return updated
    })

    return toSafeTeacher(teacher)
  } catch (error) {
    if (isUniqueConflict(error)) {
      throw new ApiError(409, "PHONE_CONFLICT", "Phone is already in use")
    }
    throw error
  }
}

export async function resetTeacherPin(actorId: string, teacherId: string): Promise<TemporaryPinResult> {
  const temporaryPin = generateTemporaryPin()
  const pinHash = await bcrypt.hash(temporaryPin, 10)

  const teacher = await prisma.$transaction(async (transaction) => {
    await findTeacherOrThrow(transaction, teacherId)
    const updated = await transaction.user.update({
      where: { id: teacherId },
      data: {
        pin: pinHash,
        mustChangePin: true,
        sessionVersion: { increment: 1 },
        failedLoginAttempts: 0,
        lockedUntil: null,
      },
      select: teacherSelect,
    })

    await transaction.auditLog.create({
      data: {
        actorId,
        targetId: teacherId,
        action: AuditAction.TEACHER_PIN_RESET,
      },
    })

    return updated
  })

  return { teacher: toSafeTeacher(teacher), temporaryPin }
}

export async function setTeacherActive(
  actorId: string,
  teacherId: string,
  isActive: boolean,
): Promise<SafeTeacher> {
  const teacher = await prisma.$transaction(async (transaction) => {
    const current = await findTeacherOrThrow(transaction, teacherId)
    if (current.isActive === isActive) return current

    const updated = await transaction.user.update({
      where: { id: teacherId },
      data: {
        isActive,
        ...(isActive ? {} : { sessionVersion: { increment: 1 } }),
        failedLoginAttempts: 0,
        lockedUntil: null,
      },
      select: teacherSelect,
    })

    await transaction.auditLog.create({
      data: {
        actorId,
        targetId: teacherId,
        action: isActive
          ? AuditAction.TEACHER_ACTIVATED
          : AuditAction.TEACHER_DEACTIVATED,
      },
    })

    return updated
  })

  return toSafeTeacher(teacher)
}

export async function getTeacherAttendance(
  teacherId: string,
  range: TeacherAttendanceQuery,
): Promise<TeacherAttendanceRecord[]> {
  const teacher = await prisma.user.findFirst({
    where: { id: teacherId, role: UserRole.TEACHER },
    select: {
      attendance: {
        where: { date: { gte: range.from, lte: range.to } },
        select: {
          date: true,
          checkInAt: true,
          checkOutAt: true,
          workedMinutes: true,
          status: true,
          geoStatus: true,
          geoDistanceM: true,
          geoAccuracyM: true,
        },
        orderBy: { date: "desc" },
      },
    },
  })

  if (!teacher) throw new ApiError(404, "TEACHER_NOT_FOUND", "Teacher not found")
  return teacher.attendance
}
