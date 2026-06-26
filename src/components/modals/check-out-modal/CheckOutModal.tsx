"use client"
import { motion } from "motion/react"
import { useTranslations } from "next-intl"
import toast from "react-hot-toast"
import { useQueryClient } from "@tanstack/react-query"
import { useCheckOut, getGetAttendanceTodayQueryKey } from "@/src/api/generated/endpoints/attendance/attendance"
import { useUIStore } from "@/src/stores/ui-store"
import { ModalOverlay } from "@/src/components/ui/modal-overlay/ModalOverlay"
import { motionTokens, springs } from "@/src/lib/motion-tokens"
import scss from "./CheckOutModal.module.scss"

export function CheckOutModal() {
  const t = useTranslations("modals.checkOut")
  const closeModal = useUIStore((s) => s.closeModal)
  const queryClient = useQueryClient()
  const { mutateAsync, isPending } = useCheckOut()

  const handleCheckOut = async () => {
    try {
      await mutateAsync()
      await queryClient.invalidateQueries({ queryKey: getGetAttendanceTodayQueryKey() })
      toast.success(t("success"))
      closeModal()
    } catch {
      toast.error("Ошибка. Попробуйте ещё раз.")
    }
  }

  return (
    <ModalOverlay onClose={closeModal}>
      <div className={scss.content}>
        <div className={scss.icon}>→</div>
        <h2 className={scss.title}>{t("title")}</h2>
        <p className={scss.subtitle}>{t("subtitle")}</p>
        <motion.button
          className={scss.button}
          disabled={isPending}
          onClick={handleCheckOut}
          whileTap={{ scale: motionTokens.scale.press }}
          transition={springs.snappy}
        >
          {isPending ? "..." : t("button")}
        </motion.button>
      </div>
    </ModalOverlay>
  )
}
