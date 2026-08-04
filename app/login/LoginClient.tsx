"use client"
import { useState } from "react"
import { useRouter } from "next/navigation"
import { motion } from "motion/react"
import axios from "axios"
import { PinInput } from "@/src/components/ui/pin-input/PinInput"
import {
  PhoneInput,
  normalizePhone,
  isPhoneComplete,
} from "@/src/components/ui/phone-input/PhoneInput"
import { springs } from "@/src/lib/motion-tokens"
import scss from "./page.module.scss"

interface LoginResponse {
  role: "teacher" | "admin"
  mustChangePin: boolean
}

interface LoginErrorResponse {
  error: {
    code: string
  }
}

export function LoginClient() {
  const router = useRouter()

  const [phone, setPhone] = useState("")
  const [pin, setPin] = useState("")
  const [error, setError] = useState("")
  const [loading, setLoading] = useState(false)

  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!isPhoneComplete(phone)) {
      setError("Введите номер полностью")
      return
    }
    if (pin.length < 4) {
      setError("Введите 4-значный PIN")
      return
    }
    setLoading(true)
    setError("")
    try {
      const { data } = await axios.post<LoginResponse>("/api/login", {
        phone: normalizePhone(phone),
        pin,
      })
      router.push(
        data.mustChangePin ? "/change-pin" : data.role === "admin" ? "/admin" : "/"
      )
      router.refresh()
    } catch (error: unknown) {
      const errorCode = axios.isAxiosError<LoginErrorResponse>(error)
        ? error.response?.data?.error?.code
        : undefined
      setError(
        errorCode === "ACCOUNT_LOCKED"
          ? "Аккаунт временно заблокирован. Повторите позже."
          : "Неверный номер или PIN-код.",
      )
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

        <motion.form
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
          className={scss.form}
          onSubmit={submit}
        >
          <div className={scss.field}>
            <label className={scss.label}>Номер телефона</label>
            <PhoneInput
              className={scss.input}
              value={phone}
              onChange={setPhone}
              autoFocus
            />
          </div>

          <PinInput
            value={pin}
            onChange={setPin}
            label="PIN-код"
            error={error}
          />

          <motion.button
            type="submit"
            className={scss.button}
            disabled={loading}
            whileTap={{ scale: 0.97 }}
            transition={springs.snappy}
          >
            {loading ? <span className={scss.spinner} /> : "Войти"}
          </motion.button>
        </motion.form>
      </div>
    </div>
  )
}
