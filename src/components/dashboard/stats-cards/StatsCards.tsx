"use client"
import { useState, useEffect } from "react"
import { motion } from "motion/react"
import { useTranslations } from "next-intl"
import { motionTokens } from "@/src/lib/motion-tokens"
import { motionConfig } from "@/src/lib/motion-config"
import scss from "./StatsCards.module.scss"

interface Stats {
  presentDays: number
  totalMinutes: number
  shortDays: number
  avgArrivalMinutes: number | null
  streak: number
}

interface StatsCardsProps {
  stats: Stats
}

function formatMinutes(minutes: number): string {
  const h = Math.floor(minutes / 60)
  const m = minutes % 60
  return `${h}ч ${m}м`
}

function formatTime(minutes: number | null): string {
  if (minutes === null) return "—"
  const h = Math.floor(minutes / 60)
  const m = minutes % 60
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`
}

const container = {
  hidden: {},
  visible: { transition: { staggerChildren: 0.06 } },
}

const item = {
  hidden: { opacity: 0, y: motionTokens.distance.sm },
  visible: {
    opacity: 1,
    y: 0,
    transition: {
      duration: motionTokens.duration.normal,
      ease: motionTokens.easing.smooth,
    },
  },
}

export function StatsCards({ stats }: StatsCardsProps) {
  const t = useTranslations("dashboard")
  const [mounted, setMounted] = useState(false)
  useEffect(() => setMounted(true), [])

  const cards = [
    { label: t("daysPresent"), value: String(stats.presentDays) },
    { label: t("totalHours"), value: formatMinutes(stats.totalMinutes) },
    { label: t("avgArrival"), value: formatTime(stats.avgArrivalMinutes) },
    { label: t("shortDays"), value: String(stats.shortDays) },
    { label: t("streak"), value: `${stats.streak} д` },
  ]

  const animate = mounted && motionConfig.shouldAnimate()

  if (!animate) {
    return (
      <div className={scss.grid}>
        {cards.map((c) => (
          <div key={c.label} className={scss.card}>
            <span className={scss.value}>{c.value}</span>
            <span className={scss.label}>{c.label}</span>
          </div>
        ))}
      </div>
    )
  }

  return (
    <motion.div
      className={scss.grid}
      variants={container}
      initial="hidden"
      animate="visible"
    >
      {cards.map((c) => (
        <motion.div key={c.label} className={scss.card} variants={item}>
          <span className={scss.value}>{c.value}</span>
          <span className={scss.label}>{c.label}</span>
        </motion.div>
      ))}
    </motion.div>
  )
}
