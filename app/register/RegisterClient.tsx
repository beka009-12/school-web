"use client"
import { useState, useEffect } from "react"
import { useRouter } from "next/navigation"
import { motion, AnimatePresence } from "motion/react"
import axios from "axios"
import { PinInput } from "@/src/components/ui/pin-input/PinInput"
import {
  PhoneInput,
  normalizePhone,
  isPhoneComplete,
} from "@/src/components/ui/phone-input/PhoneInput"
import { springs } from "@/src/lib/motion-tokens"
import scss from "./page.module.scss"

interface InfoData { phone: string; firstName: string; lastName: string }

type Screen = "info" | "pin-enter" | "pin-confirm"

const ease = [0.22, 1, 0.36, 1] as const

export function RegisterClient() {
  const router = useRouter()

  const [screen,  setScreen]  = useState<Screen>("info")
  const [info,    setInfo]    = useState<InfoData>({ phone: "", firstName: "", lastName: "" })
  const [pin,     setPin]     = useState("")
  const [pinCfm,  setPinCfm]  = useState("")
  const [error,   setError]   = useState("")
  const [loading, setLoading] = useState(false)

  // Auto-advance to confirm screen when first PIN is complete
  useEffect(() => {
    if (screen === "pin-enter" && pin.length === 4) {
      const t = setTimeout(() => {
        setPinCfm("")
        setError("")
        setScreen("pin-confirm")
      }, 180)
      return () => clearTimeout(t)
    }
  }, [pin, screen])

  const goToPin = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!info.phone || !info.firstName || !info.lastName) {
      setError("Заполните все поля")
      return
    }
    if (!isPhoneComplete(info.phone)) {
      setError("Введите номер полностью")
      return
    }
    setLoading(true)
    setError("")
    try {
      await axios.get(`/api/check-phone?phone=${encodeURIComponent(normalizePhone(info.phone))}`)
      // 200 = номер свободен → идём к созданию PIN
      setPin("")
      setPinCfm("")
      setScreen("pin-enter")
    } catch (err: unknown) {
      const status = (err as { response?: { status?: number } }).response?.status
      if (status === 409) setError("Этот номер уже зарегистрирован")
      else setError("Ошибка проверки. Попробуйте ещё раз.")
    } finally {
      setLoading(false)
    }
  }

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (pinCfm.length < 4) { setError("Введите PIN для подтверждения"); return }
    if (pin !== pinCfm)    { setError("PIN-коды не совпадают"); return }
    setLoading(true)
    setError("")
    try {
      await axios.post("/api/register", { ...info, phone: normalizePhone(info.phone), pin })
      router.push("/")
      router.refresh()
    } catch (err: unknown) {
      const status = (err as { response?: { status?: number } }).response?.status
      if (status === 409) setError("Этот номер уже зарегистрирован")
      else setError("Ошибка регистрации. Попробуйте ещё раз.")
    } finally {
      setLoading(false)
    }
  }

  const goBack = () => {
    setError("")
    if (screen === "pin-confirm") { setPin(""); setPinCfm(""); setScreen("pin-enter") }
    else if (screen === "pin-enter") { setScreen("info") }
  }

  return (
    <div className={scss.page}>
      <div className={scss.card}>

        {/* Back button — top left, only when not on first screen */}
        <AnimatePresence>
          {screen !== "info" && (
            <motion.button
              type="button"
              className={scss.backTop}
              onClick={goBack}
              initial={{ opacity: 0, x: -6 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -6 }}
              transition={{ duration: 0.18 }}
            >
              ←
            </motion.button>
          )}
        </AnimatePresence>

        <div className={scss.brand}>
          <div className={scss.logo}>М</div>
          <h1 className={scss.appName}>Мектеп</h1>
        </div>

        <AnimatePresence mode="wait" initial={false}>

          {screen === "info" && (
            <motion.form
              key="info"
              initial={{ opacity: 0, x: -28 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -28 }}
              transition={{ duration: 0.22, ease }}
              className={scss.form}
              onSubmit={goToPin}
            >
              <p className={scss.formTitle}>Давайте знакомиться</p>
              <p className={scss.formSubtitle}>Один раз — телефон запомнит вас и больше не спросит.</p>

              <div className={scss.field}>
                <label className={scss.label}>Номер телефона</label>
                <PhoneInput
                  className={scss.input}
                  value={info.phone}
                  onChange={(phone) => setInfo((s) => ({ ...s, phone }))}
                />
              </div>

              {(["firstName", "lastName"] as const).map((field) => (
                <div key={field} className={scss.field}>
                  <label className={scss.label}>
                    {{ firstName: "Имя", lastName: "Фамилия" }[field]}
                  </label>
                  <input
                    className={scss.input}
                    type="text"
                    value={info[field]}
                    onChange={(e) => setInfo((s) => ({ ...s, [field]: e.target.value }))}
                    autoComplete={field}
                  />
                </div>
              ))}

              {error && <span className={scss.error}>{error}</span>}

              <motion.button
                type="submit"
                className={scss.button}
                disabled={loading}
                whileTap={{ scale: 0.97 }}
                transition={springs.snappy}
              >
                {loading ? <span className={scss.spinner} /> : "Далее →"}
              </motion.button>
            </motion.form>
          )}

          {screen === "pin-enter" && (
            <motion.div
              key="pin-enter"
              initial={{ opacity: 0, x: 28 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -28 }}
              transition={{ duration: 0.22, ease }}
              className={scss.form}
            >
              <p className={scss.formTitle}>Создайте PIN-код</p>
              <p className={scss.formSubtitle}>Запомните его — он нужен для входа</p>
              <PinInput value={pin} onChange={setPin} label="Введите PIN" />
            </motion.div>
          )}

          {screen === "pin-confirm" && (
            <motion.form
              key="pin-confirm"
              initial={{ opacity: 0, x: 28 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 28 }}
              transition={{ duration: 0.22, ease }}
              className={scss.form}
              onSubmit={submit}
            >
              <p className={scss.formTitle}>Подтвердите PIN-код</p>
              <p className={scss.formSubtitle}>Введите PIN ещё раз</p>
              <PinInput value={pinCfm} onChange={setPinCfm} label="Повторите PIN" error={error} />

              <motion.button
                type="submit"
                className={scss.button}
                disabled={loading || pinCfm.length < 4}
                whileTap={{ scale: 0.97 }}
                transition={springs.snappy}
              >
                {loading ? <span className={scss.spinner} /> : "Зарегистрироваться"}
              </motion.button>
            </motion.form>
          )}

        </AnimatePresence>

        <p className={scss.switchRow}>
          Уже есть аккаунт?{" "}
          <a href="/login" className={scss.switchLink}>Войти</a>
        </p>
      </div>
    </div>
  )
}
