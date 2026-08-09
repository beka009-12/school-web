import { prisma } from "@/src/lib/prisma"
import { getTodayRange } from "@/src/lib/date-helpers"
import { createAutoCloseHandler } from "./cron-handler"

export const GET = createAutoCloseHandler({
  getSecret: () => process.env.CRON_SECRET,
  closeOpenAttendance: async () => {
    const { date } = getTodayRange()
    const result = await prisma.attendance.updateMany({
      where: {
        date,
        status: "open",
        checkInAt: { not: null },
        checkOutAt: null,
      },
      data: { status: "no_checkout" },
    })

    return result.count
  },
})
