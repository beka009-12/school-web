"use client"
import { useState } from "react"
import { useRouter } from "next/navigation"
import { motion, AnimatePresence } from "motion/react"
import axios from "axios"
import { PinInput } from "@/src/components/ui/pin-input/PinInput"
import { springs } from "@/src/lib/motion-tokens"
import scss from "./page.module.scss"

interface Step1 { phone: string; firstName: string; lastName: string }

export function RegisterClient() {
  const router = useRouter()

  const [step,     setStep]     = useState<"info" | "pin">("info")
  const [pinPhase, setPinPhase] = useState<1 | 2>(1)
  const [step1,    setStep1]    = useState<Step1>({ phone: "", firstName: "", lastName: "" })
  const [pin,      setPin]      = useState("")
  const [pinCfm,   setPinCfm]   = useState("")
  const [error,    setError]    = useState("")
  const [loading,  setLoading]  = useState(false)

  const goToPin = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!step1.phone || !step1.firstName || !step1.lastName) {
      setError("Заполните все поля")
      return
    }
    setLoading(true)
    setError("")
    try {
      await axios.get(`/api/check-phone?phone=${encodeURIComponent(step1.phone)}`)
      setError("Этот номер уже зарегистрирован")
    } catch (err: unknown) {
      const status = (err as { response?: { status?: number } }).response?.status
      if (status === 409) {
        setPin("")
        setPinCfm("")
        setPinPhase(1)
        setStep("pin")
      } else {
        setError("Ошибка проверки. Попробуйте ещё раз.")
      }
    } finally {
      setLoading(false)
    }
  }

  const goToConfirm = () => {
    setError("")
    setPinCfm("")
    setPinPhase(2)
  }

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (pin !== pinCfm) { setError("PIN-коды не совпадают"); return }
    setLoading(true)
    setError("")
    try {
      await axios.post("/api/register", { ...step1, pin })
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

  return (
    <div className={scss.page}>
      <div className={scss.card}>

        <div className={scss.brand}>
          <div className={scss.logo}>М</div>
          <h1 className={scss.appName}>Мектеп</h1>
        </div>

        <AnimatePresence mode="wait" initial={false}>

          {step === "info" && (
            <motion.form
              key="info"
              initial={{ opacity: 0, x: -24 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -24 }}
              transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
              className={scss.form}
              onSubmit={goToPin}
            >
              <p className={scss.formTitle}>Регистрация</p>

              {(["phone", "firstName", "lastName"] as const).map((field) => (
                <div key={field} className={scss.field}>
                  <label className={scss.label}>
                    {{ phone: "Номер телефона", firstName: "Имя", lastName: "Фамилия" }[field]}
                  </label>
                  <input
                    className={scss.input}
                    type={field === "phone" ? "tel" : "text"}
                    placeholder={field === "phone" ? "+996 700 000000" : ""}
                    value={step1[field]}
                    onChange={(e) => setStep1((s) => ({ ...s, [field]: e.target.value }))}
                    autoComplete={field === "phone" ? "tel" : field}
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

          {step === "pin" && (
            <motion.form
              key="pin"
              initial={{ opacity: 0, x: 24 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 24 }}
              transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
              className={scss.form}
              onSubmit={submit}
            >
              <p className={scss.formTitle}>Создайте PIN-код</p>
              <p className={scss.formSubtitle}>Запомните его — он нужен для входа</p>

              <PinInput value={pin} onChange={setPin} label="Введите PIN" />

              <AnimatePresence>
                {pinPhase === 2 && (
                  <motion.div
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                  >
                    <PinInput value={pinCfm} onChange={setPinCfm} label="Повторите PIN" error={error} />
                  </motion.div>
                )}
              </AnimatePresence>

              {pinPhase === 1 ? (
                <motion.button
                  type="button"
                  key="next"
                  className={scss.button}
                  disabled={pin.length < 4}
                  onClick={goToConfirm}
                  whileTap={{ scale: 0.97 }}
                  transition={springs.snappy}
                >
                  Далее →
                </motion.button>
              ) : (
                <motion.button
                  type="submit"
                  key="submit"
                  className={scss.button}
                  disabled={loading || pinCfm.length < 4}
                  whileTap={{ scale: 0.97 }}
                  transition={springs.snappy}
                >
                  {loading ? <span className={scss.spinner} /> : "Зарегистрироваться"}
                </motion.button>
              )}

              <button
                type="button"
                className={scss.backBtn}
                onClick={() => {
                  if (pinPhase === 2) { setPinPhase(1); setError(""); setPinCfm("") }
                  else { setStep("info"); setError("") }
                }}
              >
                ← Назад
              </button>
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
