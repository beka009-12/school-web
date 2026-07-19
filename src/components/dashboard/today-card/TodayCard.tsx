"use client"
import { useState, useEffect } from "react"
import { useTranslations } from "next-intl"
import { motion } from "motion/react"
import { formatInTimeZone } from "date-fns-tz"
import { differenceInMinutes } from "date-fns"
import { useGetAttendanceToday } from "@/src/api/generated/endpoints/attendance/attendance"
import { useUIStore } from "@/src/stores/ui-store"
import { SCHOOL_TZ } from "@/src/lib/date-helpers"
import { springs } from "@/src/lib/motion-tokens"
import scss from "./TodayCard.module.scss"

const MIN_WORK_MINUTES = 360 // порог полного дня, как на сервере (check-out route)

function durLabel(mins: number): string {
  const h = Math.floor(mins / 60)
  const m = Math.round(mins % 60)
  if (h === 0) return `${m} мин`
  return `${h} ч ${String(m).padStart(2, "0")} м`
}

export function TodayCard() {
  const t         = useTranslations("dashboard")
  const openModal = useUIStore((s) => s.openModal)
  const { data: todayData } = useGetAttendanceToday()

  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 30_000)
    return () => clearInterval(id)
  }, [])

  const rec = todayData?.record
  const checkInAt  = rec?.checkInAt  ? new Date(rec.checkInAt as string)  : null
  const checkOutAt = rec?.checkOutAt ? new Date(rec.checkOutAt as string) : null

  const isOpen   = !!checkInAt && !checkOutAt
  const isClosed = !!checkInAt && !!checkOutAt

  const elapsedMin = isOpen
    ? Math.max(1, differenceInMinutes(now, checkInAt))
    : rec?.workedMinutes ?? (isClosed ? Math.max(1, differenceInMinutes(checkOutAt, checkInAt)) : 0)

  const checkInLabel  = checkInAt  ? formatInTimeZone(checkInAt,  SCHOOL_TZ, "HH:mm") : "—"
  const checkOutLabel = checkOutAt ? formatInTimeZone(checkOutAt, SCHOOL_TZ, "HH:mm") : "—"
  const isShort = isClosed && elapsedMin < MIN_WORK_MINUTES

  return (
    <div className={scss.card}>
      {isOpen && (
        <>
          <div className={scss.statusRow}>
            <span className={scss.pulseDot} />
            <span className={scss.statusLabel}>{t("inSchool")}</span>
            <span className={scss.timeNote}>{t("arrivedAtShort", { time: checkInLabel })}</span>
          </div>
          <div className={scss.big}>{durLabel(elapsedMin)}</div>
          <motion.button
            className={scss.leaveBtn}
            onClick={() => openModal("check-out")}
            whileTap={{ scale: 0.98 }}
            transition={springs.snappy}
          >
            {t("leaveBtn")}
          </motion.button>
        </>
      )}

      {isClosed && (
        <>
          <div className={scss.statusRow}>
            <span className={scss.statusLabel}>✓ {t("dayClosed")}</span>
            {isShort && <span className={scss.shortChip}>{t("shortDay")}</span>}
          </div>
          <div className={scss.big}>{durLabel(elapsedMin)}</div>
          <div className={scss.pair}>
            <div className={scss.pairBox}>
              <span className={scss.pairLabel}>{t("arrival")}</span>
              <span className={scss.pairValue}>{checkInLabel}</span>
            </div>
            <div className={scss.pairBox}>
              <span className={scss.pairLabel}>{t("departure")}</span>
              <span className={scss.pairValue}>{checkOutLabel}</span>
            </div>
          </div>
        </>
      )}

      {!isOpen && !isClosed && (
        <>
          <div className={scss.noneLabel}>{t("today")}</div>
          <div className={scss.bigNone}>
            {todayData?.isWorkingDay === false
              ? todayData?.holidayName ?? t("dayOff")
              : t("markArrival")}
          </div>
        </>
      )}
    </div>
  )
}
