"use client"
import { useState } from "react"
import { useTranslations } from "next-intl"
import { motion } from "motion/react"
import { useGetAdminWeek } from "@/src/api/generated/endpoints/admin/admin"
import { WeekTable } from "@/src/components/admin/week-table/WeekTable"
import { ExcelButton } from "@/src/components/admin/excel-button/ExcelButton"
import { Header } from "@/src/components/layout/header/Header"
import { Skeleton } from "@/src/components/ui/skeleton/Skeleton"
import { motionTokens, springs } from "@/src/lib/motion-tokens"
import scss from "./page.module.scss"

export function AdminClient() {
  const t = useTranslations("admin")
  const [offset, setOffset] = useState(0)
  const { data, isLoading } = useGetAdminWeek({ offset })

  return (
    <div className={scss.page}>
      <Header />
      <main className={scss.main}>
        <div className={scss.toolbar}>
          <h1 className={scss.title}>{t("title")}</h1>
          <div className={scss.weekNav}>
            <motion.button
              className={scss.navBtn}
              onClick={() => setOffset((o) => o - 1)}
              whileTap={{ scale: motionTokens.scale.press }}
              transition={springs.snappy}
            >
              {t("prevWeek")}
            </motion.button>
            <span className={scss.weekLabel}>
              {data
                ? `${data.weekStart ?? ""} – ${data.weekEnd ?? ""}`
                : t("week")}
            </span>
            <motion.button
              className={scss.navBtn}
              onClick={() => setOffset((o) => o + 1)}
              disabled={offset >= 0}
              whileTap={{ scale: motionTokens.scale.press }}
              transition={springs.snappy}
            >
              {t("nextWeek")}
            </motion.button>
          </div>
        </div>

        {isLoading ? (
          <Skeleton height="300px" />
        ) : data ? (
          <>
            <WeekTable data={data} />
            <ExcelButton data={data} />
          </>
        ) : null}
      </main>
    </div>
  )
}
