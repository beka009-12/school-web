"use client"

import { useState, type FormEvent } from "react"
import axios from "axios"
import { AnimatePresence, motion } from "motion/react"
import { useRouter } from "next/navigation"
import { PinInput } from "@/src/components/ui/pin-input/PinInput"
import { springs } from "@/src/lib/motion-tokens"
import scss from "./page.module.scss"

interface PinApiError {
  error?: {
    code?: string
  }
}

export function ChangePinForm() {
  const router = useRouter()
  const [step, setStep] = useState<"current" | "new">("current")
  const [currentPin, setCurrentPin] = useState("")
  const [newPin, setNewPin] = useState("")
  const [confirmPin, setConfirmPin] = useState("")
  const [error, setError] = useState("")
  const [isSubmitting, setIsSubmitting] = useState(false)

  const continueToNewPin = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (currentPin.length !== 4) {
      setError("Введите все четыре цифры PIN-кода")
      return
    }

    setError("")
    setStep("new")
  }

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()

    if (newPin.length !== 4 || confirmPin.length !== 4) {
      setError("Введите все четыре цифры PIN-кода")
      return
    }

    if (newPin !== confirmPin) {
      setError("Новый PIN и подтверждение не совпадают")
      return
    }

    setIsSubmitting(true)
    setError("")
    try {
      await axios.patch("/api/profile/pin", { currentPin, newPin, confirmPin })
      router.replace("/")
      router.refresh()
    } catch (requestError: unknown) {
      const errorCode = axios.isAxiosError<PinApiError>(requestError)
        ? requestError.response?.data.error?.code
        : undefined

      if (errorCode === "INVALID_CURRENT_PIN") {
        setCurrentPin("")
        setStep("current")
        setError("Текущий PIN указан неверно")
      } else {
        setError("Не удалось сохранить PIN. Выберите другую комбинацию")
      }
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <section className={scss.card} aria-labelledby="change-pin-title">
      <div className={scss.brand}>
        <div className={scss.logo}>М</div>
        <span className={scss.appName}>Мектеп</span>
        <span className={scss.tagline}>Защита аккаунта</span>
      </div>

      <div className={scss.intro}>
        <span className={scss.eyebrow}>Первый вход</span>
        <h1 id="change-pin-title">Создайте свой PIN</h1>
        <p>Замените временный PIN перед началом работы.</p>
      </div>

      <div className={scss.progress} aria-label="Шаг смены PIN">
        <span className={scss.progressText}>Шаг {step === "current" ? "1" : "2"} из 2</span>
        <span className={scss.progressTrack}>
          <span className={step === "new" ? scss.progressComplete : ""} />
        </span>
      </div>

      <AnimatePresence mode="wait" initial={false}>
        {step === "current" ? (
          <motion.form
            key="current"
            className={scss.form}
            onSubmit={continueToNewPin}
            initial={{ opacity: 0, x: -14 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -10 }}
            transition={{ duration: .18 }}
          >
            <PinInput
              value={currentPin}
              onChange={setCurrentPin}
              label="Временный PIN"
              error={error || undefined}
              autoFocus
            />
            <motion.button
              type="submit"
              className={scss.primaryButton}
              disabled={currentPin.length !== 4}
              whileTap={{ scale: .98 }}
              transition={springs.snappy}
            >
              Продолжить
            </motion.button>
          </motion.form>
        ) : (
          <motion.form
            key="new"
            className={scss.form}
            onSubmit={submit}
            initial={{ opacity: 0, x: 14 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: 10 }}
            transition={{ duration: .18 }}
          >
            <PinInput value={newPin} onChange={setNewPin} label="Новый PIN" autoFocus />
            <PinInput
              value={confirmPin}
              onChange={setConfirmPin}
              label="Повторите новый PIN"
              error={error || undefined}
            />
            <motion.button
              type="submit"
              className={scss.primaryButton}
              disabled={isSubmitting}
              whileTap={{ scale: .98 }}
              transition={springs.snappy}
            >
              {isSubmitting ? <span className={scss.spinner} aria-label="Сохраняем" /> : "Сохранить PIN"}
            </motion.button>
            <button type="button" className={scss.backButton} onClick={() => {
              setError("")
              setStep("current")
            }}>
              Вернуться назад
            </button>
          </motion.form>
        )}
      </AnimatePresence>
    </section>
  )
}
