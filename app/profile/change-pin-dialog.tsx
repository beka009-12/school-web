"use client"

import { useEffect, useState, type FormEvent } from "react"
import axios from "axios"
import { useTranslations } from "next-intl"
import { PinInput } from "@/src/components/ui/pin-input/PinInput"
import scss from "./page.module.scss"

interface ChangePinDialogProps {
  open: boolean
  onClose: () => void
}

type DialogStep = "current" | "new" | "success"

const EMPTY_PINS = {
  currentPin: "",
  newPin: "",
  confirmPin: "",
}

export function ChangePinDialog({ open, onClose }: ChangePinDialogProps) {
  const t = useTranslations("profile")
  const [step, setStep] = useState<DialogStep>("current")
  const [pins, setPins] = useState(EMPTY_PINS)
  const [error, setError] = useState("")
  const [isSubmitting, setIsSubmitting] = useState(false)

  useEffect(() => {
    if (!open) return

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || isSubmitting) return
      setStep("current")
      setPins(EMPTY_PINS)
      setError("")
      onClose()
    }

    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = "hidden"
    window.addEventListener("keydown", handleKeyDown)

    return () => {
      document.body.style.overflow = previousOverflow
      window.removeEventListener("keydown", handleKeyDown)
    }
  }, [isSubmitting, onClose, open])

  if (!open) return null

  const closeDialog = () => {
    if (isSubmitting) return
    setStep("current")
    setPins(EMPTY_PINS)
    setError("")
    onClose()
  }

  const continueToNewPin = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (pins.currentPin.length !== 4) {
      setError(t("pinLengthError"))
      return
    }

    setError("")
    setStep("new")
  }

  const changePin = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()

    if (pins.newPin.length !== 4 || pins.confirmPin.length !== 4) {
      setError(t("pinLengthError"))
      return
    }

    if (pins.newPin !== pins.confirmPin) {
      setError(t("pinMismatch"))
      return
    }

    setIsSubmitting(true)
    setError("")
    try {
      await axios.patch("/api/profile/pin", pins)
      setStep("success")
      setPins(EMPTY_PINS)
    } catch {
      setStep("current")
      setPins(EMPTY_PINS)
      setError(t("pinError"))
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div
      className={scss.pinDialogOverlay}
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) closeDialog()
      }}
    >
      <section
        className={scss.pinDialog}
        role="dialog"
        aria-modal="true"
        aria-labelledby="change-pin-title"
      >
        {step !== "success" && (
          <header className={scss.pinDialogHeader}>
            <div>
              <span className={scss.pinStep}>{step === "current" ? t("stepOne") : t("stepTwo")}</span>
              <h2 id="change-pin-title">{step === "current" ? t("currentPinTitle") : t("newPinTitle")}</h2>
            </div>
            <button type="button" className={scss.pinDialogClose} onClick={closeDialog} aria-label={t("close")}>
              <svg viewBox="0 0 20 20" aria-hidden="true">
                <path d="m5 5 10 10M15 5 5 15" />
              </svg>
            </button>
          </header>
        )}

        {step !== "success" && (
          <span className={scss.pinProgress} aria-hidden="true">
            <span className={step === "new" ? scss.pinProgressComplete : ""} />
          </span>
        )}

        {step === "current" && (
          <form className={scss.pinForm} onSubmit={continueToNewPin}>
            <p>{t("currentPinHint")}</p>
            <PinInput
              label={t("currentPin")}
              value={pins.currentPin}
              onChange={(currentPin) => setPins((current) => ({ ...current, currentPin }))}
              error={error || undefined}
              autoFocus
            />
            <button type="submit" className={scss.pinPrimaryButton} disabled={pins.currentPin.length !== 4}>
              {t("continue")}
            </button>
          </form>
        )}

        {step === "new" && (
          <form className={scss.pinForm} onSubmit={changePin}>
            <p>{t("newPinHint")}</p>
            <PinInput
              label={t("newPin")}
              value={pins.newPin}
              onChange={(newPin) => setPins((current) => ({ ...current, newPin }))}
              autoFocus
            />
            <PinInput
              label={t("confirmPin")}
              value={pins.confirmPin}
              onChange={(confirmPin) => setPins((current) => ({ ...current, confirmPin }))}
              error={error || undefined}
            />
            <div className={scss.pinDialogActions}>
              <button type="button" className={scss.pinSecondaryButton} onClick={() => {
                setError("")
                setStep("current")
              }}>
                {t("backStep")}
              </button>
              <button type="submit" className={scss.pinPrimaryButton} disabled={isSubmitting}>
                {isSubmitting ? t("saving") : t("savePin")}
              </button>
            </div>
          </form>
        )}

        {step === "success" && (
          <div className={scss.pinSuccess} role="status" aria-live="polite">
            <span className={scss.successIcon} aria-hidden="true">
              <svg viewBox="0 0 24 24">
                <path d="m6.5 12.5 3.4 3.4 7.6-8" />
              </svg>
            </span>
            <h2 id="change-pin-title">{t("pinChanged")}</h2>
            <p>{t("pinChangedHint")}</p>
            <button type="button" className={scss.pinPrimaryButton} onClick={closeDialog}>
              {t("done")}
            </button>
          </div>
        )}
      </section>
    </div>
  )
}
