import { NextResponse } from "next/server"

export interface ApiErrorBody {
  error: {
    code: string
    message: string
  }
}

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
  ) {
    super(message)
  }
}

export function toErrorBody(error: ApiError): ApiErrorBody {
  return {
    error: {
      code: error.code,
      message: error.message,
    },
  }
}

export function errorResponse(error: unknown): NextResponse<ApiErrorBody> {
  if (error instanceof ApiError) {
    return NextResponse.json(toErrorBody(error), { status: error.status })
  }

  console.error("[API error] Unexpected error")

  return NextResponse.json(
    { error: { code: "INTERNAL_SERVER_ERROR", message: "Internal server error" } },
    { status: 500 },
  )
}
