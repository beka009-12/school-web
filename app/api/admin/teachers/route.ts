import { NextResponse } from "next/server";
import { Prisma } from "@/src/generated/prisma/client";
import { ApiError, errorResponse } from "@/src/lib/api-error";
import { requireAdmin } from "@/src/lib/auth";
import { assertSameOrigin } from "@/src/lib/origin";
import { createTeacher, listTeachers } from "@/src/features/admin-teachers/teacher-service";
import { teacherInputSchema, teacherListSchema } from "@/src/features/admin-teachers/teacher-schemas";

export async function GET(request: Request) { try { await requireAdmin(); const url = new URL(request.url); const input = teacherListSchema.parse(Object.fromEntries(url.searchParams)); return NextResponse.json(await listTeachers(input.query, input.status, input.cursor)); } catch (error: unknown) { return errorResponse(error); } }
export async function POST(request: Request) { try { assertSameOrigin(request); const admin = await requireAdmin(); const input = teacherInputSchema.parse(await request.json()); return NextResponse.json(await createTeacher(admin.id, input), { status: 201 }); } catch (error: unknown) { if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") return errorResponse(new ApiError(409, "PHONE_CONFLICT", "Phone already exists")); return errorResponse(error); } }
