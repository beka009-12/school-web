import { toZonedTime } from "date-fns-tz"
import { startOfDay, endOfDay } from "date-fns"

export const SCHOOL_TZ = "Asia/Bishkek"

export function getTodayRange() {
  const now = new Date()
  const zonedNow = toZonedTime(now, SCHOOL_TZ)
  const dayStart = startOfDay(zonedNow)
  const dayEnd = endOfDay(zonedNow)

  return {
    date: dayStart,
    gte: dayStart,
    lte: dayEnd,
  }
}
