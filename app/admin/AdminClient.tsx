"use client"
import { useState } from "react"
import { useTranslations } from "next-intl"
import Link from "next/link"
import { parseISO, format, isSameMonth } from "date-fns"
import { ru } from "date-fns/locale"
import { useGetAdminWeek } from "@/src/api/generated/endpoints/admin/admin"
import { useMe } from "@/src/api/use-me"
import { WeekTable } from "@/src/components/admin/week-table/WeekTable"
import { WeekList } from "@/src/components/admin/week-list/WeekList"
import { ExcelButton } from "@/src/components/admin/excel-button/ExcelButton"
import { Skeleton } from "@/src/components/ui/skeleton/Skeleton"
import { CreateTeacherDialog } from "./create-teacher-dialog"
import scss from "./page.module.scss"

function weekLabel(start?: string, end?: string): string {
  if (!start || !end) return ""
  const s = parseISO(start)
  const e = parseISO(end)
  return isSameMonth(s, e)
    ? `${format(s, "d")} — ${format(e, "d MMMM", { locale: ru })}`
    : `${format(s, "d MMM", { locale: ru })} — ${format(e, "d MMM", { locale: ru })}`
}

export function AdminClient() {
  const t = useTranslations("admin")
  const profileT = useTranslations("profile")
  const [offset, setOffset] = useState(0)
  const [showCreateTeacher, setShowCreateTeacher] = useState(false)
  const { data, isLoading, refetch } = useGetAdminWeek({ offset })
  const { data: meData } = useMe()

  const user = meData?.user
  const initials = user
    ? `${user.firstName[0]}${user.lastName[0]}`.toUpperCase()
    : "—"

  return (
    <div className={scss.page}>
      {/* ── Topbar ── */}
      <div className={scss.topbar}>
        <span className={scss.logoSquare} />
        <span className={scss.brand}>Мектеп</span>
        <span className={scss.school}>{t("school")}</span>
        <div className={scss.tbRight}>
          {user && (
            <span className={scss.userInfo}>
              {user.firstName} {user.lastName} · {t("role")}
            </span>
          )}
          <Link href="/profile" className={scss.avatar} aria-label={profileT("openProfile")}>{initials}</Link>
        </div>
      </div>

      <main className={scss.main}>
        <div className={scss.pageHeading}>
          <div>
            <span className={scss.eyebrow}>{t("attendance")}</span>
            <h1>{t("teamToday")}</h1>
            <p>{t("teamTodayHint")}</p>
          </div>
          <button className={scss.addTeacherButton} onClick={() => setShowCreateTeacher(true)}>
            <span aria-hidden="true">+</span>
            {t("addTeacher")}
          </button>
        </div>
        {/* ── Week switcher + export ── */}
        <div className={scss.toolbar}>
          <div className={scss.weekNav}>
            <button
              className={scss.navBtn}
              onClick={() => setOffset((o) => o - 1)}
              aria-label={t("prevWeek")}
            >
              ‹
            </button>
            <span className={scss.weekLabel}>
              {data ? weekLabel(data.weekStart, data.weekEnd) : t("week")}
            </span>
            <button
              className={scss.navBtn}
              onClick={() => setOffset((o) => o + 1)}
              disabled={offset >= 0}
              aria-label={t("nextWeek")}
            >
              ›
            </button>
          </div>

          {offset === 0 && (
            <span className={scss.currentChip}>{t("currentWeek")}</span>
          )}

          <div className={scss.actions}>
            {data && <ExcelButton data={data} />}
          </div>
        </div>

        {isLoading ? (
          <Skeleton height="300px" />
        ) : data ? (
          <>
            <WeekTable data={data} />
            <WeekList data={data} />

            {/* ── Legend ── */}
            <div className={scss.legend}>
              <span className={scss.legendItem}>
                <span className={scss.pulseDot} />
                {t("legendInSchool")}
              </span>
              <span className={scss.legendItem}>
                <span className={scss.shortBox} />
                {t("legendShort")}
              </span>
              <span className={scss.legendItem}>{t("legendNone")}</span>
              <span className={scss.legendNote}>{t("excelNote")}</span>
            </div>
          </>
        ) : null}
      </main>
      <CreateTeacherDialog
        open={showCreateTeacher}
        onClose={() => setShowCreateTeacher(false)}
        onCreated={async () => {
          await refetch()
        }}
      />
    </div>
  )
}
