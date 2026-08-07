"use client"
import { useState } from "react"
import { motion } from "motion/react"
import { format, parseISO } from "date-fns"
import { ru } from "date-fns/locale"
import { motionTokens, springs } from "@/src/lib/motion-tokens"
import { buildCsv } from "./excel-export"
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
  const [exportError, setExportError] = useState("")

  const handleDownload = () => {
    setExportError("")

    try {
      const days = data.days ?? []
      const rows = data.rows ?? []

      const header = [
        "Учитель",
        ...days.map((d) => format(parseISO(d), "EEE d.MM", { locale: ru })),
        "Итого",
      ]

      const body = rows.map((row) => [
        row.name ?? "—",
        ...days.map((day) => fmtMinutes(row.days?.[day])),
        fmtMinutes(row.totalMinutes),
      ])

      const blob = new Blob([buildCsv([header, ...body])], {
        type: "text/csv;charset=utf-8",
      })
      const downloadUrl = URL.createObjectURL(blob)
      const anchor = document.createElement("a")
      anchor.href = downloadUrl
      anchor.download = `посещаемость_${data.weekStart ?? ""}_${data.weekEnd ?? ""}.csv`
      anchor.click()
      URL.revokeObjectURL(downloadUrl)
    } catch {
      setExportError("Не удалось создать файл. Попробуйте ещё раз.")
    }
  }

  return (
    <div>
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
      {exportError && <p role="alert">{exportError}</p>}
    </div>
  )
}
