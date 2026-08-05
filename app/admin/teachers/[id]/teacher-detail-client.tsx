"use client"

import Link from "next/link"
import { useState } from "react"
import { useQueryClient } from "@tanstack/react-query"
import type { AxiosError } from "axios"
import { useTranslations } from "next-intl"
import {
  getGetTeacherQueryKey,
  getListTeachersQueryKey,
  useActivateTeacher,
  useDeactivateTeacher,
  useGetTeacher,
  useResetTeacherPin,
  useUpdateTeacher,
} from "@/src/api/generated/endpoints/admin-teachers/admin-teachers"
import type { ErrorEnvelope, TeacherDetail } from "@/src/api/generated/models"
import { TeacherForm, type TeacherFormValues } from "@/src/components/admin/teacher-form/teacher-form"
import { TemporaryPinDialog } from "@/src/components/admin/temporary-pin-dialog/temporary-pin-dialog"
import { TeacherAttendance } from "@/src/components/admin/teacher-attendance/teacher-attendance"
import styles from "./page.module.scss"

export type TeacherDetailView = TeacherDetail

interface TeacherDetailClientProps {
  teacherId: string
  initialDetail: TeacherDetailView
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

  const detailQuery = useGetTeacher(teacherId, {
    query: { initialData: initialDetail, retry: false },
  })

  const refresh = async () => {
    await queryClient.invalidateQueries({ queryKey: getGetTeacherQueryKey(teacherId) })
    await queryClient.invalidateQueries({ queryKey: getListTeachersQueryKey() })
  }

  const editMutation = useUpdateTeacher<AxiosError<ErrorEnvelope>>({
    mutation: { onSuccess: async () => { setShowEdit(false); await refresh() } },
  })

  const resetMutation = useResetTeacherPin<AxiosError<ErrorEnvelope>>({
    mutation: { onSuccess: async (data) => {
      setConfirmAction(null)
      setTemporaryPin(data.temporaryPin)
      await refresh()
    } },
  })
  const activateMutation = useActivateTeacher<AxiosError<ErrorEnvelope>>({
    mutation: { onSuccess: async () => { setConfirmAction(null); await refresh() } },
  })
  const deactivateMutation = useDeactivateTeacher<AxiosError<ErrorEnvelope>>({
    mutation: { onSuccess: async () => { setConfirmAction(null); await refresh() } },
  })

  const detail = detailQuery.data
  const teacher = detail.teacher
  const apiCode = editMutation.error?.response?.data.error.code
  const actionPending = resetMutation.isPending || activateMutation.isPending || deactivateMutation.isPending
  const actionError = resetMutation.isError || activateMutation.isError || deactivateMutation.isError

  const runConfirmedAction = () => {
    if (confirmAction === "reset") resetMutation.mutate({ id: teacherId })
    if (confirmAction === "activate") activateMutation.mutate({ id: teacherId })
    if (confirmAction === "deactivate") deactivateMutation.mutate({ id: teacherId })
  }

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
              onSubmit={(values: TeacherFormValues) => editMutation.mutateAsync({ id: teacherId, data: values })}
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
              <button type="button" disabled={actionPending} onClick={() => setConfirmAction(null)}>{t("cancel")}</button>
              <button className={confirmAction === "deactivate" ? styles.confirmDanger : styles.confirmPrimary} type="button" disabled={actionPending} onClick={runConfirmedAction}>
                {actionPending ? t("saving") : t(`confirm.${confirmAction}.action`)}
              </button>
            </div>
            {actionError && <p className={styles.error} role="alert">{t("actionError")}</p>}
          </section>
        </div>
      )}

      {temporaryPin && <TemporaryPinDialog temporaryPin={temporaryPin} onClose={() => setTemporaryPin(null)} />}
    </main>
  )
}
