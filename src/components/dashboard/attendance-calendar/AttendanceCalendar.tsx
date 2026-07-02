"use client"
import { useState, useEffect } from "react"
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

interface CalendarDay {
  date: string
  status: string
  workedMinutes?: number | null
}

interface AttendanceCalendarProps {
  calendar: CalendarDay[]
}

const STATUS_CLS: Record<string, string> = {
  ok:          "barOk",
  short:       "barShort",
  no_checkout: "barNoCheckout",
  open:        "barOpen",
}

export function AttendanceCalendar({ calendar }: AttendanceCalendarProps) {
  const t = useTranslations("dashboard")
  const today     = new Date()
  const [view, setView]       = useState(today)
  const [dir,  setDir]        = useState(0)
  const [mounted, setMounted] = useState(false)
  useEffect(() => setMounted(true), [])

  const monthStart   = startOfMonth(view)
  const monthEnd     = endOfMonth(view)
  const days         = eachDayOfInterval({ start: monthStart, end: monthEnd })
  const startWeekday = (getDay(monthStart) + 6) % 7
  const isThisMonth  = isSameMonth(view, today)

  const calMap = new Map(calendar.map((c) => [c.date, c]))

  const pastDays    = days.filter((d) => d <= today).length
  const trackedDays = days.filter((d) => calMap.has(format(d, "yyyy-MM-dd"))).length
  const pct         = pastDays > 0 ? Math.round((trackedDays / pastDays) * 100) : 0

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

        <div className={scss.progress}>
          <span className={scss.progressLabel}>{trackedDays}/{pastDays}</span>
          <div className={scss.progressTrack}>
            <motion.div
              className={scss.progressFill}
              initial={{ width: 0 }}
              animate={{ width: `${pct}%` }}
              transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1], delay: 0.2 }}
            />
          </div>
        </div>
      </div>

      {/* ── Weekday labels ── */}
      <div className={scss.weekdays}>
        {["Пн","Вт","Ср","Чт","Пт","Сб","Вс"].map((d, i) => (
          <span key={d} className={`${scss.weekday} ${i >= 5 ? scss.weekdayWknd : ""}`}>
            {d}
          </span>
        ))}
      </div>

      {/* ── Grid ── */}
      <div className={scss.grid}>
        {Array.from({ length: startWeekday }).map((_, i) => (
          <div key={`e${i}`} className={scss.cellEmpty} />
        ))}

        {days.map((day) => {
          const key     = format(day, "yyyy-MM-dd")
          const rec     = calMap.get(key)
          const isToday = key === format(today, "yyyy-MM-dd")
          const isFuture = day > today
          const isWknd  = isWeekend(day)

          const barCls = rec ? scss[STATUS_CLS[rec.status] as keyof typeof scss] : undefined

          const hours = rec?.workedMinutes
            ? `${Math.floor(rec.workedMinutes / 60)}ч`
            : null

          return (
            <div
              key={key}
              className={[
                scss.cell,
                isToday  ? scss.cellToday  : "",
                isFuture ? scss.cellFuture : "",
                isWknd   ? scss.cellWknd   : "",
              ].filter(Boolean).join(" ")}
              title={rec?.workedMinutes
                ? `${Math.floor(rec.workedMinutes / 60)}ч ${rec.workedMinutes % 60}м`
                : isToday ? "Сегодня" : ""}
            >
              <span className={scss.dayNum}>{day.getDate()}</span>
              {hours && <span className={scss.dayHours}>{hours}</span>}
              {barCls && <span className={`${scss.bar} ${barCls}`} />}
            </div>
          )
        })}
      </div>

      {/* ── Legend ── */}
      <div className={scss.legend}>
        {[
          { cls: "dotOk",          label: "Полный" },
          { cls: "dotShort",       label: "Короткий" },
          { cls: "dotNoCheckout",  label: "Без выхода" },
          { cls: "dotOpen",        label: "Сейчас" },
        ].map(({ cls, label }) => (
          <span key={cls} className={scss.legendItem}>
            <span className={`${scss.dot} ${scss[cls as keyof typeof scss]}`} />
            {label}
          </span>
        ))}
      </div>
    </div>
  )
}
