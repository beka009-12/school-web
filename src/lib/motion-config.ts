export const motionConfig = {
  isLowEnd(): boolean {
    if (typeof navigator === "undefined") return false
    if ((navigator as Navigator & { deviceMemory?: number }).deviceMemory !== undefined) {
      return ((navigator as Navigator & { deviceMemory?: number }).deviceMemory ?? 4) <= 2
    }
    return navigator.hardwareConcurrency <= 4
  },

  prefersReduced(): boolean {
    if (typeof window === "undefined") return false
    return window.matchMedia("(prefers-reduced-motion: reduce)").matches
  },

  shouldAnimate({ essential = false } = {}): boolean {
    if (this.prefersReduced()) return false
    if (!essential && this.isLowEnd()) return false
    return true
  },
}
