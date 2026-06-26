"use client"
import { useTranslations, useLocale } from "next-intl"
import { motion } from "motion/react"
import { motionTokens, springs } from "@/src/lib/motion-tokens"
import scss from "./Header.module.scss"

export function Header() {
  const t = useTranslations("common")
  const locale = useLocale()

  const switchLocale = () => {
    const next = locale === "ru" ? "ky" : "ru"
    document.cookie = `NEXT_LOCALE=${next};path=/;max-age=31536000`
    window.location.reload()
  }

  return (
    <header className={scss.header}>
      <span className={scss.brand}>{t("appName")}</span>
      <motion.button
        className={scss.langBtn}
        onClick={switchLocale}
        whileTap={{ scale: motionTokens.scale.press }}
        transition={springs.snappy}
      >
        {locale === "ru" ? t("ky") : t("ru")}
      </motion.button>
    </header>
  )
}
