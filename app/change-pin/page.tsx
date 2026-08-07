import { redirect } from "next/navigation"
import { ApiError } from "@/src/lib/api-error"
import { requirePinChangeUser } from "@/src/lib/auth"
import { getRoleHomePath } from "@/src/lib/auth-policy"
import { ChangePinForm } from "./change-pin-form"
import styles from "./page.module.scss"

async function loadPinChangeUser() {
  try {
    return await requirePinChangeUser()
  } catch (error) {
    if (error instanceof ApiError) redirect("/login")
    throw error
  }
}

export default async function ChangePinPage() {
  const user = await loadPinChangeUser()

  if (!user.mustChangePin) redirect(getRoleHomePath(user.role))

  return (
    <main className={styles.page}>
      <section className={styles.card} aria-labelledby="change-pin-title">
        <div className={styles.header}>
          <div className={styles.logo} aria-hidden="true">
            М
          </div>
          <h1 id="change-pin-title" className={styles.title}>
            Смените временный PIN
          </h1>
          <p className={styles.description}>
            Перед продолжением задайте новый четырёхзначный PIN-код.
          </p>
        </div>
        <ChangePinForm />
      </section>
    </main>
  )
}
