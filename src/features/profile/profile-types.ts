import type { UserRole } from "@/src/generated/prisma/client"

export type ProfileRole = "teacher" | "admin"

export interface ProfileUser {
  id: string
  phone: string
  firstName: string
  lastName: string
  role: ProfileRole
  isActive: boolean
  mustChangePin: boolean
}

export interface ProfileResponse {
  user: ProfileUser
}

export interface ProfileSource {
  id: string
  phone: string
  firstName: string
  lastName: string
  role: UserRole | "TEACHER" | "ADMIN"
  isActive: boolean
  mustChangePin: boolean
}
