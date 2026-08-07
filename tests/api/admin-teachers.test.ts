import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test"
import type { PrismaClient } from "@/src/generated/prisma/client"
import { ApiError } from "@/src/lib/api-error"
import {
  createTestUser,
  getTestDatabase,
  hasTestDatabase,
  resetTestDatabase,
  uniqueTestPhone,
} from "../helpers/test-database"
import { createTestAuthorizer } from "../helpers/test-session"

describe.skipIf(!hasTestDatabase)("director teacher operations", () => {
  let database: PrismaClient

  beforeAll(async () => {
    database = await getTestDatabase()
  })

  beforeEach(async () => {
    await resetTestDatabase(database)
  })

  afterAll(async () => {
    await database?.$disconnect()
  })

  test("creates, updates, resets and deactivates a teacher with safe audit data", async () => {
    const { UserRole } = await import("@/src/generated/prisma/client")
    const actor = await createTestUser(database, { role: UserRole.ADMIN })
    const teacherService = await import("@/src/features/admin-teachers/teacher-service")
    const phone = uniqueTestPhone()

    const created = await teacherService.createTeacher(actor.id, {
      phone,
      firstName: "Нурбек",
      lastName: "Асанов",
    })
    const oldSession = await createTestAuthorizer(database, {
      userId: created.teacher.id,
      sessionVersion: 1,
    })
    const updated = await teacherService.updateTeacher(actor.id, created.teacher.id, {
      firstName: "Нур",
    })
    const reset = await teacherService.resetTeacherPin(actor.id, created.teacher.id)
    const inactive = await teacherService.setTeacherActive(actor.id, created.teacher.id, false)
    const active = await teacherService.setTeacherActive(actor.id, created.teacher.id, true)
    const auditLogs = await database.auditLog.findMany({
      where: { targetId: created.teacher.id },
      orderBy: { createdAt: "asc" },
    })

    expect(created.temporaryPin).toMatch(/^\d{4}$/)
    expect(updated.firstName).toBe("Нур")
    expect(reset.temporaryPin).toMatch(/^\d{4}$/)
    expect(inactive.isActive).toBe(false)
    expect(active.isActive).toBe(true)
    expect(auditLogs).toHaveLength(5)
    expect(auditLogs.map((log) => log.action)).toEqual([
      "TEACHER_CREATED",
      "TEACHER_UPDATED",
      "TEACHER_PIN_RESET",
      "TEACHER_DEACTIVATED",
      "TEACHER_ACTIVATED",
    ])
    expect(JSON.stringify(auditLogs.map((log) => log.metadata))).not.toMatch(/pin|hash/i)
    await expect(oldSession.requireUser()).rejects.toMatchObject({
      status: 401,
      code: "UNAUTHORIZED",
    })
  })

  test("denies teachers and allows directors to authorize management operations", async () => {
    const { UserRole } = await import("@/src/generated/prisma/client")
    const teacher = await createTestUser(database)
    const director = await createTestUser(database, { role: UserRole.ADMIN })
    const teacherAuthorizer = await createTestAuthorizer(database, {
      userId: teacher.id,
      sessionVersion: teacher.sessionVersion,
    })
    const directorAuthorizer = await createTestAuthorizer(database, {
      userId: director.id,
      sessionVersion: director.sessionVersion,
    })

    await expect(teacherAuthorizer.requireAdmin()).rejects.toMatchObject({
      status: 403,
      code: "FORBIDDEN",
    })
    await expect(directorAuthorizer.requireAdmin()).resolves.toMatchObject({
      id: director.id,
      role: UserRole.ADMIN,
    })
  })

  test("returns temporary PINs only from create and reset mutations", async () => {
    const { UserRole } = await import("@/src/generated/prisma/client")
    const actor = await createTestUser(database, { role: UserRole.ADMIN })
    const teacherService = await import("@/src/features/admin-teachers/teacher-service")
    const created = await teacherService.createTeacher(actor.id, {
      phone: uniqueTestPhone(),
      firstName: "Элмира",
      lastName: "Токтосунова",
    })

    const list = await teacherService.listTeachers({ status: "all", limit: 25 })
    const detail = await teacherService.getTeacherDetail(created.teacher.id)
    const reset = await teacherService.resetTeacherPin(actor.id, created.teacher.id)

    expect(created).toHaveProperty("temporaryPin")
    expect(reset).toHaveProperty("temporaryPin")
    expect(JSON.stringify(list)).not.toMatch(/temporaryPin|"pin"/i)
    expect(JSON.stringify(detail)).not.toMatch(/temporaryPin|"pin"/i)
  })

  test("maps concurrent phone uniqueness conflicts to stable 409 errors", async () => {
    const { UserRole } = await import("@/src/generated/prisma/client")
    const actor = await createTestUser(database, { role: UserRole.ADMIN })
    const { createTeacher } = await import("@/src/features/admin-teachers/teacher-service")
    const input = {
      phone: uniqueTestPhone(),
      firstName: "Same",
      lastName: "Phone",
    }

    const results = await Promise.allSettled([
      createTeacher(actor.id, input),
      createTeacher(actor.id, input),
    ])
    const rejected = results.find(
      (result): result is PromiseRejectedResult => result.status === "rejected",
    )

    expect(results.filter((result) => result.status === "fulfilled")).toHaveLength(1)
    expect(rejected?.reason).toBeInstanceOf(ApiError)
    expect(rejected?.reason).toMatchObject({ status: 409, code: "PHONE_CONFLICT" })
  })

  test("maps concurrent check-ins to a stable 409 response", async () => {
    const user = await createTestUser(database)
    const { checkInConflictResponse } = await import("@/src/lib/check-in-conflict")
    const date = new Date("2026-08-06T00:00:00.000Z")
    const createAttendance = async () => {
      try {
        await database.attendance.create({
          data: { userId: user.id, date, checkInAt: new Date(), status: "open" },
        })
        return 201
      } catch (error) {
        return checkInConflictResponse(error)?.status ?? 500
      }
    }

    const statuses = await Promise.all([createAttendance(), createAttendance()])

    expect(statuses.sort()).toEqual([201, 409])
  })
})
