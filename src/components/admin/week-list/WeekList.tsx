"use client"
import Link from "next/link"
import { useTranslations } from "next-intl"
import { AVATAR_PALETTE, fmtH, initialsOf } from "@/src/components/admin/week-table/WeekTable"
import scss from "./WeekList.module.scss"

const MIN_WORK_MINUTES = 360
const MAX_HOURS = 9

interface WeekRow {
  id?: string
  name?: string
  days?: Record<string, number | null>
  openDays?: string[]
  farDays?: string[]
  totalMinutes?: number
}

interface WeekListProps {
  data: {
    days?: string[]
    rows?: WeekRow[]
  }
}

export function WeekList({ data }: WeekListProps) {
  const t = useTranslations("admin")
  const days = data.days ?? []
  const rows = data.rows ?? []

  return (
    <div className={scss.list}>
      {rows.map((row, ri) => {
        const [bg, fg] = AVATAR_PALETTE[ri % AVATAR_PALETTE.length]
        const name = row.name ?? "—"

        const content = (
          <>
            <span className={scss.avatar} style={{ background: bg, color: fg }}>
              {initialsOf(name)}
            </span>
            <div className={scss.body}>
              <span className={scss.name}>{name}</span>
              <div className={scss.minis}>
                {days.map((day) => {
                  const open = row.openDays?.includes(day) ?? false
                  const far  = row.farDays?.includes(day) ?? false
                  const mins = row.days?.[day]
                  const cls = open
                    ? scss.miniOpen
                    : mins == null
                      ? scss.miniNone
                      : mins < MIN_WORK_MINUTES
                        ? scss.miniShort
                        : scss.miniFull
                  const pct = open
                    ? 100
                    : mins == null
                      ? 0
                      : Math.min(100, (mins / 60 / MAX_HOURS) * 100)
                  return (
                    <span
                      key={day}
                      className={`${scss.mini} ${cls} ${far ? scss.miniFar : ""}`}
                      style={{ height: `${pct}%` }}
                    />
                  )
                })}
              </div>
            </div>
            <span className={scss.total}>{fmtH(row.totalMinutes ?? 0)}</span>
            <svg className={scss.arrow} viewBox="0 0 20 20" aria-hidden="true">
              <path d="M4 10h11m-4-4 4 4-4 4" />
            </svg>
          </>
        )

        return row.id ? (
          <Link
            key={row.id}
            href={`/admin/teachers/${row.id}`}
            className={scss.row}
            aria-label={t("openTeacher", { name })}
          >
            {content}
          </Link>
        ) : (
          <div key={ri} className={scss.row}>{content}</div>
        )
      })}
    </div>
  )
}
