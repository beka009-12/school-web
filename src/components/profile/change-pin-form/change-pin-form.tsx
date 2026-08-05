"use client"

import { useState } from "react"
import { useTranslations } from "next-intl"
import type { AxiosError } from "axios"
import { useChangeProfilePin } from "@/src/api/generated/endpoints/profile/profile"
import type { ErrorEnvelope } from "@/src/api/generated/models"
import { PinInput } from "@/src/components/ui/pin-input/PinInput"
import styles from "./change-pin-form.module.scss"

export function ChangePinForm() {
  const t = useTranslations("profile")
  const [currentPin, setCurrentPin] = useState("")
  const [newPin, setNewPin] = useState("")
  const [confirmPin, setConfirmPin] = useState("")
  const [message, setMessage] = useState("")
  const [isError, setIsError] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const changePinMutation = useChangeProfilePin<AxiosError<ErrorEnvelope>>()

  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setMessage("")
    setIsError(false)
    setIsSubmitting(true)

    try {
      await changePinMutation.mutateAsync({ data: { currentPin, newPin, confirmPin } })
      setCurrentPin("")
      setNewPin("")
      setConfirmPin("")
      setMessage(t("pinChanged"))
    } catch (error) {
      const code = (error as AxiosError<ErrorEnvelope>).response?.data.error.code
      setIsError(true)
      setMessage(t(`errors.${code ?? "UNKNOWN"}`))
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <form className={styles.form} onSubmit={submit}>
      <PinInput value={currentPin} onChange={setCurrentPin} label={t("currentPin")} />
      <PinInput value={newPin} onChange={setNewPin} label={t("newPin")} />
      <PinInput value={confirmPin} onChange={setConfirmPin} label={t("confirmPin")} />
      {message && (
        <p className={isError ? styles.error : styles.success} role={isError ? "alert" : "status"}>
          {message}
        </p>
      )}
      <button className={styles.submit} type="submit" disabled={isSubmitting}>
        {isSubmitting ? t("saving") : t("changePin")}
      </button>
    </form>
  )
}
