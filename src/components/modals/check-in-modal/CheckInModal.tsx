"use client"
import { useState, useEffect } from "react"
import { motion } from "motion/react"
import { useTranslations } from "next-intl"
import toast from "react-hot-toast"
import { useQueryClient } from "@tanstack/react-query"
import { format } from "date-fns"
import { ru } from "date-fns/locale"
import { formatInTimeZone } from "date-fns-tz"
import { useCheckIn, getGetAttendanceTodayQueryKey } from "@/src/api/generated/endpoints/attendance/attendance"
import { useUIStore } from "@/src/stores/ui-store"
import { ModalOverlay } from "@/src/components/ui/modal-overlay/ModalOverlay"
import { SCHOOL_TZ } from "@/src/lib/date-helpers"
import { springs } from "@/src/lib/motion-tokens"
import scss from "./CheckInModal.module.scss"

export function CheckInModal() {
  const t          = useTranslations("modals.checkIn")
  const closeModal = useUIStore((s) => s.closeModal)
  const qc         = useQueryClient()
  const { mutateAsync, isPending } = useCheckIn()

  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 1000)
    return () => clearInterval(id)
  }, [])

  const timeStr = formatInTimeZone(now, SCHOOL_TZ, "HH:mm")
  const dateStr = format(now, "EEEE, d MMMM", { locale: ru })

  const handleCheckIn = async () => {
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
            <path d="M5 14.5L11 20.5L23 8" stroke="white" strokeWidth="2.5"
              strokeLinecap="round" strokeLinejoin="round"/>
          </svg>
        </motion.div>

        {/* Time */}
        <div className={scss.timeBlock}>
          <span className={scss.time}>{timeStr}</span>
          <span className={scss.date}>{dateStr}</span>
        </div>

        {/* Label */}
        <p className={scss.subtitle}>{t("subtitle")}</p>

        {/* Button */}
        <motion.button
          className={scss.button}
          disabled={isPending}
          onClick={handleCheckIn}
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
