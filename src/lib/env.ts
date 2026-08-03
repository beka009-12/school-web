import { z } from "zod"

const environmentSchema = z
  .object({
    NODE_ENV: z.string().optional(),
    DATABASE_URL: z.string().min(1),
    DIRECT_URL: z.string().min(1),
    SESSION_SECRET: z.string().min(32),
    APP_ORIGIN: z.url().transform((value) => new URL(value).origin),
    CRON_SECRET: z.string().min(24),
    SCHOOL_LAT: z.coerce.number().finite().gte(-90).lte(90).optional(),
    SCHOOL_LNG: z.coerce.number().finite().gte(-180).lte(180).optional(),
    SCHOOL_RADIUS_M: z.coerce.number().finite().positive().optional(),
    ADMIN_BOOTSTRAP_PHONE: z.string().regex(/^\+996\d{9}$/).optional(),
    ADMIN_BOOTSTRAP_PIN: z.string().regex(/^\d{4}$/).optional(),
  })
  .superRefine((value, context) => {
    const hasSchoolGeo =
      value.SCHOOL_LAT !== undefined &&
      value.SCHOOL_LNG !== undefined &&
      value.SCHOOL_RADIUS_M !== undefined

    if (value.NODE_ENV === "production" && !hasSchoolGeo) {
      context.addIssue({
        code: "custom",
        path: ["SCHOOL_LAT"],
        message: "SCHOOL_LAT, SCHOOL_LNG, and SCHOOL_RADIUS_M are required in production",
      })
    }

    const hasBootstrapPhone = value.ADMIN_BOOTSTRAP_PHONE !== undefined
    const hasBootstrapPin = value.ADMIN_BOOTSTRAP_PIN !== undefined

    if (hasBootstrapPhone !== hasBootstrapPin) {
      context.addIssue({
        code: "custom",
        path: ["ADMIN_BOOTSTRAP_PHONE"],
        message: "ADMIN_BOOTSTRAP_PHONE and ADMIN_BOOTSTRAP_PIN must be provided together",
      })
    }
  })

export type Env = z.infer<typeof environmentSchema>

export function parseEnv(source: NodeJS.ProcessEnv): Env {
  const result = environmentSchema.safeParse(source)

  if (!result.success) {
    const invalidKeys = result.error.issues
      .map((issue) => issue.path.join("."))
      .filter((path, index, paths) => paths.indexOf(path) === index)

    throw new Error(`Invalid environment variables: ${invalidKeys.join(", ")}`)
  }

  return result.data
}

export const env = parseEnv(process.env)
