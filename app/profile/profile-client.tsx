"use client"

import Link from "next/link"
import { useRouter } from "next/navigation"
import { useState } from "react"
import { useQueryClient } from "@tanstack/react-query"
import axios from "axios"
import { useTranslations } from "next-intl"
import type { ProfileResponse } from "@/src/features/profile/profile-types"
import { ProfileCard } from "@/src/components/profile/profile-card/profile-card"
import { ChangePinForm } from "@/src/components/profile/change-pin-form/change-pin-form"
import styles from "./page.module.scss"

interface ProfileClientProps {
  initialProfile: ProfileResponse
}

export function ProfileClient({ initialProfile }: ProfileClientProps) {
  const t = useTranslations("profile")
  const router = useRouter()
  const queryClient = useQueryClient()
  const [confirmingLogout, setConfirmingLogout] = useState(false)
  const [logoutError, setLogoutError] = useState("")
  const [isLoggingOut, setIsLoggingOut] = useState(false)
  const { user } = initialProfile
  const homePath = user.role === "admin" ? "/admin" : "/"

  const logout = async () => {
    setIsLoggingOut(true)
    setLogoutError("")

    try {
      await axios.post("/api/logout")
      queryClient.clear()
      router.replace("/login")
      router.refresh()
    } catch {
      setLogoutError(t("errors.LOGOUT_FAILED"))
      setIsLoggingOut(false)
    }
  }

  return (
    <main className={styles.page}>
      <div className={styles.shell}>
        <header className={styles.header}>
          <Link className={styles.backLink} href={homePath}>
            <span aria-hidden="true">←</span> {t("back")}
          </Link>
          <div>
            <span className={styles.eyebrow}>{t("account")}</span>
            <h1>{t("title")}</h1>
          </div>
        </header>

        <div className={styles.grid}>
          <ProfileCard
            profile={user}
            labels={{
              teacherRole: t("teacherRole"),
              directorRole: t("directorRole"),
              phone: t("phone"),
              active: t("active"),
            }}
          />

          <section className={styles.securityPanel} aria-labelledby="security-title">
            <div className={styles.sectionHeading}>
              <span className={styles.sectionMark} aria-hidden="true" />
              <div>
                <h2 id="security-title">{t("security")}</h2>
                <p>{t("securityHint")}</p>
              </div>
            </div>

            <ChangePinForm />

            <div className={styles.logoutZone}>
              {!confirmingLogout ? (
                <button
                  className={styles.logoutButton}
                  type="button"
                  onClick={() => setConfirmingLogout(true)}
                >
                  {t("logout")}
                </button>
              ) : (
                <div className={styles.logoutConfirm} role="alertdialog" aria-live="polite">
                  <p>{t("logoutConfirm")}</p>
                  <div className={styles.confirmActions}>
                    <button
                      className={styles.cancelButton}
                      type="button"
                      disabled={isLoggingOut}
                      onClick={() => setConfirmingLogout(false)}
                    >
                      {t("cancel")}
                    </button>
                    <button
                      className={styles.confirmButton}
                      type="button"
                      disabled={isLoggingOut}
                      onClick={logout}
                    >
                      {isLoggingOut ? t("loggingOut") : t("confirmLogout")}
                    </button>
                  </div>
                </div>
              )}
              {logoutError && <p className={styles.error} role="alert">{logoutError}</p>}
            </div>
          </section>
        </div>
      </div>
    </main>
  )
}
