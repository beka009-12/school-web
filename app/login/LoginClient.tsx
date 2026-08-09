"use client";

import { useState } from "react";
import axios from "axios";
import { AnimatePresence, motion } from "motion/react";
import { useRouter } from "next/navigation";
import { PhoneInput, isPhoneComplete } from "@/src/components/ui/phone-input/PhoneInput";
import { PinInput } from "@/src/components/ui/pin-input/PinInput";
import { normalizePhone } from "@/src/lib/phone";
import { springs } from "@/src/lib/motion-tokens";
import scss from "./page.module.scss";

interface LoginResponse {
  role: "teacher" | "admin";
  mustChangePin: boolean;
}

interface ApiErrorResponse {
  response?: {
    status?: number;
    data?: { error?: { code?: string } };
  };
}

export function LoginClient() {
  const router = useRouter();
  const [step, setStep] = useState<"phone" | "pin">("phone");
  const [phone, setPhone] = useState("");
  const [pin, setPin] = useState("");
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const continueToPin = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!isPhoneComplete(phone)) {
      setError("Введите номер телефона полностью");
      return;
    }
    setError("");
    setPin("");
    setStep("pin");
  };

  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (pin.length !== 4) {
      setError("Введите 4-значный PIN");
      return;
    }

    setIsSubmitting(true);
    setError("");

    try {
      const { data } = await axios.post<LoginResponse>("/api/login", {
        phone: normalizePhone(phone),
        pin,
      });
      const destination = data.mustChangePin
        ? "/change-pin"
        : data.role === "admin"
          ? "/admin"
          : "/";
      router.replace(destination);
      router.refresh();
    } catch (requestError: unknown) {
      const apiError = requestError as ApiErrorResponse;
      const code = apiError.response?.data?.error?.code;

      if (code === "ACCOUNT_LOCKED") {
        setError("Слишком много попыток. Повторите вход через 15 минут.");
      } else if (code === "ACCOUNT_INACTIVE") {
        setError("Аккаунт отключён. Обратитесь к директору.");
      } else {
        setError("Неверный номер телефона или PIN");
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className={scss.page}>
      <div className={scss.card}>
        <div className={scss.brand}>
          <div className={scss.logo}>М</div>
          <h1 className={scss.appName}>Мектеп</h1>
          <p className={scss.tagline}>Безопасный вход в систему</p>
        </div>

        <div className={scss.progress} aria-label="Шаг авторизации">
          <span className={scss.progressText}>Шаг {step === "phone" ? "1" : "2"} из 2</span>
          <span className={scss.progressTrack}><span className={step === "pin" ? scss.progressComplete : ""} /></span>
        </div>

        <AnimatePresence mode="wait" initial={false}>
          {step === "phone" ? (
            <motion.form key="phone" className={scss.form} onSubmit={continueToPin} initial={{ opacity: 0, x: -14 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -10 }} transition={{ duration: 0.18 }}>
              <div className={scss.field}>
                <label className={scss.label} htmlFor="login-phone">Номер телефона</label>
                <PhoneInput id="login-phone" className={scss.input} value={phone} onChange={setPhone} autoFocus />
                {error && <span className={scss.error} role="alert">{error}</span>}
              </div>
              <motion.button type="submit" className={scss.button} whileTap={{ scale: 0.98 }} transition={springs.snappy}>Продолжить</motion.button>
            </motion.form>
          ) : (
            <motion.form key="pin" className={scss.form} onSubmit={submit} initial={{ opacity: 0, x: 14 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 10 }} transition={{ duration: 0.18 }}>
              <div className={scss.phoneSummary}><span>Номер телефона</span><strong>{phone}</strong></div>
              <PinInput value={pin} onChange={setPin} label="PIN-код" error={error} autoFocus />
              <motion.button type="submit" className={scss.button} disabled={isSubmitting} whileTap={{ scale: 0.98 }} transition={springs.snappy}>{isSubmitting ? <span className={scss.spinner} /> : "Войти"}</motion.button>
              <button type="button" className={scss.backBtn} onClick={() => { setStep("phone"); setError(""); }}>Изменить номер</button>
            </motion.form>
          )}
        </AnimatePresence>

        <p className={scss.switchRow}>
          Аккаунты учителей создаёт директор школы
        </p>
      </div>
    </div>
  );
}
