"use client"
import * as XLSX from "xlsx"
import { motion } from "motion/react"
import { format, parseISO } from "date-fns"
import { ru } from "date-fns/locale"
import { motionTokens, springs } from "@/src/lib/motion-tokens"
import scss from "./ExcelButton.module.scss"

interface ExcelRow {
  name?: string
  days?: Record<string, number | null>
  totalMinutes?: number
}

interface ExcelButtonProps {
  data: {
    weekStart?: string
    weekEnd?: string
    days?: string[]
    rows?: ExcelRow[]
  }
}

function fmtMinutes(m: number | null | undefined): string {
  if (m == null) return "—"
  const h = Math.floor(m / 60)
  const min = m % 60
  return min > 0 ? `${h}ч ${min}м` : `${h}ч`
}

export function ExcelButton({ data }: ExcelButtonProps) {
  const handleDownload = () => {
    const days = data.days ?? []
    const rows = data.rows ?? []

    const header = [
      "Учитель",
      ...days.map((d) => format(parseISO(d), "EEE d.MM", { locale: ru })),
      "Итого",
    ]

    const body = rows.map((r) => [
      r.name ?? "—",
      ...days.map((d) => fmtMinutes(r.days?.[d])),
      fmtMinutes(r.totalMinutes),
    ])

    const ws = XLSX.utils.aoa_to_sheet([header, ...body])

    // Ширина колонок: имя пошире, дни поуже
    ws["!cols"] = [
      { wch: 24 },
      ...days.map(() => ({ wch: 10 })),
      { wch: 10 },
    ]

    const wb = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(wb, ws, "Посещаемость")

    const fileName = `посещаемость_${data.weekStart ?? ""}_${data.weekEnd ?? ""}.xlsx`
    XLSX.writeFile(wb, fileName)
  }

  return (
    <motion.button
      className={scss.btn}
      onClick={handleDownload}
      whileTap={{ scale: motionTokens.scale.press }}
      transition={springs.snappy}
    >
      <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden>
        <path
          d="M8 1.5v8m0 0L5 6.5m3 3l3-3M2.5 11v2A1.5 1.5 0 004 14.5h8a1.5 1.5 0 001.5-1.5v-2"
          stroke="currentColor"
          strokeWidth="1.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      Скачать Excel
    </motion.button>
  )
}
