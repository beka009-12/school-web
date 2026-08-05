"use client"

import { useState } from "react"
import { useQuery } from "@tanstack/react-query"
import axios from "axios"
import { addDays, format, startOfWeek } from "date-fns"
import { useLocale, useTranslations } from "next-intl"
import styles from "./teacher-attendance.module.scss"

interface AttendanceItem {
  date: string
  checkInAt: string | null
  checkOutAt: string | null
  workedMinutes: number | null
  status: string
  geoStatus: string | null
  geoDistanceM: number | null
  geoAccuracyM: number | null
}

interface TeacherAttendanceProps { teacherId: string }

function time(value: string | null, locale: string): string {
  if (!value) return "—"
  return new Intl.DateTimeFormat(locale, { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Bishkek" }).format(new Date(value))
}

function duration(minutes: number | null): string {
  if (minutes === null) return "—"
  return `${Math.floor(minutes / 60)}ч ${minutes % 60}м`
}

function attendanceStatus(status: string, translate: (key: string) => string): string {
  if (status === "open") return translate("statusOpen")
  if (status === "short") return translate("statusShort")
  if (status === "no_checkout") return translate("statusNoCheckout")
  return translate("statusComplete")
}

export function TeacherAttendance({ teacherId }: TeacherAttendanceProps) {
  const t = useTranslations("teacherDetail")
  const locale = useLocale()
  const [offset, setOffset] = useState(0)
  const base = startOfWeek(addDays(new Date(), offset * 7), { weekStartsOn: 1 })
  const from = format(base, "yyyy-MM-dd")
  const to = format(addDays(base, 6), "yyyy-MM-dd")

  const attendanceQuery = useQuery({
    queryKey: ["teacher-attendance", teacherId, from, to],
    queryFn: async () => (await axios.get<{ items: AttendanceItem[] }>(`/api/admin/teachers/${teacherId}/attendance`, { params: { from, to } })).data,
    retry: false,
  })

  return (
    <section className={styles.panel} aria-labelledby="attendance-title">
      <header><div><h2 id="attendance-title">{t("attendance")}</h2><p>{t("readOnly")}</p></div><div className={styles.nav}><button type="button" onClick={() => setOffset((value) => value - 1)} aria-label={t("prevWeek")}>‹</button><span>{from} — {to}</span><button type="button" disabled={offset >= 0} onClick={() => setOffset((value) => value + 1)} aria-label={t("nextWeek")}>›</button></div></header>
      {attendanceQuery.isLoading && <p className={styles.state}>{t("loading")}</p>}
      {attendanceQuery.isError && <p className={styles.error} role="alert">{t("attendanceError")}</p>}
      {attendanceQuery.data?.items.length === 0 && <p className={styles.state}>{t("noAttendance")}</p>}
      {attendanceQuery.data && attendanceQuery.data.items.length > 0 && (
        <div className={styles.tableWrap}><table><thead><tr><th>{t("date")}</th><th>{t("checkIn")}</th><th>{t("checkOut")}</th><th>{t("worked")}</th><th>{t("status")}</th><th>{t("geo")}</th></tr></thead><tbody>{attendanceQuery.data.items.map((item) => <tr key={item.date}><td>{new Intl.DateTimeFormat(locale, { day: "2-digit", month: "short", timeZone: "UTC" }).format(new Date(item.date))}</td><td>{time(item.checkInAt, locale)}</td><td>{time(item.checkOutAt, locale)}</td><td>{duration(item.workedMinutes)}</td><td>{attendanceStatus(item.status, t)}</td><td><span className={item.geoStatus === "ok" ? styles.geoOk : styles.geoNone}>{item.geoStatus === "ok" ? t("geoOk") : t("geoNone")}</span></td></tr>)}</tbody></table></div>
      )}
    </section>
  )
}
