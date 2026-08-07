"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import axios from "axios"
import { PinInput } from "@/src/components/ui/pin-input/PinInput"
import styles from "./page.module.scss"

interface PinChangeResponse {
  redirectTo: "/" | "/admin"
}

interface PinChangeErrorResponse {
  error?: {
    code?: string
  }
}

function getPinChangeErrorMessage(error: unknown): string {
  if (!axios.isAxiosError<PinChangeErrorResponse>(error)) {
    return "Не удалось изменить PIN. Попробуйте ещё раз."
  }

  const code = error.response?.data.error?.code

  if (code === "INVALID_CURRENT_PIN") {
    return "Текущий PIN указан неверно."
  }

  if (code === "VALIDATION_ERROR") {
    return "Проверьте PIN-коды и повторите попытку."
  }

  if (code === "UNAUTHORIZED" || code === "ACCOUNT_INACTIVE") {
    return "Сессия недействительна. Войдите снова."
  }

  return "Не удалось изменить PIN. Попробуйте ещё раз."
}

export function ChangePinForm() {
  const router = useRouter()
  const [currentPin, setCurrentPin] = useState("")
  const [newPin, setNewPin] = useState("")
  const [confirmPin, setConfirmPin] = useState("")
  const [error, setError] = useState("")
  const [isSubmitting, setIsSubmitting] = useState(false)

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setError("")

    if (currentPin.length !== 4 || newPin.length !== 4 || confirmPin.length !== 4) {
      setError("Все PIN-коды должны состоять из четырёх цифр.")
      return
    }

    if (newPin !== confirmPin) {
      setError("Новый PIN и подтверждение не совпадают.")
      return
    }

    if (currentPin === newPin) {
      setError("Новый PIN должен отличаться от текущего.")
      return
    }

    setIsSubmitting(true)

    try {
      const { data } = await axios.patch<PinChangeResponse>("/api/profile/pin", {
        currentPin,
        newPin,
        confirmPin,
      })

      router.replace(data.redirectTo)
      router.refresh()
    } catch (requestError) {
      setError(getPinChangeErrorMessage(requestError))
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <form className={styles.form} onSubmit={handleSubmit}>
      <PinInput value={currentPin} onChange={setCurrentPin} label="Текущий PIN" />
      <PinInput value={newPin} onChange={setNewPin} label="Новый PIN" />
      <PinInput value={confirmPin} onChange={setConfirmPin} label="Повторите новый PIN" />

      {error && (
        <p className={styles.error} role="alert">
          {error}
        </p>
      )}

      <button className={styles.button} type="submit" disabled={isSubmitting}>
        {isSubmitting ? "Сохраняем…" : "Сохранить новый PIN"}
      </button>
    </form>
  )
}
