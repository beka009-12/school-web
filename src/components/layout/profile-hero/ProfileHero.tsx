"use client"
import { useLocale } from "next-intl"
import { formatInTimeZone } from "date-fns-tz"
import { format } from "date-fns"
import { ru } from "date-fns/locale"
import { useMe } from "@/src/api/use-me"
import { useGetAttendanceToday } from "@/src/api/generated/endpoints/attendance/attendance"
import { SCHOOL_TZ } from "@/src/lib/date-helpers"
import scss from "./ProfileHero.module.scss"

const LOCALES = [
  { code: "ru", label: "РУ" },
  { code: "ky", label: "КЫ" },
]

export function ProfileHero() {
  const locale     = useLocale()
  const { data: meData }    = useMe()
  const { data: todayData } = useGetAttendanceToday()

  const user = meData?.user
  const rec  = todayData?.record

  const initials = user
    ? `${user.firstName[0]}${user.lastName[0]}`.toUpperCase()
    : "—"

  const today     = new Date()
  const dateLabel = format(today, "EEEE, d MMMM yyyy", { locale: ru })

  let statusLabel = ""
  let statusKind: "in" | "done" | "none" = "none"

  if (rec?.checkInAt && rec?.checkOutAt) {
    const mins = rec.workedMinutes ?? 0
    const h    = Math.floor(mins / 60)
    const m    = mins % 60
    statusLabel = `День завершён · ${h}ч ${m}м`
    statusKind  = "done"
  } else if (rec?.checkInAt) {
    const time  = formatInTimeZone(new Date(rec.checkInAt as string), SCHOOL_TZ, "HH:mm")
    statusLabel = `Пришёл в ${time}`
    statusKind  = "in"
  }

  const switchLocale = (code: string) => {
    if (code === locale) return
    document.cookie = `NEXT_LOCALE=${code};path=/;max-age=31536000`
    window.location.reload()
  }

  return (
    <div className={scss.hero}>
      <div className={scss.inner}>
        {/* Avatar + info */}
        <div className={scss.profile}>
          <div className={scss.avatar}>
            {initials}
          </div>
          <div className={scss.info}>
            {user ? (
              <>
                <span className={scss.name}>{user.lastName} {user.firstName}</span>
                <span className={scss.date}>{dateLabel}</span>
              </>
            ) : (
              <>
                <span className={scss.nameSkeleton} />
                <span className={scss.dateSkeleton} />
              </>
            )}
          </div>
        </div>

        {/* Lang switcher */}
        <div className={scss.lang}>
          {LOCALES.map(({ code, label }) => (
            <button
              key={code}
              className={`${scss.langBtn} ${locale === code ? scss.langActive : ""}`}
              onClick={() => switchLocale(code)}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Status row */}
      {statusLabel && (
        <div className={scss.statusRow}>
          <span className={`${scss.statusDot} ${scss[`dot${statusKind.charAt(0).toUpperCase() + statusKind.slice(1)}`]}`} />
          <span className={scss.statusText}>{statusLabel}</span>
        </div>
      )}
    </div>
  )
}
