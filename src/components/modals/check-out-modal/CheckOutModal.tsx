"use client"
import { useState, useEffect } from "react"
import { motion } from "motion/react"
import { useTranslations } from "next-intl"
import toast from "react-hot-toast"
import { useQueryClient } from "@tanstack/react-query"
import { differenceInMinutes } from "date-fns"
import { formatInTimeZone } from "date-fns-tz"
import {
  useCheckOut,
  useGetAttendanceToday,
  getGetAttendanceTodayQueryKey,
} from "@/src/api/generated/endpoints/attendance/attendance"
import { useUIStore } from "@/src/stores/ui-store"
import { ModalOverlay } from "@/src/components/ui/modal-overlay/ModalOverlay"
import { SCHOOL_TZ } from "@/src/lib/date-helpers"
import { springs } from "@/src/lib/motion-tokens"
import scss from "./CheckOutModal.module.scss"

const MIN_WORK_MINUTES = 360 // порог полного дня, как на сервере (check-out route)

function durLabel(mins: number): string {
  const h = Math.floor(mins / 60)
  const m = Math.round(mins % 60)
  if (h === 0) return `${m} мин`
  return `${h} ч ${String(m).padStart(2, "0")} м`
}

export function CheckOutModal() {
  const t          = useTranslations("modals.checkOut")
  const closeModal = useUIStore((s) => s.closeModal)
  const qc         = useQueryClient()
  const { mutateAsync, isPending } = useCheckOut()
  const { data: todayData } = useGetAttendanceToday()

  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 60_000)
    return () => clearInterval(id)
  }, [])

  const checkInAt = todayData?.record?.checkInAt
    ? new Date(todayData.record.checkInAt as string)
    : null

  const diffMins = checkInAt ? Math.max(1, differenceInMinutes(now, checkInAt)) : 0
  const sinceStr = checkInAt
    ? formatInTimeZone(checkInAt, SCHOOL_TZ, "HH:mm")
    : null
  const isShort  = diffMins > 0 && diffMins < MIN_WORK_MINUTES

  const handleCheckOut = async () => {
    try {
      await mutateAsync()
      await qc.invalidateQueries({ queryKey: getGetAttendanceTodayQueryKey() })
      toast.success(t("success"))
      closeModal()
    } catch {
      toast.error("Ошибка. Попробуйте ещё раз.")
    }
  }

  return (
    <ModalOverlay onClose={closeModal}>
      <div className={scss.content}>

        <div className={scss.head}>
          <span className={scss.title}>{t("confirmTitle")}</span>
          {sinceStr && (
            <span className={scss.sub}>
              {t("arrivedAt", { time: sinceStr })} · {t("inSchoolFor", { elapsed: durLabel(diffMins) })}
            </span>
          )}
        </div>

        {isShort && (
          <div className={scss.warn}>
            {t("shortWarn", { hours: 6 })}
          </div>
        )}

        <motion.button
          className={scss.confirmBtn}
          disabled={isPending}
          onClick={handleCheckOut}
          whileTap={{ scale: 0.98 }}
          transition={springs.snappy}
        >
          {isPending ? <span className={scss.spinner} /> : t("confirmBtn")}
        </motion.button>

        <button className={scss.stayBtn} onClick={closeModal}>
          {t("stayBtn")}
        </button>

      </div>
    </ModalOverlay>
  )
}
