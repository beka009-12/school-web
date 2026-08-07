export interface SafeTeacher {
  id: string
  phone: string
  firstName: string
  lastName: string
  role: "teacher"
  isActive: boolean
  mustChangePin: boolean
  createdAt: Date
  updatedAt: Date
}

export interface TeacherListResponse {
  items: SafeTeacher[]
  nextCursor: string | null
}

export interface TeacherTodaySummary {
  checkInAt: Date | null
  checkOutAt: Date | null
  workedMinutes: number | null
  status: string | null
  geoStatus: string | null
}

export interface TeacherThirtyDaySummary {
  presentDays: number
  totalMinutes: number
}

export interface TeacherDetail {
  teacher: SafeTeacher
  today: TeacherTodaySummary | null
  summary30Days: TeacherThirtyDaySummary
}

export interface TemporaryPinResult {
  teacher: SafeTeacher
  temporaryPin: string
}

export interface TeacherAttendanceRecord {
  date: Date
  checkInAt: Date | null
  checkOutAt: Date | null
  workedMinutes: number | null
  status: string
  geoStatus: string | null
  geoDistanceM: number | null
  geoAccuracyM: number | null
}
