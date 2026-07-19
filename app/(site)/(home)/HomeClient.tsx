"use client"
import { useEffect, useRef } from "react"
import { useRouter } from "next/navigation"
import { AnimatePresence } from "motion/react"
import { useGetAttendanceToday } from "@/src/api/generated/endpoints/attendance/attendance"
import { useGetStats } from "@/src/api/generated/endpoints/stats/stats"
import { useUIStore } from "@/src/stores/ui-store"
import { Header } from "@/src/components/layout/header/Header"
import { ProfileHero } from "@/src/components/layout/profile-hero/ProfileHero"
import { CheckInModal } from "@/src/components/modals/check-in-modal/CheckInModal"
import { CheckOutModal } from "@/src/components/modals/check-out-modal/CheckOutModal"
import { TodayCard } from "@/src/components/dashboard/today-card/TodayCard"
import { StatsCards } from "@/src/components/dashboard/stats-cards/StatsCards"
import { AttendanceCalendar } from "@/src/components/dashboard/attendance-calendar/AttendanceCalendar"
import { WeekChart } from "@/src/components/dashboard/week-chart/WeekChart"
import { Skeleton } from "@/src/components/ui/skeleton/Skeleton"
import scss from "./page.module.scss"

export function HomeClient() {
  const router   = useRouter()
  const heroRef  = useRef<HTMLDivElement>(null)
  const { openModal, modal } = useUIStore()

  const { data: todayData, isLoading: todayLoading, error: todayError } = useGetAttendanceToday()
  const { data: statsData, isLoading: statsLoading } = useGetStats()

  useEffect(() => {
    if (todayLoading) return
    if (todayError) {
      const status = (todayError as { response?: { status?: number } }).response?.status
      if (status === 401) { router.push("/login"); return }
    }
    if (!todayData) return
    // «Я ушёл» живёт на карточке дня — автоматически открываем только приход
    // В выходной и праздник модалку не показываем, сервер всё равно вернёт 403
    if (!todayData.record && todayData.isWorkingDay) openModal("check-in")
  }, [todayData, todayLoading, todayError, openModal, router])

  const stats = statsData?.stats

  return (
    <>
      <Header heroRef={heroRef} />
      <div className={scss.page}>
        <div ref={heroRef}>
          <ProfileHero />
        </div>
        <main className={scss.main}>
          {todayLoading ? (
            <Skeleton height="120px" />
          ) : (
            <TodayCard />
          )}

          {statsLoading ? (
            <div className={scss.skeletons}>
              <Skeleton height="80px" />
              <Skeleton height="80px" />
              <Skeleton height="80px" />
              <Skeleton height="80px" />
            </div>
          ) : stats ? (
            <StatsCards stats={{
              presentDays:       stats.presentDays       ?? 0,
              totalMinutes:      stats.totalMinutes      ?? 0,
              shortDays:         stats.shortDays         ?? 0,
              avgArrivalMinutes: stats.avgArrivalMinutes ?? null,
              streak:            stats.streak            ?? 0,
            }} />
          ) : null}

          {statsLoading ? (
            <Skeleton height="260px" />
          ) : statsData?.calendar ? (
            <AttendanceCalendar calendar={statsData.calendar.map((c) => ({
              date:          c.date   ?? "",
              status:        c.status ?? "",
              workedMinutes: c.workedMinutes,
            }))} />
          ) : null}

          {statsLoading ? (
            <Skeleton height="200px" />
          ) : statsData?.weekChart ? (
            <WeekChart weekChart={statsData.weekChart.map((w) => ({
              day:     w.day     ?? "",
              minutes: w.minutes ?? 0,
            }))} />
          ) : null}
        </main>
      </div>

      <AnimatePresence mode="wait">
        {modal === "check-in"  && <CheckInModal  key="checkin" />}
        {modal === "check-out" && <CheckOutModal key="checkout" />}
      </AnimatePresence>
    </>
  )
}
