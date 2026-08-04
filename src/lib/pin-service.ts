import bcrypt from "bcryptjs"
import { UserRole } from "@/src/generated/prisma/client"
import { ApiError } from "@/src/lib/api-error"
import type { PinChangeInput } from "@/src/lib/pin-policy"
import { prisma } from "@/src/lib/prisma"
import { issueSession, type SessionData } from "@/src/lib/session"

export interface PinChangeActor {
  userId: string
  sessionVersion: number
}

export interface PinChangeAccount {
  id: string
  pin: string | null
  role: UserRole
  isActive: boolean
  mustChangePin: boolean
  sessionVersion: number
}

export interface PinChangeResult {
  role: UserRole
  sessionVersion: number
}

interface ConditionalPinUpdate {
  userId: string
  expectedSessionVersion: number
  pinHash: string
}

export interface PinChangeRepository {
  findAccount: (userId: string) => Promise<PinChangeAccount | null>
  updatePin: (
    input: ConditionalPinUpdate,
  ) => Promise<(PinChangeResult & { id: string }) | null>
}

export interface PinChangeServiceDependencies {
  runInTransaction: <Result>(
    operation: (repository: PinChangeRepository) => Promise<Result>,
  ) => Promise<Result>
  verifyPin: (pin: string, hash: string) => Promise<boolean>
  hashPin: (pin: string) => Promise<string>
  issueSession: (session: SessionData) => Promise<void>
}

export function createPinChangeService(dependencies: PinChangeServiceDependencies) {
  return async (
    actor: PinChangeActor,
    input: PinChangeInput,
  ): Promise<PinChangeResult> => {
    const updatedUser = await dependencies.runInTransaction(async (repository) => {
      const account = await repository.findAccount(actor.userId)

      if (
        !account ||
        !account.isActive ||
        account.sessionVersion !== actor.sessionVersion
      ) {
        throw new ApiError(401, "UNAUTHORIZED", "Unauthorized")
      }

      const isCurrentPinValid =
        account.pin !== null &&
        (await dependencies.verifyPin(input.currentPin, account.pin))

      if (!isCurrentPinValid) {
        throw new ApiError(400, "INVALID_CURRENT_PIN", "Current PIN is incorrect")
      }

      const newPinHash = await dependencies.hashPin(input.newPin)
      const updatedAccount = await repository.updatePin({
        userId: account.id,
        expectedSessionVersion: account.sessionVersion,
        pinHash: newPinHash,
      })

      if (!updatedAccount) {
        throw new ApiError(401, "UNAUTHORIZED", "Unauthorized")
      }

      return updatedAccount
    })

    await dependencies.issueSession({
      userId: updatedUser.id,
      sessionVersion: updatedUser.sessionVersion,
    })

    return {
      role: updatedUser.role,
      sessionVersion: updatedUser.sessionVersion,
    }
  }
}

export const changePin = createPinChangeService({
  runInTransaction: async <Result>(
    operation: (repository: PinChangeRepository) => Promise<Result>,
  ): Promise<Result> => {
    return prisma.$transaction(async (transaction) => {
      const repository: PinChangeRepository = {
        findAccount: async (userId) => {
          return transaction.user.findUnique({
            where: { id: userId },
            select: {
              id: true,
              pin: true,
              role: true,
              isActive: true,
              mustChangePin: true,
              sessionVersion: true,
            },
          })
        },
        updatePin: async ({ userId, expectedSessionVersion, pinHash }) => {
          const result = await transaction.user.updateMany({
            where: {
              id: userId,
              isActive: true,
              mustChangePin: true,
              sessionVersion: expectedSessionVersion,
            },
            data: {
              pin: pinHash,
              mustChangePin: false,
              sessionVersion: { increment: 1 },
              updatedAt: new Date(),
            },
          })

          if (result.count === 0) return null

          return transaction.user.findUnique({
            where: { id: userId },
            select: {
              id: true,
              role: true,
              sessionVersion: true,
            },
          })
        },
      }

      return operation(repository)
    })
  },
  verifyPin: async (pin, hash) => bcrypt.compare(pin, hash),
  hashPin: async (pin) => bcrypt.hash(pin, 10),
  issueSession,
})
