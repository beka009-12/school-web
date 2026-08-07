"use client"

import { useState } from "react"
import { useTranslations } from "next-intl"
import { PhoneInput, isPhoneComplete } from "@/src/components/ui/phone-input/PhoneInput"
import styles from "./teacher-form.module.scss"

export interface TeacherFormValues {
  phone: string
  firstName: string
  lastName: string
}

interface TeacherFormProps {
  initialValues?: TeacherFormValues
  submitLabel: string
  isSubmitting: boolean
  apiError?: string
  onSubmit: (values: TeacherFormValues) => Promise<unknown>
  onCancel: () => void
}

export function TeacherForm({ initialValues, submitLabel, isSubmitting, apiError, onSubmit, onCancel }: TeacherFormProps) {
  const t = useTranslations("teachers")
  const [phone, setPhone] = useState(initialValues?.phone ?? "")
  const [firstName, setFirstName] = useState(initialValues?.firstName ?? "")
  const [lastName, setLastName] = useState(initialValues?.lastName ?? "")
  const [validationError, setValidationError] = useState("")

  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setValidationError("")
    if (!isPhoneComplete(phone) || !firstName.trim() || !lastName.trim()) {
      setValidationError(t("validationError"))
      return
    }
    await onSubmit({ phone, firstName: firstName.trim(), lastName: lastName.trim() })
  }

  const error = validationError || (apiError === "PHONE_CONFLICT" ? t("phoneConflict") : apiError ? t("saveError") : "")

  return (
    <form className={styles.form} onSubmit={submit}>
      <label>{t("firstName")}<input value={firstName} maxLength={50} onChange={(event) => setFirstName(event.target.value)} /></label>
      <label>{t("lastName")}<input value={lastName} maxLength={50} onChange={(event) => setLastName(event.target.value)} /></label>
      <label>{t("phone")}<PhoneInput value={phone} onChange={setPhone} className={styles.input} /></label>
      {error && <p className={styles.error} role="alert">{error}</p>}
      <div className={styles.actions}>
        <button className={styles.cancel} type="button" disabled={isSubmitting} onClick={onCancel}>{t("cancel")}</button>
        <button className={styles.submit} type="submit" disabled={isSubmitting}>{isSubmitting ? t("saving") : submitLabel}</button>
      </div>
    </form>
  )
}
