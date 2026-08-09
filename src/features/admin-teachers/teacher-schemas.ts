import { z } from "zod";
import { normalizePhone } from "@/src/lib/phone";

export const kyrgyzPhoneSchema = z.string().transform(normalizePhone);
export const teacherInputSchema = z.object({ phone: kyrgyzPhoneSchema, firstName: z.string().trim().min(1).max(50), lastName: z.string().trim().min(1).max(50) });
export const teacherUpdateSchema = teacherInputSchema.partial().refine((value) => Object.keys(value).length > 0);
export const teacherListSchema = z.object({ query: z.string().trim().max(80).optional(), status: z.enum(["all", "active", "inactive"]).default("all"), cursor: z.string().optional() });
