import { format } from "date-fns-tz"

export const SCHOOL_TZ = "Asia/Bishkek"

export function getTodayRange() {
  const todayStr = format(new Date(), "yyyy-MM-dd", { timeZone: SCHOOL_TZ })
  const date = new Date(`${todayStr}T00:00:00.000Z`)
  return {
    date,
    gte: date,
    lte: new Date(`${todayStr}T23:59:59.999Z`),
  }
}
