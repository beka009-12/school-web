import { NextResponse } from "next/server";
import { Prisma } from "@/src/generated/prisma/client";
import { ApiError, errorResponse } from "@/src/lib/api-error";
import { requireAdmin } from "@/src/lib/auth";
import { assertSameOrigin } from "@/src/lib/origin";
import { getTeacher, updateTeacher } from "@/src/features/admin-teachers/teacher-service";
import { teacherUpdateSchema } from "@/src/features/admin-teachers/teacher-schemas";
interface Context { params: Promise<{ id: string }> }
export async function GET(_: Request, context: Context) { try { await requireAdmin(); return NextResponse.json({ teacher: await getTeacher((await context.params).id) }); } catch (error: unknown) { return errorResponse(error); } }
export async function PATCH(request: Request, context: Context) { try { assertSameOrigin(request); const admin = await requireAdmin(); const input = teacherUpdateSchema.parse(await request.json()); return NextResponse.json({ teacher: await updateTeacher(admin.id, (await context.params).id, input) }); } catch (error: unknown) { if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") return errorResponse(new ApiError(409, "PHONE_CONFLICT", "Phone already exists")); return errorResponse(error); } }
