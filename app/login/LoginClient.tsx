"use client"
import { useState } from "react"
import { useRouter } from "next/navigation"
import { motion } from "motion/react"
import axios from "axios"
import { PinInput } from "@/src/components/ui/pin-input/PinInput"
import { springs } from "@/src/lib/motion-tokens"
import scss from "./page.module.scss"

export function LoginClient() {
  const router = useRouter()
  const [phone,   setPhone]   = useState("")
  const [pin,     setPin]     = useState("")
  const [error,   setError]   = useState("")
  const [loading, setLoading] = useState(false)

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (pin.length < 4) { setError("Введите 4-значный PIN"); return }
    setLoading(true)
    setError("")
    try {
      const { data } = await axios.post<{ role: string }>("/api/login", { phone, pin })
      router.push(data.role === "admin" ? "/admin" : "/")
      router.refresh()
    } catch (err: unknown) {
      const status = (err as { response?: { status?: number } }).response?.status
      if (status === 404) setError("Аккаунт не найден. Проверьте номер.")
      else if (status === 401) setError("Неверный PIN-код.")
      else setError("Ошибка. Попробуйте ещё раз.")
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className={scss.page}>
      <div className={scss.card}>
        <div className={scss.brand}>
          <div className={scss.logo}>М</div>
          <h1 className={scss.appName}>Мектеп</h1>
          <p className={scss.tagline}>Вход в аккаунт</p>
        </div>

        <form onSubmit={submit} className={scss.form}>
          <div className={scss.field}>
            <label className={scss.label}>Номер телефона</label>
            <input
              className={scss.input}
              type="tel"
              placeholder="+996 700 000000"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              autoComplete="tel"
            />
          </div>

          <PinInput value={pin} onChange={setPin} label="PIN-код" error={error} />

          <motion.button
            type="submit"
            className={scss.button}
            disabled={loading}
            whileTap={{ scale: 0.97 }}
            transition={springs.snappy}
          >
            {loading ? <span className={scss.spinner} /> : "Войти"}
          </motion.button>
        </form>

        <p className={scss.switchRow}>
          Нет аккаунта?{" "}
          <a href="/register" className={scss.switchLink}>
            Зарегистрироваться
          </a>
        </p>
      </div>
    </div>
  )
}
