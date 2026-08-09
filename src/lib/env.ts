import { z } from "zod";

const optionalString = z.preprocess(
  (value) => (value === "" ? undefined : value),
  z.string().optional(),
);

const envSchema = z
  .object({
    DATABASE_URL: z.url(),
    DIRECT_URL: z.url(),
    SESSION_SECRET: z.string().min(32),
    APP_ORIGIN: z.url(),
    CRON_SECRET: z.string().min(24),
    SCHOOL_LAT: z.coerce.number().finite().min(-90).max(90),
    SCHOOL_LNG: z.coerce.number().finite().min(-180).max(180),
    SCHOOL_RADIUS_M: z.coerce.number().finite().positive(),
    ADMIN_BOOTSTRAP_PHONE: optionalString,
    ADMIN_BOOTSTRAP_PIN: optionalString,
  })
  .superRefine((value, context) => {
    const hasPhone = value.ADMIN_BOOTSTRAP_PHONE !== undefined;
    const hasPin = value.ADMIN_BOOTSTRAP_PIN !== undefined;

    if (hasPhone !== hasPin) {
      context.addIssue({
        code: "custom",
        message:
          "ADMIN_BOOTSTRAP_PHONE and ADMIN_BOOTSTRAP_PIN must be configured together",
        path: hasPhone ? ["ADMIN_BOOTSTRAP_PIN"] : ["ADMIN_BOOTSTRAP_PHONE"],
      });
    }
  });

export type Env = z.infer<typeof envSchema>;

const developmentAppOrigin =
  process.env.NODE_ENV === "production" ? undefined : "http://localhost:3000";

export const env: Env = envSchema.parse({
  ...process.env,
  APP_ORIGIN: process.env.APP_ORIGIN ?? developmentAppOrigin,
});
