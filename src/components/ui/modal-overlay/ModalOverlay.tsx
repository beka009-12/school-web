"use client"
import { useEffect } from "react"
import { motion } from "motion/react"
import { motionTokens } from "@/src/lib/motion-tokens"
import scss from "./ModalOverlay.module.scss"

interface ModalOverlayProps {
  onClose: () => void
  children: React.ReactNode
}

export function ModalOverlay({ onClose, children }: ModalOverlayProps) {
  useEffect(() => {
    const prev = document.body.style.overflow
    document.body.style.overflow = "hidden"
    return () => { document.body.style.overflow = prev }
  }, [])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose() }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [onClose])

  return (
    <motion.div
      className={scss.overlay}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: motionTokens.duration.fast, ease: motionTokens.easing.smooth }}
      onClick={onClose}
    >
      <motion.div
        className={scss.panel}
        role="dialog"
        aria-modal="true"
        initial={{ y: "100%" }}
        animate={{ y: 0 }}
        exit={{ y: "100%" }}
        transition={{ type: "spring", stiffness: 320, damping: 32 }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className={scss.handle} />
        {children}
      </motion.div>
    </motion.div>
  )
}
