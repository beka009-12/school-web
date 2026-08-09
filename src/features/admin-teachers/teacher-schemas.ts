import { z } from "zod"

export const kyrgyzPhoneSchema = z
  .string()
  .transform((value) => value.replace(/[\s-]/g, ""))
  .pipe(z.string().regex(/^\+996\d{9}$/))

const teacherNameSchema = z.string().trim().min(1).max(50)

export const teacherInputSchema = z.object({
  phone: kyrgyzPhoneSchema,
  firstName: teacherNameSchema,
  lastName: teacherNameSchema,
})

export const teacherUpdateSchema = teacherInputSchema.partial().refine(
  (value) => Object.keys(value).length > 0,
  { message: "At least one teacher field is required" },
)

export const teacherListQuerySchema = z.object({
  query: z.string().trim().max(100).optional(),
  status: z.enum(["all", "active", "inactive"]).default("all"),
  cursor: z.string().min(1).optional(),
  limit: z.coerce.number().int().min(1).max(50).default(25),
})

const isoDateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .refine((value) => {
    const date = new Date(`${value}T00:00:00.000Z`)
    return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value
  }, { message: "Invalid ISO date" })
  .transform((value) => new Date(`${value}T00:00:00.000Z`))

export const teacherAttendanceQuerySchema = z
  .object({ from: isoDateSchema, to: isoDateSchema })
  .superRefine((value, context) => {
    const rangeDays = Math.floor((value.to.getTime() - value.from.getTime()) / 86_400_000) + 1

    if (rangeDays < 1 || rangeDays > 93) {
      context.addIssue({ code: "custom", path: ["to"], message: "Range must be 1–93 days" })
    }
  })

export type TeacherInput = z.infer<typeof teacherInputSchema>
export type TeacherUpdateInput = z.infer<typeof teacherUpdateSchema>
export type TeacherListQuery = z.infer<typeof teacherListQuerySchema>
export type TeacherAttendanceQuery = z.infer<typeof teacherAttendanceQuerySchema>
