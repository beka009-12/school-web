"use client"
import { useTranslations } from "next-intl"
import scss from "./WeekChart.module.scss"

const MIN_WORK_MINUTES = 360
const MAX_HOURS = 9

interface WeekDay {
  day: string
  minutes: number
}

interface WeekChartProps {
  weekChart: WeekDay[]
}

const DAY_LABELS = ["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс"]

function fmtH(minutes: number): string {
  return (Math.round((minutes / 60) * 10) / 10).toFixed(1).replace(".", ",")
}

export function WeekChart({ weekChart }: WeekChartProps) {
  const t = useTranslations("dashboard")

  const bars = weekChart.map((d, i) => {
    const empty = !d.minutes
    const short = !empty && d.minutes < MIN_WORK_MINUTES
    return {
      day:   DAY_LABELS[i] ?? d.day,
      label: empty ? "" : fmtH(d.minutes),
      pct:   empty ? 0 : Math.min(100, (d.minutes / 60 / MAX_HOURS) * 100),
      cls:   empty ? scss.barEmpty : short ? scss.barShort : scss.barFull,
      lblCls: short ? scss.labelShort : scss.labelFull,
    }
  })

  return (
    <div className={scss.wrapper}>
      <div className={scss.head}>
        <span className={scss.heading}>{t("weekChart")}</span>
        <span className={scss.hint}>{t("hoursPerDay")}</span>
      </div>
      <div className={scss.chart}>
        {bars.map((b, i) => (
          <div key={i} className={scss.col}>
            <span className={`${scss.value} ${b.lblCls}`}>{b.label}</span>
            <div
              className={`${scss.bar} ${b.cls}`}
              style={{ height: `${b.pct}%` }}
            />
            <span className={scss.day}>{b.day}</span>
          </div>
        ))}
      </div>
    </div>
  )
}
