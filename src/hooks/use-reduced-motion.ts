"use client"
import { useReducedMotion } from "motion/react"
import { motionTokens } from "@/src/lib/motion-tokens"

export function useSafeMotion(fullY = motionTokens.distance.md) {
  const reduce = useReducedMotion()
  return {
    initial: { opacity: 0, y: reduce ? 0 : fullY },
    animate: { opacity: 1, y: 0 },
    exit:    { opacity: 0, y: reduce ? 0 : -fullY },
    transition: {
      duration: reduce ? motionTokens.duration.instant : motionTokens.duration.normal,
      ease: motionTokens.easing.smooth,
    },
  }
}
