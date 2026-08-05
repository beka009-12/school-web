"use client"

import Link from "next/link"
import { useRouter } from "next/navigation"
import { useEffect, useState } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import axios from "axios"
import { useTranslations } from "next-intl"
import { TeacherForm, type TeacherFormValues } from "@/src/components/admin/teacher-form/teacher-form"
import { TemporaryPinDialog } from "@/src/components/admin/temporary-pin-dialog/temporary-pin-dialog"
import styles from "./page.module.scss"

type TeacherStatus = "all" | "active" | "inactive"

interface TeacherListItem {
  id: string
  phone: string
  firstName: string
  lastName: string
  isActive: boolean
  mustChangePin: boolean
}

interface TeacherListResponse {
  items: TeacherListItem[]
  nextCursor: string | null
}

interface CreateTeacherResponse {
  teacher: TeacherListItem
  temporaryPin: string
}

interface TeachersClientProps {
  initialStatus: TeacherStatus
}

export function TeachersClient({ initialStatus }: TeachersClientProps) {
  const t = useTranslations("teachers")
  const router = useRouter()
  const queryClient = useQueryClient()
  const [search, setSearch] = useState("")
  const [debouncedSearch, setDebouncedSearch] = useState("")
  const [status, setStatus] = useState<TeacherStatus>(initialStatus)
  const [showCreate, setShowCreate] = useState(false)
  const [temporaryPin, setTemporaryPin] = useState<string | null>(null)

  useEffect(() => {
    const timeout = window.setTimeout(() => setDebouncedSearch(search.trim()), 300)
    return () => window.clearTimeout(timeout)
  }, [search])

  const teachersQuery = useQuery({
    queryKey: ["admin-teachers", debouncedSearch, status],
    queryFn: async () => {
      const { data } = await axios.get<TeacherListResponse>("/api/admin/teachers", {
        params: {
          query: debouncedSearch || undefined,
          status,
        },
      })
      return data
    },
    retry: false,
  })

  const createMutation = useMutation({
    mutationFn: async (values: TeacherFormValues) => {
      const { data } = await axios.post<CreateTeacherResponse>("/api/admin/teachers", values)
      return data
    },
    onSuccess: async (data) => {
      await queryClient.invalidateQueries({ queryKey: ["admin-teachers"] })
      setShowCreate(false)
      setTemporaryPin(data.temporaryPin)
    },
  })

  const setStatusFilter = (nextStatus: TeacherStatus) => {
    setStatus(nextStatus)
    router.replace(nextStatus === "all" ? "/admin/teachers" : `/admin/teachers?status=${nextStatus}`)
  }

  return (
    <main className={styles.page}>
      <div className={styles.shell}>
        <header className={styles.header}>
          <div>
            <Link className={styles.back} href="/admin">← {t("back")}</Link>
            <span className={styles.eyebrow}>{t("directory")}</span>
            <h1>{t("title")}</h1>
          </div>
          <button className={styles.createButton} type="button" onClick={() => setShowCreate(true)}>
            <span aria-hidden="true">＋</span> {t("create")}
          </button>
        </header>

        <section className={styles.controls} aria-label={t("filtersLabel")}>
          <input
            className={styles.search}
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder={t("searchPlaceholder")}
            aria-label={t("searchPlaceholder")}
          />
          <div className={styles.filters}>
            {(["all", "active", "inactive"] as const).map((value) => (
              <button
                key={value}
                type="button"
                className={status === value ? styles.filterActive : styles.filter}
                onClick={() => setStatusFilter(value)}
              >
                {t(`filters.${value}`)}
              </button>
            ))}
          </div>
        </section>

        <section className={styles.list} aria-live="polite">
          {teachersQuery.isLoading && <p className={styles.state}>{t("loading")}</p>}
          {teachersQuery.isError && <p className={styles.error} role="alert">{t("loadError")}</p>}
          {teachersQuery.data?.items.length === 0 && <p className={styles.state}>{t("empty")}</p>}
          {teachersQuery.data?.items.map((teacher) => (
            <Link className={styles.teacherRow} href={`/admin/teachers/${teacher.id}`} key={teacher.id}>
              <span className={styles.initials} aria-hidden="true">
                {teacher.firstName[0]}{teacher.lastName[0]}
              </span>
              <span className={styles.identity}>
                <strong>{teacher.lastName} {teacher.firstName}</strong>
                <small>{teacher.phone}</small>
              </span>
              <span className={teacher.isActive ? styles.active : styles.inactive}>
                {teacher.isActive ? t("active") : t("inactive")}
              </span>
              <span className={styles.arrow} aria-hidden="true">→</span>
            </Link>
          ))}
        </section>
      </div>

      {showCreate && (
        <div className={styles.overlay} role="presentation">
          <section className={styles.modal} role="dialog" aria-modal="true" aria-labelledby="create-title">
            <div className={styles.modalHeader}>
              <h2 id="create-title">{t("createTitle")}</h2>
              <button type="button" onClick={() => setShowCreate(false)} aria-label={t("close")}>×</button>
            </div>
            <TeacherForm
              submitLabel={t("create")}
              isSubmitting={createMutation.isPending}
              apiError={axios.isAxiosError(createMutation.error)
                ? createMutation.error.response?.data?.error?.code
                : undefined}
              onCancel={() => setShowCreate(false)}
              onSubmit={(values) => createMutation.mutateAsync(values)}
            />
          </section>
        </div>
      )}

      {temporaryPin && (
        <TemporaryPinDialog temporaryPin={temporaryPin} onClose={() => setTemporaryPin(null)} />
      )}
    </main>
  )
}
