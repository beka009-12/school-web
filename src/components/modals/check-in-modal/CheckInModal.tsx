"use client"
import { useState, useEffect } from "react"
import { motion } from "motion/react"
import { useTranslations } from "next-intl"
import toast from "react-hot-toast"
import axios from "axios"
import { useQueryClient } from "@tanstack/react-query"
import { format } from "date-fns"
import { ru } from "date-fns/locale"
import { formatInTimeZone } from "date-fns-tz"
import { useCheckIn, getGetAttendanceTodayQueryKey } from "@/src/api/generated/endpoints/attendance/attendance"
import type { CheckInRequest } from "@/src/api/generated/models"
import { useMe } from "@/src/api/use-me"
import { useUIStore } from "@/src/stores/ui-store"
import { ModalOverlay } from "@/src/components/ui/modal-overlay/ModalOverlay"
import { SCHOOL_TZ } from "@/src/lib/date-helpers"
import { springs } from "@/src/lib/motion-tokens"
import scss from "./CheckInModal.module.scss"

type GeoError = "geo_far" | "geo_no_geo"

// Гео — мягко на клиенте: отказ/таймаут не блокируют запрос, решает сервер
function getPosition(): Promise<CheckInRequest | null> {
  return new Promise((resolve) => {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      resolve(null)
      return
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => resolve({
        lat: pos.coords.latitude,
        lng: pos.coords.longitude,
        accuracy: pos.coords.accuracy,
      }),
      () => resolve(null),
      { enableHighAccuracy: true, timeout: 8000, maximumAge: 60000 }
    )
  })
}

function parseGeoError(err: unknown): GeoError | null {
  if (!axios.isAxiosError(err)) return null
  const code = (err.response?.data as { error?: string } | undefined)?.error
  return code === "geo_far" || code === "geo_no_geo" ? code : null
}

export function CheckInModal() {
  const t          = useTranslations("modals.checkIn")
  const td         = useTranslations("dashboard")
  const closeModal = useUIStore((s) => s.closeModal)
  const qc         = useQueryClient()
  const { mutateAsync, isPending } = useCheckIn()
  const { data: meData } = useMe()

  const [locating, setLocating] = useState(false)
  const [geoError, setGeoError] = useState<GeoError | null>(null)
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 1000)
    return () => clearInterval(id)
  }, [])

  const timeStr = formatInTimeZone(now, SCHOOL_TZ, "HH:mm")
  const dateStr = format(now, "EEEE, d MMMM", { locale: ru })

  const hour = now.getHours()
  const greeting =
    hour < 12 ? td("greetingMorning") :
    hour < 17 ? td("greetingDay") :
    td("greetingEvening")

  const firstName = meData?.user?.firstName

  const handleCheckIn = async () => {
    setGeoError(null)
    setLocating(true)
    const geo = await getPosition()
    setLocating(false)
    try {
      await mutateAsync({ data: geo })
      await qc.invalidateQueries({ queryKey: getGetAttendanceTodayQueryKey() })
      toast.success(`${t("success")} — ${timeStr}`)
      closeModal()
    } catch (err) {
      const code = parseGeoError(err)
      if (code) {
        setGeoError(code)
      } else {
        toast.error("Ошибка. Попробуйте ещё раз.")
      }
    }
  }

  return (
    <ModalOverlay onClose={closeModal}>
      <div className={scss.content}>

        <div className={scss.head}>
          <span className={scss.meta}>{dateStr} · {timeStr}</span>
          <span className={scss.title}>
            {firstName ? `${greeting}, ${firstName}!` : greeting}
          </span>
        </div>

        <motion.button
          className={scss.circle}
          disabled={isPending || locating}
          onClick={handleCheckIn}
          whileHover={{ scale: 1.04 }}
          whileTap={{ scale: 0.96 }}
          transition={springs.snappy}
        >
          {isPending || locating ? (
            <span className={scss.spinner} />
          ) : (
            <>
              <span className={scss.check}>✓</span>
              <span>{t("title")}</span>
            </>
          )}
        </motion.button>

        {geoError && (
          <p className={scss.warning} role="alert">
            {geoError === "geo_far" ? t("geoFar") : t("geoNoGeo")}
          </p>
        )}

        <p className={scss.hint}>{t("hint")}</p>

      </div>
    </ModalOverlay>
  )
}
