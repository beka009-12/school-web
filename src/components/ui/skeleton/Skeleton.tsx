"use client"
import { motion } from "motion/react"
import { motionConfig } from "@/src/lib/motion-config"
import scss from "./Skeleton.module.scss"

interface SkeletonProps {
  width?: string
  height?: string
  className?: string
}

export function Skeleton({ width = "100%", height = "20px", className }: SkeletonProps) {
  const animate = motionConfig.shouldAnimate()

  if (!animate) {
    return (
      <div
        className={`${scss.skeleton} ${className ?? ""}`}
        style={{ width, height }}
      />
    )
  }

  return (
    <motion.div
      className={`${scss.skeleton} ${className ?? ""}`}
      style={{ width, height }}
      animate={{ opacity: [0.5, 1, 0.5] }}
      transition={{ duration: 1.5, repeat: Infinity, ease: "easeInOut" }}
    />
  )
}
