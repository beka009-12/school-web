import bcrypt from "bcryptjs"
import { Prisma, UserRole } from "@/src/generated/prisma/client"
import {
  getEffectiveFailureState,
  isLocked,
  nextFailureState,
  resetFailureState,
  type LoginFailureState,
} from "@/src/lib/login-policy"
import { prisma } from "@/src/lib/prisma"

const DUMMY_PIN_HASH = "$2a$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy"
const MAX_SERIALIZATION_RETRIES = 4

export interface LoginAccount extends LoginFailureState {
  id: string
  phone: string
  pin: string | null
  role: UserRole
  isActive: boolean
  mustChangePin: boolean
  sessionVersion: number
}

export interface SuccessfulLogin {
  id: string
  role: UserRole
  mustChangePin: boolean
  sessionVersion: number
}

export type LoginAttempt =
  | { kind: "invalid" }
  | { kind: "locked" }
  | { kind: "success"; user: SuccessfulLogin }

export interface LoginRepository {
  findAccount: (phone: string) => Promise<LoginAccount | null>
  saveFailureState: (
    input: { userId: string; state: LoginFailureState },
  ) => Promise<LoginAccount | null>
  resetFailureState: (userId: string) => Promise<LoginAccount | null>
}

export interface LoginServiceDependencies {
  runInTransaction: <Result>(
    operation: (repository: LoginRepository) => Promise<Result>,
  ) => Promise<Result>
  verifyPin: (pin: string, hash: string) => Promise<boolean>
  now: () => Date
}

export interface LoginCredentials {
  phone: string
  pin: string
}

function isSerializationConflict(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    error.code === "P2034"
  )
}

export function createLoginService(dependencies: LoginServiceDependencies) {
  return async (credentials: LoginCredentials): Promise<LoginAttempt> => {
    for (let retry = 0; retry <= MAX_SERIALIZATION_RETRIES; retry += 1) {
      try {
        return await dependencies.runInTransaction(async (repository) => {
          const account = await repository.findAccount(credentials.phone)
          const isPinValid = await dependencies.verifyPin(
            credentials.pin,
            account?.pin ?? DUMMY_PIN_HASH,
          )

          if (!account || !account.pin || !isPinValid) {
            if (account) {
              const now = dependencies.now()
              const state = getEffectiveFailureState(account, now)
              await repository.saveFailureState({
                userId: account.id,
                state: nextFailureState(state.failedLoginAttempts, now),
              })
            }

            return { kind: "invalid" }
          }

          if (!account.isActive) return { kind: "invalid" }

          if (isLocked(account.lockedUntil, dependencies.now())) {
            return { kind: "locked" }
          }

          const updatedAccount = await repository.resetFailureState(account.id)

          if (!updatedAccount) return { kind: "invalid" }

          return {
            kind: "success",
            user: {
              id: updatedAccount.id,
              role: updatedAccount.role,
              mustChangePin: updatedAccount.mustChangePin,
              sessionVersion: updatedAccount.sessionVersion,
            },
          }
        })
      } catch (error) {
        if (!isSerializationConflict(error) || retry === MAX_SERIALIZATION_RETRIES) {
          throw error
        }
      }
    }

    throw new Error("Login transaction retry limit reached")
  }
}

export const authenticateLogin = createLoginService({
  runInTransaction: async <Result>(
    operation: (repository: LoginRepository) => Promise<Result>,
  ): Promise<Result> => {
    return prisma.$transaction(
      async (transaction) => {
        const repository: LoginRepository = {
          findAccount: async (phone) => {
            return transaction.user.findUnique({
              where: { phone },
              select: {
                id: true,
                phone: true,
                pin: true,
                role: true,
                isActive: true,
                mustChangePin: true,
                sessionVersion: true,
                failedLoginAttempts: true,
                lockedUntil: true,
              },
            })
          },
          saveFailureState: async ({ userId, state }) => {
            return transaction.user.update({
              where: { id: userId },
              data: state,
              select: {
                id: true,
                phone: true,
                pin: true,
                role: true,
                isActive: true,
                mustChangePin: true,
                sessionVersion: true,
                failedLoginAttempts: true,
                lockedUntil: true,
              },
            })
          },
          resetFailureState: async (userId) => {
            return transaction.user.update({
              where: { id: userId },
              data: resetFailureState(),
              select: {
                id: true,
                phone: true,
                pin: true,
                role: true,
                isActive: true,
                mustChangePin: true,
                sessionVersion: true,
                failedLoginAttempts: true,
                lockedUntil: true,
              },
            })
          },
        }

        return operation(repository)
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    )
  },
  verifyPin: async (pin, hash) => bcrypt.compare(pin, hash),
  now: () => new Date(),
})
