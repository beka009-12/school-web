"use client"
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip } from "recharts"
import { useTranslations } from "next-intl"
import scss from "./WeekChart.module.scss"

interface WeekDay {
  day: string
  minutes: number
}

interface WeekChartProps {
  weekChart: WeekDay[]
}

const DAY_LABELS = ["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс"]

export function WeekChart({ weekChart }: WeekChartProps) {
  const t = useTranslations("dashboard")

  const data = weekChart.map((d, i) => ({
    name: DAY_LABELS[i] ?? d.day,
    hours: d.minutes ? +(d.minutes / 60).toFixed(1) : 0,
  }))

  return (
    <div className={scss.wrapper}>
      <h3 className={scss.heading}>{t("weekChart")}</h3>
      <div className={scss.chart}>
        <ResponsiveContainer width="100%" height={180}>
          <BarChart data={data} margin={{ top: 4, right: 4, left: -24, bottom: 0 }}>
            <XAxis
              dataKey="name"
              tick={{
                fontSize: 12,
                fill: "var(--color-muted)",
                fontFamily: "var(--font-sans)",
              }}
              axisLine={false}
              tickLine={false}
            />
            <YAxis
              tick={{
                fontSize: 11,
                fill: "var(--color-muted)",
                fontFamily: "var(--font-sans)",
              }}
              axisLine={false}
              tickLine={false}
              unit="ч"
            />
            <Tooltip
              formatter={(value: number) => [`${value}ч`, "Часов"]}
              contentStyle={{
                border: "1px solid var(--color-border)",
                borderRadius: "8px",
                fontFamily: "var(--font-sans)",
                fontSize: "13px",
              }}
            />
            <Bar
              dataKey="hours"
              fill="var(--color-accent)"
              radius={[4, 4, 0, 0]}
              maxBarSize={40}
            />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  )
}
