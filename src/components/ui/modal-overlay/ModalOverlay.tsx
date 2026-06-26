"use client"
import { useEffect, useRef } from "react"
import { motion } from "motion/react"
import { motionTokens } from "@/src/lib/motion-tokens"
import scss from "./ModalOverlay.module.scss"

interface ModalOverlayProps {
  onClose: () => void
  children: React.ReactNode
}

export function ModalOverlay({ onClose, children }: ModalOverlayProps) {
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const prev = document.body.style.overflow
    document.body.style.overflow = "hidden"
    return () => {
      document.body.style.overflow = prev
    }
  }, [])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose()
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [onClose])

  return (
    <motion.div
      className={scss.overlay}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{
        duration: motionTokens.duration.fast,
        ease: motionTokens.easing.smooth,
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <motion.div
        ref={ref}
        className={scss.panel}
        role="dialog"
        aria-modal="true"
        initial={{ opacity: 0, scale: 0.95, y: motionTokens.distance.md }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.95, y: motionTokens.distance.sm }}
        transition={{
          duration: motionTokens.duration.normal,
          ease: motionTokens.easing.smooth,
        }}
      >
        {children}
      </motion.div>
    </motion.div>
  )
}
