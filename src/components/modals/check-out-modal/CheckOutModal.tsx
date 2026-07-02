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

  const checkInAt  = todayData?.record?.checkInAt
    ? new Date(todayData.record.checkInAt as string)
    : null

  const diffMins   = checkInAt ? differenceInMinutes(now, checkInAt) : 0
  const h          = Math.floor(diffMins / 60)
  const m          = diffMins % 60
  const sinceStr   = checkInAt
    ? formatInTimeZone(checkInAt, SCHOOL_TZ, "HH:mm")
    : null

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

        {/* Icon */}
        <motion.div
          className={scss.iconWrap}
          initial={{ scale: 0.5, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={springs.gentle}
        >
          <svg width="28" height="28" viewBox="0 0 28 28" fill="none">
            <path d="M11 7H7a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-4"
              stroke="white" strokeWidth="2" strokeLinecap="round"/>
            <path d="M17 7h4m0 0v4m0-4L13 17"
              stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
          </svg>
        </motion.div>

        {/* Duration */}
        {diffMins > 0 ? (
          <div className={scss.durationBlock}>
            <span className={scss.durationLabel}>Вы в школе уже</span>
            <span className={scss.duration}>
              {h > 0 && <><span>{h}</span><em>ч</em></>}
              {" "}
              <span>{m}</span><em>м</em>
            </span>
            {sinceStr && (
              <span className={scss.since}>с {sinceStr}</span>
            )}
          </div>
        ) : (
          <div className={scss.durationBlock}>
            <span className={scss.durationLabel}>{t("subtitle")}</span>
          </div>
        )}

        {/* Button */}
        <motion.button
          className={scss.button}
          disabled={isPending}
          onClick={handleCheckOut}
          whileTap={{ scale: 0.97 }}
          transition={springs.snappy}
        >
          {isPending
            ? <span className={scss.spinner} />
            : t("button")}
        </motion.button>

      </div>
    </ModalOverlay>
  )
}
