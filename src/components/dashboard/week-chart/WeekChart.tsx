"use client"
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, Cell } from "recharts"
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

interface TickProps {
  x?: number
  y?: number
  payload?: { value: string; index: number }
}

function XTick({ x, y, payload }: TickProps) {
  if (!payload) return null
  const isWknd = payload.index >= 5
  return (
    <text
      x={x}
      y={(y ?? 0) + 12}
      textAnchor="middle"
      fontSize={12}
      fontFamily="var(--font-sans)"
      fill={isWknd ? "rgba(220,38,38,0.5)" : "var(--color-muted)"}
    >
      {payload.value}
    </text>
  )
}

export function WeekChart({ weekChart }: WeekChartProps) {
  const t = useTranslations("dashboard")

  const data = weekChart.map((d, i) => ({
    name:  DAY_LABELS[i] ?? d.day,
    hours: d.minutes ? +(d.minutes / 60).toFixed(1) : 0,
    wknd:  i >= 5,
  }))

  return (
    <div className={scss.wrapper}>
      <h3 className={scss.heading}>{t("weekChart")}</h3>
      <div className={scss.chart}>
        <ResponsiveContainer width="100%" height={180}>
          <BarChart data={data} margin={{ top: 4, right: 4, left: -24, bottom: 0 }}>
            <XAxis
              dataKey="name"
              tick={<XTick />}
              axisLine={false}
              tickLine={false}
            />
            <YAxis
              tick={{ fontSize: 11, fill: "var(--color-muted)", fontFamily: "var(--font-sans)" }}
              axisLine={false}
              tickLine={false}
              unit="ч"
            />
            <Tooltip
              formatter={(value) => [`${value ?? 0}ч`, "Часов"]}
              contentStyle={{
                border: "1px solid var(--color-border)",
                borderRadius: "8px",
                fontFamily: "var(--font-sans)",
                fontSize: "13px",
              }}
            />
            <Bar dataKey="hours" radius={[4, 4, 0, 0]} maxBarSize={40}>
              {data.map((entry, i) => (
                <Cell
                  key={i}
                  fill={entry.wknd ? "rgba(220,38,38,0.22)" : "var(--color-accent)"}
                />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  )
}
