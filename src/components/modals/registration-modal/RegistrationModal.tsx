"use client"
import { useForm } from "react-hook-form"
import { motion } from "motion/react"
import { useTranslations } from "next-intl"
import toast from "react-hot-toast"
import { useRegister } from "@/src/api/generated/endpoints/auth/auth"
import { useUIStore } from "@/src/stores/ui-store"
import { ModalOverlay } from "@/src/components/ui/modal-overlay/ModalOverlay"
import { motionTokens, springs } from "@/src/lib/motion-tokens"
import scss from "./RegistrationModal.module.scss"

interface FormValues {
  phone: string
  firstName: string
  lastName: string
}

export function RegistrationModal() {
  const t = useTranslations("modals.registration")
  const closeModal = useUIStore((s) => s.closeModal)
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<FormValues>()
  const { mutateAsync } = useRegister()

  const onSubmit = async (values: FormValues) => {
    try {
      await mutateAsync({ data: values })
      closeModal()
    } catch {
      toast.error("Ошибка регистрации. Проверьте данные.")
    }
  }

  return (
    <ModalOverlay onClose={closeModal}>
      <h2 className={scss.title}>{t("title")}</h2>
      <form onSubmit={handleSubmit(onSubmit)} className={scss.form}>
        <div className={scss.field}>
          <label className={scss.label}>{t("phone")}</label>
          <input
            className={scss.input}
            type="tel"
            placeholder={t("phonePlaceholder")}
            {...register("phone", { required: true, minLength: 10 })}
          />
          {errors.phone && <span className={scss.error}>Введите номер телефона</span>}
        </div>
        <div className={scss.field}>
          <label className={scss.label}>{t("firstName")}</label>
          <input
            className={scss.input}
            type="text"
            {...register("firstName", { required: true })}
          />
          {errors.firstName && <span className={scss.error}>Введите имя</span>}
        </div>
        <div className={scss.field}>
          <label className={scss.label}>{t("lastName")}</label>
          <input
            className={scss.input}
            type="text"
            {...register("lastName", { required: true })}
          />
          {errors.lastName && <span className={scss.error}>Введите фамилию</span>}
        </div>
        <motion.button
          type="submit"
          className={scss.button}
          disabled={isSubmitting}
          whileTap={{ scale: motionTokens.scale.press }}
          transition={springs.snappy}
        >
          {isSubmitting ? "..." : t("submit")}
        </motion.button>
      </form>
    </ModalOverlay>
  )
}
