"use client"
import { useTranslations } from "next-intl"
import { format, startOfMonth, endOfMonth, eachDayOfInterval, getDay } from "date-fns"
import scss from "./AttendanceCalendar.module.scss"

interface CalendarDay {
  date: string
  status: string
  workedMinutes?: number | null
}

interface AttendanceCalendarProps {
  calendar: CalendarDay[]
}

const STATUS_CLASS: Record<string, string> = {
  ok: "dayOk",
  short: "dayShort",
  no_checkout: "dayNoCheckout",
  open: "dayOpen",
}

export function AttendanceCalendar({ calendar }: AttendanceCalendarProps) {
  const t = useTranslations("dashboard")
  const today = new Date()
  const monthStart = startOfMonth(today)
  const monthEnd = endOfMonth(today)
  const days = eachDayOfInterval({ start: monthStart, end: monthEnd })
  const startWeekday = (getDay(monthStart) + 6) % 7 // Mon=0

  const calendarMap = new Map(calendar.map((c) => [c.date, c]))

  return (
    <div className={scss.wrapper}>
      <h3 className={scss.heading}>{t("calendar")}</h3>
      <div className={scss.weekdays}>
        {["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс"].map((d) => (
          <span key={d} className={scss.weekday}>{d}</span>
        ))}
      </div>
      <div className={scss.grid}>
        {Array.from({ length: startWeekday }).map((_, i) => (
          <div key={`empty-${i}`} className={scss.dayEmpty} />
        ))}
        {days.map((day) => {
          const key = format(day, "yyyy-MM-dd")
          const rec = calendarMap.get(key)
          const isToday = key === format(today, "yyyy-MM-dd")
          const statusKey = rec ? STATUS_CLASS[rec.status] : ""
          return (
            <div
              key={key}
              className={[
                scss.day,
                statusKey ? scss[statusKey as keyof typeof scss] : "",
                isToday ? scss.dayToday : "",
              ]
                .filter(Boolean)
                .join(" ")}
              title={rec?.workedMinutes ? `${Math.floor(rec.workedMinutes / 60)}ч` : ""}
            >
              {day.getDate()}
            </div>
          )
        })}
      </div>
      <div className={scss.legend}>
        <span className={scss.legendItem}>
          <span className={`${scss.dot} ${scss.dotOk}`} />
          Полный день
        </span>
        <span className={scss.legendItem}>
          <span className={`${scss.dot} ${scss.dotShort}`} />
          Короткий
        </span>
        <span className={scss.legendItem}>
          <span className={`${scss.dot} ${scss.dotNoCheckout}`} />
          Не отмечен
        </span>
      </div>
    </div>
  )
}
