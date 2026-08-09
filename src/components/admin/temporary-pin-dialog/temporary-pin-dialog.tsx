"use client"

import { useState } from "react"
import { useTranslations } from "next-intl"
import styles from "./temporary-pin-dialog.module.scss"

interface TemporaryPinDialogProps {
  temporaryPin: string
  onClose: () => void
}

export function TemporaryPinDialog({ temporaryPin, onClose }: TemporaryPinDialogProps) {
  const t = useTranslations("teachers")
  const [copyState, setCopyState] = useState<"idle" | "copied" | "failed">("idle")

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(temporaryPin)
      setCopyState("copied")
    } catch {
      setCopyState("failed")
    }
  }

  return (
    <div className={styles.overlay} role="presentation">
      <section className={styles.dialog} role="dialog" aria-modal="true" aria-labelledby="pin-title">
        <span className={styles.mark} aria-hidden="true">!</span>
        <h2 id="pin-title">{t("temporaryPinTitle")}</h2>
        <p>{t("temporaryPinWarning")}</p>
        <code className={styles.pin}>{temporaryPin}</code>
        <button className={styles.copy} type="button" onClick={copy}>
          {t("copyPin")}
        </button>
        <p className={styles.copyState} role="status">
          {copyState === "copied" && t("copied")}
          {copyState === "failed" && t("copyFailed")}
        </p>
        <button className={styles.close} type="button" onClick={onClose}>{t("pinSaved")}</button>
      </section>
    </div>
  )
}
