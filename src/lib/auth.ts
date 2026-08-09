import { UserRole } from "@/src/generated/prisma/enums";
import { ApiError } from "./api-error";
import { canAccessApp, isSessionValid } from "./auth-policy";
import { prisma } from "./prisma";
import { getSession } from "./session";

export interface AuthenticatedUser {
  id: string;
  phone: string;
  firstName: string;
  lastName: string;
  role: UserRole;
  isActive: boolean;
  mustChangePin: boolean;
  sessionVersion: number;
}

interface RequireUserOptions {
  allowPinChangeRequired?: boolean;
}

export async function requireUser(
  options: RequireUserOptions = {},
): Promise<AuthenticatedUser> {
  const session = await getSession();

  if (!session.userId || !session.sessionVersion) {
    throw new ApiError(401, "UNAUTHORIZED", "Unauthorized");
  }

  const user = await prisma.user.findUnique({
    where: { id: session.userId },
    select: {
      id: true,
      phone: true,
      firstName: true,
      lastName: true,
      role: true,
      isActive: true,
      mustChangePin: true,
      sessionVersion: true,
    },
  });

  if (!user || !isSessionValid(session, user)) {
    session.destroy();
    throw new ApiError(401, "UNAUTHORIZED", "Unauthorized");
  }

  if (!canAccessApp(user, options.allowPinChangeRequired)) {
    throw new ApiError(403, "PIN_CHANGE_REQUIRED", "PIN change required");
  }

  return user;
}

export async function requireAdmin(): Promise<AuthenticatedUser> {
  const user = await requireUser();

  if (user.role !== UserRole.ADMIN) {
    throw new ApiError(403, "FORBIDDEN", "Forbidden");
  }

  return user;
}
