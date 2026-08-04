"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "motion/react";
import axios from "axios";
import { PinInput } from "@/src/components/ui/pin-input/PinInput";
import {
  PhoneInput,
  normalizePhone,
  isPhoneComplete,
} from "@/src/components/ui/phone-input/PhoneInput";
import { springs } from "@/src/lib/motion-tokens";
import scss from "./page.module.scss";

export function LoginClient() {
  const router = useRouter();

  const [step, setStep] = useState<"phone" | "pin">("phone");
  const [phone, setPhone] = useState("");
  const [pin, setPin] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const {} = useState(false);
  const [] = useState(false);

  const goToPin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isPhoneComplete(phone)) {
      setError("Введите номер полностью");
      return;
    }
    setLoading(true);
    setError("");
    try {
      // 409 = phone exists in DB → can proceed to PIN
      // 200 = phone not found → not registered
      await axios.get(
        `/api/check-phone?phone=${encodeURIComponent(normalizePhone(phone))}`
      );
      setError("Аккаунт не найден. Сначала зарегистрируйтесь.");
    } catch (err: unknown) {
      const status = (err as { response?: { status?: number } }).response
        ?.status;
      if (status === 409) {
        setPin("");
        setStep("pin");
      } else {
        setError("Ошибка проверки. Попробуйте ещё раз.");
      }
    } finally {
      setLoading(false);
    }
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (pin.length < 4) {
      setError("Введите 4-значный PIN");
      return;
    }
    setLoading(true);
    setError("");
    try {
      const { data } = await axios.post<{
        role: "teacher" | "admin";
        mustChangePin: boolean;
      }>("/api/login", {
        phone: normalizePhone(phone),
        pin,
      });
      router.push(
        data.mustChangePin ? "/change-pin" : data.role === "admin" ? "/admin" : "/"
      );
      router.refresh();
    } catch (err: unknown) {
      const status = (err as { response?: { status?: number } }).response
        ?.status;
      if (status === 401) setError("Неверный PIN-код.");
      else setError("Ошибка. Попробуйте ещё раз.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className={scss.page}>
      <div className={scss.card}>
        <div className={scss.brand}>
          <div className={scss.logo}>М</div>
          <h1 className={scss.appName}>Мектеп</h1>
          <p className={scss.tagline}>Вход в аккаунт</p>
        </div>

        <AnimatePresence mode="wait" initial={false}>
          {step === "phone" && (
            <motion.form
              key="phone"
              initial={{ opacity: 0, x: -24 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -24 }}
              transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
              className={scss.form}
              onSubmit={goToPin}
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

              <button
                type="button"
                className={scss.backBtn}
                onClick={() => {
                  setStep("phone");
                  setError("");
                }}
              >
                ← Назад
              </button>
            </motion.form>
          )}
        </AnimatePresence>

        <p className={scss.switchRow}>
          Нет аккаунта?{" "}
          <a href="/register" className={scss.switchLink}>
            Зарегистрироваться
          </a>
        </p>
      </div>
    </div>
  );
}
