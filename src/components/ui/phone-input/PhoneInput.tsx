"use client"
import { IMaskInput } from "react-imask"
import { isPhoneComplete, normalizePhone } from "@/src/lib/phone"

export { isPhoneComplete, normalizePhone }

interface PhoneInputProps {
  value: string
  onChange: (value: string) => void
  className?: string
  autoFocus?: boolean
}

export function PhoneInput({ value, onChange, className, autoFocus }: PhoneInputProps) {
  return (
    <IMaskInput
      mask="+996 000 00-00-00"
      value={value}
      onAccept={(val: string) => onChange(val)}
      // Локальный формат «0700 …» — ведущий ноль отбрасываем
      prepareChar={(char, masked) =>
        masked.unmaskedValue === "" && char === "0" ? "" : char
      }
      className={className}
      type="tel"
      inputMode="tel"
      placeholder="+996 700 00-00-00"
      autoComplete="tel"
      autoFocus={autoFocus}
    />
  )
}
