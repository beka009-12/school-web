"use client"

import { useEffect, useState, type FormEvent } from "react"
import axios from "axios"
import { useTranslations } from "next-intl"
import { PhoneInput } from "@/src/components/ui/phone-input/PhoneInput"
import type { TeacherMutationResponse } from "@/src/features/admin-teachers/teacher-types"
import { normalizePhone } from "@/src/lib/phone"
import scss from "./page.module.scss"

interface CreateTeacherDialogProps {
  open: boolean
  onClose: () => void
  onCreated: () => Promise<void>
}

interface ApiErrorResponse {
  code?: string
  message?: string
}

const INITIAL_FORM = {
  firstName: "",
  lastName: "",
  phone: "+996 ",
}

export function CreateTeacherDialog({ open, onClose, onCreated }: CreateTeacherDialogProps) {
  const t = useTranslations("admin")
  const [form, setForm] = useState(INITIAL_FORM)
  const [temporaryPin, setTemporaryPin] = useState<string | null>(null)
  const [error, setError] = useState("")
  const [submitting, setSubmitting] = useState(false)
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    if (!open) return

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || submitting || temporaryPin) return
      setForm(INITIAL_FORM)
      setError("")
      setCopied(false)
      onClose()
    }

    window.addEventListener("keydown", handleKeyDown)
    return () => window.removeEventListener("keydown", handleKeyDown)
  }, [onClose, open, submitting, temporaryPin])

  if (!open) return null

  const closeDialog = () => {
    if (submitting) return
    setForm(INITIAL_FORM)
    setTemporaryPin(null)
    setError("")
    setCopied(false)
    onClose()
  }

  const createTeacher = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setError("")

    let phone: string
    try {
      phone = normalizePhone(form.phone)
    } catch {
      setError(t("phoneError"))
      return
    }

    setSubmitting(true)
    try {
      const { data } = await axios.post<TeacherMutationResponse>("/api/admin/teachers", {
        ...form,
        phone,
      })
      setTemporaryPin(data.temporaryPin ?? null)
      await onCreated()
    } catch (requestError: unknown) {
      const errorCode = axios.isAxiosError<ApiErrorResponse>(requestError)
        ? requestError.response?.data.code
        : undefined
      setError(errorCode === "PHONE_CONFLICT" ? t("phoneConflict") : t("createTeacherError"))
    } finally {
      setSubmitting(false)
    }
  }

  const copyPin = async () => {
    if (!temporaryPin) return

    try {
      await navigator.clipboard.writeText(temporaryPin)
      setCopied(true)
    } catch {
      setError(t("copyPinError"))
    }
  }

  return (
    <div className={scss.dialogOverlay} onMouseDown={(event) => {
      if (event.target === event.currentTarget && !temporaryPin) closeDialog()
    }}>
      <section
        className={scss.dialog}
        role="dialog"
        aria-modal="true"
        aria-labelledby="create-teacher-title"
      >
        {temporaryPin ? (
          <>
            <div className={scss.dialogStep}>2 / 2</div>
            <span className={scss.dialogEyebrow}>{t("pinShownOnce")}</span>
            <h2 id="create-teacher-title">{t("temporaryPin")}</h2>
            <p className={scss.dialogLead}>{t("temporaryPinHint")}</p>
            <output className={scss.pinOutput} aria-label={t("temporaryPin")}>{temporaryPin}</output>
            {error && <p className={scss.formError} role="alert">{error}</p>}
            <div className={scss.dialogActions}>
              <button type="button" className={scss.secondaryButton} onClick={copyPin}>
                {copied ? t("copied") : t("copyPin")}
              </button>
              <button type="button" className={scss.primaryButton} onClick={closeDialog}>
                {t("done")}
              </button>
            </div>
          </>
        ) : (
          <form onSubmit={createTeacher}>
            <div className={scss.dialogHeader}>
              <div>
                <div className={scss.dialogStep}>1 / 2</div>
                <span className={scss.dialogEyebrow}>{t("teacherAccess")}</span>
                <h2 id="create-teacher-title">{t("newTeacher")}</h2>
              </div>
              <button type="button" className={scss.closeButton} onClick={closeDialog} aria-label={t("close")}>
                ×
              </button>
            </div>
            <p className={scss.dialogLead}>{t("newTeacherHint")}</p>
            <div className={scss.nameFields}>
              <label className={scss.field}>
                <span>{t("lastName")}</span>
                <input
                  value={form.lastName}
                  onChange={(event) => setForm((current) => ({ ...current, lastName: event.target.value }))}
                  autoComplete="family-name"
                  required
                  autoFocus
                />
              </label>
              <label className={scss.field}>
                <span>{t("firstName")}</span>
                <input
                  value={form.firstName}
                  onChange={(event) => setForm((current) => ({ ...current, firstName: event.target.value }))}
                  autoComplete="given-name"
                  required
                />
              </label>
            </div>
            <label className={scss.field}>
              <span>{t("phone")}</span>
              <PhoneInput
                value={form.phone}
                onChange={(phone) => setForm((current) => ({ ...current, phone }))}
              />
            </label>
            {error && <p className={scss.formError} role="alert">{error}</p>}
            <div className={scss.dialogActions}>
              <button type="button" className={scss.secondaryButton} onClick={closeDialog}>
                {t("cancel")}
              </button>
              <button type="submit" className={scss.primaryButton} disabled={submitting}>
                {submitting ? t("creating") : t("createTeacher")}
              </button>
            </div>
          </form>
        )}
      </section>
    </div>
  )
}
