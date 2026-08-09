import { ApiError } from "./api-error";
import { env } from "./env";

export function isAllowedOrigin(
  requestOrigin: string | null,
  allowedOrigin: string,
): boolean {
  return requestOrigin === allowedOrigin;
}

export function assertSameOrigin(request: Request): void {
  if (!isAllowedOrigin(request.headers.get("Origin"), env.APP_ORIGIN)) {
    throw new ApiError(403, "FORBIDDEN", "Forbidden");
  }
}
