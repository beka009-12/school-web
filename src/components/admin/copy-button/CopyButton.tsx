"use client"
import { useState } from "react"
import { motion } from "motion/react"
import { useTranslations } from "next-intl"
import { motionTokens, springs } from "@/src/lib/motion-tokens"
import scss from "./CopyButton.module.scss"

interface CopyRow {
  name?: string
  days?: Record<string, number | null>
  totalMinutes?: number
}

interface CopyButtonProps {
  data: {
    days?: string[]
    rows?: CopyRow[]
  }
}

function fmtMinutes(m: number | null | undefined): string {
  if (m == null) return "—"
  const h = Math.floor(m / 60)
  const min = m % 60
  return min > 0 ? `${h}ч ${min}м` : `${h}ч`
}

export function CopyButton({ data }: CopyButtonProps) {
  const t = useTranslations("admin")
  const [copied, setCopied] = useState(false)

  const handleCopy = async () => {
    const days = data.days ?? []
    const rows = data.rows ?? []
    const header = ["Учитель", ...days, "Итого"].join("\t")
    const lines = rows.map((r) => {
      const dayCells = days.map((d) => fmtMinutes(r.days?.[d]))
      return [r.name ?? "—", ...dayCells, fmtMinutes(r.totalMinutes)].join("\t")
    })
    const tsv = [header, ...lines].join("\n")
    await navigator.clipboard.writeText(tsv)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  return (
    <motion.button
      className={`${scss.btn} ${copied ? scss.copied : ""}`}
      onClick={handleCopy}
      whileTap={{ scale: motionTokens.scale.press }}
      transition={springs.snappy}
    >
      {copied ? t("copied") : t("copyData")}
    </motion.button>
  )
}
