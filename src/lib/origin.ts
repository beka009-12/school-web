import { ApiError } from "@/src/lib/api-error"
import { env } from "@/src/lib/env"

export function isAllowedOrigin(origin: string | null, appOrigin: string): boolean {
  return origin === appOrigin
}

export function assertSameOrigin(request: Request): void {
  if (!isAllowedOrigin(request.headers.get("origin"), env.APP_ORIGIN)) {
    throw new ApiError(403, "FORBIDDEN", "Forbidden")
  }
}
