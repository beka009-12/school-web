import { z } from "zod"
import { ApiError } from "@/src/lib/api-error"

const pinSchema = z.string().regex(/^\d{4}$/)

const pinChangeSchema = z
  .object({
    currentPin: pinSchema,
    newPin: pinSchema,
    confirmPin: pinSchema,
  })
  .superRefine((value, context) => {
    if (value.newPin !== value.confirmPin) {
      context.addIssue({
        code: "custom",
        path: ["confirmPin"],
        message: "PIN confirmation does not match",
      })
    }

    if (value.currentPin === value.newPin) {
      context.addIssue({
        code: "custom",
        path: ["newPin"],
        message: "New PIN must differ from current PIN",
      })
    }
  })

export type PinChangeInput = z.infer<typeof pinChangeSchema>

export function parsePinChangeInput(input: unknown): PinChangeInput {
  const result = pinChangeSchema.safeParse(input)

  if (!result.success) {
    throw new ApiError(400, "VALIDATION_ERROR", "Invalid PIN change request")
  }

  return result.data
}
