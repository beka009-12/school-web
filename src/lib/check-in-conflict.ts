import { NextResponse } from "next/server"
import { Prisma } from "@/src/generated/prisma/client"

export function checkInConflictResponse(error: unknown): NextResponse | null {
  if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
    return NextResponse.json({ error: "ALREADY_CHECKED_IN" }, { status: 409 })
  }

  return null
}
