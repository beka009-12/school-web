"use client"

import Link from "next/link"
import { useState } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import axios from "axios"
import { useTranslations } from "next-intl"
import { TeacherForm, type TeacherFormValues } from "@/src/components/admin/teacher-form/teacher-form"
import { TemporaryPinDialog } from "@/src/components/admin/temporary-pin-dialog/temporary-pin-dialog"
import { TeacherAttendance } from "@/src/components/admin/teacher-attendance/teacher-attendance"
import styles from "./page.module.scss"

interface TeacherView {
  id: string
  phone: string
  firstName: string
  lastName: string
  role: "teacher"
  isActive: boolean
  mustChangePin: boolean
  createdAt: string
  updatedAt: string
}

interface TodayView {
  checkInAt: string | null
  checkOutAt: string | null
  workedMinutes: number | null
  status: string | null
  geoStatus: string | null
}

export interface TeacherDetailView {
  teacher: TeacherView
  today: TodayView | null
  summary30Days: { presentDays: number; totalMinutes: number }
}

interface TeacherDetailClientProps {
  teacherId: string
  initialDetail: TeacherDetailView
}

interface ApiErrorBody {
  error?: { code?: string }
}

function formatMinutes(minutes: number): string {
  return `${Math.floor(minutes / 60)}ч ${minutes % 60}м`
}

export function TeacherDetailClient({ teacherId, initialDetail }: TeacherDetailClientProps) {
  const t = useTranslations("teacherDetail")
  const queryClient = useQueryClient()
  const [showEdit, setShowEdit] = useState(false)
  const [confirmAction, setConfirmAction] = useState<"reset" | "deactivate" | "activate" | null>(null)
  const [temporaryPin, setTemporaryPin] = useState<string | null>(null)

  const detailQuery = useQuery({
    queryKey: ["admin-teacher", teacherId],
    queryFn: async () => (await axios.get<TeacherDetailView>(`/api/admin/teachers/${teacherId}`)).data,
    initialData: initialDetail,
    retry: false,
  })

  const refresh = async () => {
    await queryClient.invalidateQueries({ queryKey: ["admin-teacher", teacherId] })
    await queryClient.invalidateQueries({ queryKey: ["admin-teachers"] })
  }

  const editMutation = useMutation({
    mutationFn: async (values: TeacherFormValues) => axios.patch(`/api/admin/teachers/${teacherId}`, values),
    onSuccess: async () => { setShowEdit(false); await refresh() },
  })

  const actionMutation = useMutation({
    mutationFn: async (action: "reset" | "deactivate" | "activate") => {
      const path = action === "reset" ? "reset-pin" : action
      const { data } = await axios.post<{ temporaryPin?: string }>(`/api/admin/teachers/${teacherId}/${path}`)
      return { action, temporaryPin: data.temporaryPin }
    },
    onSuccess: async ({ temporaryPin: nextPin }) => {
      setConfirmAction(null)
      if (nextPin) setTemporaryPin(nextPin)
      await refresh()
    },
  })

  const detail = detailQuery.data
  const teacher = detail.teacher
  const apiCode = axios.isAxiosError<ApiErrorBody>(editMutation.error)
    ? editMutation.error.response?.data.error?.code
    : undefined

  return (
    <main className={styles.page}>
      <div className={styles.shell}>
        <Link className={styles.back} href="/admin/teachers">← {t("back")}</Link>

        <header className={styles.hero}>
          <span className={styles.initials} aria-hidden="true">{teacher.firstName[0]}{teacher.lastName[0]}</span>
          <div className={styles.heroIdentity}>
            <span className={teacher.isActive ? styles.active : styles.inactive}>
              {teacher.isActive ? t("active") : t("inactive")}
            </span>
            <h1>{teacher.lastName} {teacher.firstName}</h1>
            <p>{teacher.phone}</p>
          </div>
          <button className={styles.editButton} type="button" onClick={() => setShowEdit(true)}>{t("edit")}</button>
        </header>

        <section className={styles.summaryGrid}>
          <article><span>{t("today")}</span><strong>{detail.today?.checkInAt ? t("checkedIn") : t("notCheckedIn")}</strong></article>
          <article><span>{t("days30")}</span><strong>{detail.summary30Days.presentDays}</strong></article>
          <article><span>{t("hours30")}</span><strong>{formatMinutes(detail.summary30Days.totalMinutes)}</strong></article>
        </section>

        <TeacherAttendance teacherId={teacherId} />

        <section className={styles.accountPanel}>
          <div><h2>{t("account")}</h2><p>{t("accountHint")}</p></div>
          <div className={styles.accountActions}>
            <button type="button" onClick={() => setConfirmAction("reset")}>{t("resetPin")}</button>
            <button className={teacher.isActive ? styles.danger : styles.activate} type="button" onClick={() => setConfirmAction(teacher.isActive ? "deactivate" : "activate")}>
              {teacher.isActive ? t("deactivate") : t("activate")}
            </button>
          </div>
        </section>
      </div>

      {showEdit && (
        <div className={styles.overlay} role="presentation">
          <section className={styles.modal} role="dialog" aria-modal="true" aria-labelledby="edit-title">
            <h2 id="edit-title">{t("editTitle")}</h2>
            <TeacherForm
              initialValues={{ phone: teacher.phone, firstName: teacher.firstName, lastName: teacher.lastName }}
              submitLabel={t("save")}
              isSubmitting={editMutation.isPending}
              apiError={apiCode}
              onCancel={() => setShowEdit(false)}
              onSubmit={(values) => editMutation.mutateAsync(values)}
            />
          </section>
        </div>
      )}

      {confirmAction && (
        <div className={styles.overlay} role="presentation">
          <section className={styles.confirmDialog} role="alertdialog" aria-modal="true" aria-labelledby="confirm-title">
            <h2 id="confirm-title">{t(`confirm.${confirmAction}.title`)}</h2>
            <p>{t(`confirm.${confirmAction}.text`)}</p>
            <div>
              <button type="button" disabled={actionMutation.isPending} onClick={() => setConfirmAction(null)}>{t("cancel")}</button>
              <button className={confirmAction === "deactivate" ? styles.confirmDanger : styles.confirmPrimary} type="button" disabled={actionMutation.isPending} onClick={() => actionMutation.mutate(confirmAction)}>
                {actionMutation.isPending ? t("saving") : t(`confirm.${confirmAction}.action`)}
              </button>
            </div>
            {actionMutation.isError && <p className={styles.error} role="alert">{t("actionError")}</p>}
          </section>
        </div>
      )}

      {temporaryPin && <TemporaryPinDialog temporaryPin={temporaryPin} onClose={() => setTemporaryPin(null)} />}
    </main>
  )
}
