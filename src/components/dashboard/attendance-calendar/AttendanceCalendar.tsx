"use client"
import { useState } from "react"
import { motion, AnimatePresence } from "motion/react"
import { useTranslations } from "next-intl"
import {
  format,
  startOfMonth,
  endOfMonth,
  eachDayOfInterval,
  getDay,
  addMonths,
  subMonths,
  isSameMonth,
  isWeekend,
} from "date-fns"
import { ru } from "date-fns/locale"
import scss from "./AttendanceCalendar.module.scss"

const MIN_WORK_MINUTES = 360

interface CalendarDay {
  date: string
  status: string
  workedMinutes?: number | null
}

interface AttendanceCalendarProps {
  calendar: CalendarDay[]
}

function fmtH(minutes: number): string {
  return (Math.round((minutes / 60) * 10) / 10).toFixed(1).replace(".", ",")
}

export function AttendanceCalendar({ calendar }: AttendanceCalendarProps) {
  const t = useTranslations("dashboard")
  const today     = new Date()
  const [view, setView] = useState(today)
  const [dir,  setDir]  = useState(0)

  const monthStart   = startOfMonth(view)
  const monthEnd     = endOfMonth(view)
  const days         = eachDayOfInterval({ start: monthStart, end: monthEnd })
  const startWeekday = (getDay(monthStart) + 6) % 7
  const isThisMonth  = isSameMonth(view, today)

  const calMap = new Map(calendar.map((c) => [c.date, c]))

  const goBack = () => { setDir(-1); setView((v) => subMonths(v, 1)) }
  const goFwd  = () => { if (isThisMonth) return; setDir(1); setView((v) => addMonths(v, 1)) }

  const monthLabel = format(view, "LLLL yyyy", { locale: ru })

  return (
    <div className={scss.wrapper}>

      {/* ── Header ── */}
      <div className={scss.header}>
        <div className={scss.monthNav}>
          <button className={scss.navBtn} onClick={goBack} aria-label="Назад">
            <svg width="12" height="12" viewBox="0 0 12 12" fill="none">
              <path d="M8 10L4 6l4-4" stroke="currentColor" strokeWidth="1.5"
                strokeLinecap="round" strokeLinejoin="round"/>
            </svg>
          </button>

          <AnimatePresence mode="wait" custom={dir}>
            <motion.span
              key={monthLabel}
              className={scss.monthLabel}
              custom={dir}
              variants={{
                enter:  (d: number) => ({ opacity: 0, x: d < 0 ? 8 : -8 }),
                center: { opacity: 1, x: 0 },
                exit:   (d: number) => ({ opacity: 0, x: d < 0 ? -8 : 8 }),
              }}
              initial="enter"
              animate="center"
              exit="exit"
              transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
            >
              {monthLabel}
            </motion.span>
          </AnimatePresence>

          <button
            className={`${scss.navBtn} ${isThisMonth ? scss.navDisabled : ""}`}
            onClick={goFwd}
            disabled={isThisMonth}
            aria-label="Вперёд"
          >
            <svg width="12" height="12" viewBox="0 0 12 12" fill="none">
              <path d="M4 2l4 4-4 4" stroke="currentColor" strokeWidth="1.5"
                strokeLinecap="round" strokeLinejoin="round"/>
            </svg>
          </button>
        </div>

        <span className={scss.hint}>6 ч — {t("legendFull").toLowerCase()}</span>
      </div>

      {/* ── Weekday labels ── */}
      <div className={scss.weekdays}>
        {["Пн","Вт","Ср","Чт","Пт","Сб","Вс"].map((d) => (
          <span key={d} className={scss.weekday}>{d}</span>
        ))}
      </div>

      {/* ── Grid ── */}
      <div className={scss.grid}>
        {Array.from({ length: startWeekday }).map((_, i) => (
          <div key={`e${i}`} className={scss.cellEmpty} />
        ))}

        {days.map((day) => {
          const key      = format(day, "yyyy-MM-dd")
          const rec      = calMap.get(key)
          const isToday  = key === format(today, "yyyy-MM-dd")
          const isFuture = day > today
          const isWknd   = isWeekend(day)

          let stateCls = ""
          let sub: string | null = null

          if (rec) {
            const mins = rec.workedMinutes ?? 0
            if (rec.status === "open") {
              stateCls = scss.cellFull
              sub = t("today").toLowerCase()
            } else if (rec.status === "ok" && mins >= MIN_WORK_MINUTES) {
              stateCls = scss.cellFull
              sub = fmtH(mins)
            } else {
              stateCls = scss.cellShort
              sub = mins ? fmtH(mins) : null
            }
          } else if (isWknd) {
            stateCls = scss.cellWknd
          } else if (isFuture) {
            stateCls = scss.cellFuture
          } else if (isToday) {
            stateCls = scss.cellPending
            sub = t("today").toLowerCase()
          } else {
            stateCls = scss.cellMissed
          }

          return (
            <div
              key={key}
              className={[scss.cell, stateCls, isToday ? scss.cellToday : ""]
                .filter(Boolean).join(" ")}
              title={rec?.workedMinutes
                ? `${Math.floor(rec.workedMinutes / 60)}ч ${rec.workedMinutes % 60}м`
                : isToday ? t("today") : ""}
            >
              <span className={scss.dayNum}>{day.getDate()}</span>
              {sub && <span className={scss.daySub}>{sub}</span>}
            </div>
          )
        })}
      </div>

      {/* ── Legend ── */}
      <div className={scss.legend}>
        {[
          { cls: scss.dotFull,  label: t("legendFull") },
          { cls: scss.dotShort, label: t("legendShort") },
          { cls: scss.dotWknd,  label: t("legendWknd") },
        ].map(({ cls, label }) => (
          <span key={label} className={scss.legendItem}>
            <span className={`${scss.dot} ${cls}`} />
            {label}
          </span>
        ))}
      </div>
    </div>
  )
}
